import * as THREE from 'three';
import { CARD_HEIGHT, CARD_THICKNESS, CARD_WIDTH } from '../types/poker';

export interface CardDeformUniforms {
  uBendX: { value: number };
  uBendY: { value: number };
  uCurl: { value: number };
  uCurlAngle: { value: number };
  uCurlRadius: { value: number };
}

export function createCardDeformUniforms(): CardDeformUniforms {
  return {
    uBendX: { value: 0 },
    uBendY: { value: 0 },
    uCurl: { value: 0 },
    uCurlAngle: { value: Math.PI * 0.25 },
    uCurlRadius: { value: 0.16 },
  };
}

/**
 * Generates non-uniform 1D axis stops that place dense subdivisions along
 * both corner-radius zones and even subdivisions across the flat interior.
 */
function buildAxisStops(
  halfSpan: number,
  cornerRadius: number,
  cornerSteps: number,
  interiorSteps: number
): number[] {
  const inner = Math.max(0.001, halfSpan - cornerRadius);
  const stops: number[] = [];

  for (let i = 0; i < cornerSteps; i++) {
    const t = i / cornerSteps;
    // Ease slightly tighter near the outer boundary for smooth corner arcs
    const eased = 1 - Math.cos(t * Math.PI * 0.5);
    stops.push(-halfSpan + cornerRadius * eased);
  }

  for (let i = 0; i <= interiorSteps; i++) {
    const t = i / interiorSteps;
    stops.push(-inner + 2 * inner * t);
  }

  for (let i = 1; i <= cornerSteps; i++) {
    const t = i / cornerSteps;
    const eased = Math.sin(t * Math.PI * 0.5);
    stops.push(inner + cornerRadius * eased);
  }

  return stops;
}

/**
 * Concentric square-to-quarter-circle mapping on the 4 corner squares.
 * Preserves bijection (zero degenerate triangles) while snapping every outer
 * corner perimeter vertex onto the exact circular arc of radius `cornerRadius`.
 */
function mapToRoundedRect(
  rx: number,
  rz: number,
  halfW: number,
  halfH: number,
  cornerRadius: number
): [number, number] {
  const innerW = halfW - cornerRadius;
  const innerH = halfH - cornerRadius;
  const ax = Math.abs(rx);
  const az = Math.abs(rz);

  if (ax > innerW && az > innerH) {
    const dx = ax - innerW;
    const dz = az - innerH;
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      const cheb = Math.max(dx, dz);
      const scale = cheb / len;
      const sx = rx < 0 ? -1 : 1;
      const sz = rz < 0 ? -1 : 1;
      return [sx * (innerW + dx * scale), sz * (innerH + dz * scale)];
    }
  }

  return [rx, rz];
}

function computeEdgeOutwardNormal(
  x: number,
  z: number,
  halfW: number,
  halfH: number,
  cornerRadius: number
): [number, number] {
  const innerW = halfW - cornerRadius;
  const innerH = halfH - cornerRadius;
  const ax = Math.abs(x);
  const az = Math.abs(z);

  if (ax > innerW + 1e-5 && az > innerH + 1e-5) {
    const cx = x < 0 ? -innerW : innerW;
    const cz = z < 0 ? -innerH : innerH;
    const dx = x - cx;
    const dz = z - cz;
    const len = Math.hypot(dx, dz) || 1;
    return [dx / len, dz / len];
  }

  if (Math.abs(ax - halfW) < Math.abs(az - halfH)) {
    return [x < 0 ? -1 : 1, 0];
  }
  return [0, z < 0 ? -1 : 1];
}

/**
 * Builds a subdivided 3D rounded-rectangle playing card geometry flat on the XZ plane:
 * - Width along X: [-CARD_WIDTH/2, +CARD_WIDTH/2]
 * - Height along Z: [-CARD_HEIGHT/2, +CARD_HEIGHT/2] (top at -Z, bottom at +Z)
 * - Thickness along Y: [-CARD_THICKNESS/2, +CARD_THICKNESS/2]
 *
 * Material groups:
 * - Group 0: Top face (+Y normal = Card Face)
 * - Group 1: Bottom face (-Y normal = Card Back, X-mirrored UVs so upright when rz = PI)
 * - Group 2: Continuous rounded perimeter edge strip
 */
export function createPokerCardGeometry(
  width = CARD_WIDTH,
  height = CARD_HEIGHT,
  thickness = CARD_THICKNESS,
  cornerRadius = 0.068
): THREE.BufferGeometry {
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const halfT = thickness * 0.5;

  // 20 x 24 total segments (3 dense steps per corner + 14/18 interior segments)
  const xs = buildAxisStops(halfW, cornerRadius, 3, 14);
  const zs = buildAxisStops(halfH, cornerRadius, 3, 18);
  const cols = xs.length;
  const rows = zs.length;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Precompute rounded 2D grid coordinates once
  const gridX = new Float32Array(cols * rows);
  const gridZ = new Float32Array(cols * rows);
  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const [mx, mz] = mapToRoundedRect(xs[ix], zs[iz], halfW, halfH, cornerRadius);
      const idx = iz * cols + ix;
      gridX[idx] = mx;
      gridZ[idx] = mz;
    }
  }

  // Group 0: Top Face (+Y, Card Face)
  const topBase = 0;
  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const idx = iz * cols + ix;
      const x = gridX[idx];
      const z = gridZ[idx];
      positions.push(x, halfT, z);
      normals.push(0, 1, 0);
      uvs.push((x + halfW) / width, 1 - (z + halfH) / height);
    }
  }

  const topIndexStart = indices.length;
  for (let iz = 0; iz < rows - 1; iz++) {
    for (let ix = 0; ix < cols - 1; ix++) {
      const v0 = topBase + iz * cols + ix;
      const v1 = topBase + (iz + 1) * cols + ix;
      const v2 = topBase + (iz + 1) * cols + (ix + 1);
      const v3 = topBase + iz * cols + (ix + 1);
      indices.push(v0, v1, v2, v0, v2, v3);
    }
  }
  const topIndexCount = indices.length - topIndexStart;

  // Group 1: Bottom Face (-Y, Card Back)
  const botBase = positions.length / 3;
  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const idx = iz * cols + ix;
      const x = gridX[idx];
      const z = gridZ[idx];
      positions.push(x, -halfT, z);
      normals.push(0, -1, 0);
      // Mirror U in X so back artwork reads upright left-to-right when rz = Math.PI
      uvs.push(1 - (x + halfW) / width, 1 - (z + halfH) / height);
    }
  }

  const botIndexStart = indices.length;
  for (let iz = 0; iz < rows - 1; iz++) {
    for (let ix = 0; ix < cols - 1; ix++) {
      const v0 = botBase + iz * cols + ix;
      const v1 = botBase + (iz + 1) * cols + ix;
      const v2 = botBase + (iz + 1) * cols + (ix + 1);
      const v3 = botBase + iz * cols + (ix + 1);
      indices.push(v0, v2, v1, v0, v3, v2);
    }
  }
  const botIndexCount = indices.length - botIndexStart;

  // Group 2: Continuous 3D Chamfered Micro-Bevel + Rounded Perimeter Edge Strip
  // Real die-cut playing cards have a tiny 45° beveled paper rim on both top & bottom edges
  // that catches grazing specular light on the lit side and darkens cleanly on the shadow side!
  // Walk clockwise viewed from +Y: top (-Z) left->right, right (+X) top->bottom,
  // bottom (+Z) right->left, left (-X) bottom->top.
  const ring: Array<[number, number]> = [];
  for (let ix = 0; ix < cols; ix++) {
    ring.push([gridX[ix], gridZ[ix]]);
  }
  for (let iz = 1; iz < rows; iz++) {
    const idx = iz * cols + (cols - 1);
    ring.push([gridX[idx], gridZ[idx]]);
  }
  for (let ix = cols - 2; ix >= 0; ix--) {
    const idx = (rows - 1) * cols + ix;
    ring.push([gridX[idx], gridZ[idx]]);
  }
  for (let iz = rows - 2; iz >= 0; iz--) {
    const idx = iz * cols;
    ring.push([gridX[idx], gridZ[idx]]);
  }

  let totalPerimeter = 0;
  const cumLen = new Float32Array(ring.length);
  for (let i = 1; i < ring.length; i++) {
    totalPerimeter += Math.hypot(
      ring[i][0] - ring[i - 1][0],
      ring[i][1] - ring[i - 1][1]
    );
    cumLen[i] = totalPerimeter;
  }
  const invPerim = totalPerimeter > 1e-6 ? 1 / totalPerimeter : 1;

  // 2-ring flush rounded perimeter wall (top +halfT -> bottom -halfT, pure outward normal (nx, 0, nz)):
  // Eliminates the 53 sub-pixel V-groove notches that previously caused shadow-map & depth-buffer
  // moiré beat rings on stacked 54-card decks, while face/back SDF die-cut rim shading + SSCS/HBAO
  // keep overlapping card perimeters razor-crisp!
  const edgeBase = positions.length / 3;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [nx, nz] = computeEdgeOutwardNormal(x, z, halfW, halfH, cornerRadius);
    const u = cumLen[i] * invPerim;

    // 0: Top perimeter rim (+halfT)
    positions.push(x, halfT, z);
    normals.push(nx, 0, nz);
    uvs.push(u, 1.0);

    // 1: Bottom perimeter rim (-halfT)
    positions.push(x, -halfT, z);
    normals.push(nx, 0, nz);
    uvs.push(u, 0.0);
  }

  const edgeIndexStart = indices.length;
  for (let i = 0; i < ring.length - 1; i++) {
    const b0 = edgeBase + i * 2;
    const n0 = edgeBase + (i + 1) * 2;
    indices.push(b0, n0, b0 + 1, n0, n0 + 1, b0 + 1);
  }
  const edgeIndexCount = indices.length - edgeIndexStart;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  geometry.addGroup(topIndexStart, topIndexCount, 0);
  geometry.addGroup(botIndexStart, botIndexCount, 1);
  geometry.addGroup(edgeIndexStart, edgeIndexCount, 2);

  geometry.computeBoundingBox();
  // Slightly generous bounding sphere to cover bent/curled displacements safely
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.4);

  return geometry;
}

const DEFORM_GLSL_HELPERS = /* glsl */ `
uniform float uBendX;
uniform float uBendY;
uniform float uCurl;
uniform float uCurlAngle;
uniform float uCurlRadius;

void deformCardVertex(inout vec3 pos, inout vec3 nrm) {
  // 1. Cylindrical corner peel from local (+W/2, +H/2)
  // When card stands face-down (rx = PI/2, rz = PI), local (+W/2, +H/2) is bottom-left on screen,
  // and curling toward local -Y rolls the corner forward toward the camera revealing the face underside.
  if (uCurl > 0.0001) {
    vec2 corner = vec2(${(CARD_WIDTH * 0.5).toFixed(4)}, ${(CARD_HEIGHT * 0.5).toFixed(4)});
    vec2 nOut = normalize(vec2(cos(uCurlAngle), sin(uCurlAngle)));
    vec2 nIn = -nOut;
    float travel = clamp(uCurl, 0.0, 1.15) * 1.18;
    vec2 lineOrigin = corner + nIn * travel;

    vec2 p = pos.xz;
    float d = dot(p - lineOrigin, nOut);
    if (d > 0.0) {
      float R = max(uCurlRadius, 0.075);
      float maxTheta = 3.04;
      float maxArc = maxTheta * R;
      float theta = min(d, maxArc) / R;
      float excess = max(0.0, d - maxArc);

      float s = sin(theta);
      float c = cos(theta);

      // Local orthonormal frame rotated around crease tangent
      vec3 tVec = vec3(nOut.x * c, -s, nOut.y * c);
      vec3 rVec = vec3(nOut.x * s, c, nOut.y * s);

      vec2 baseXZ = p - nOut * d;
      vec3 centerPos = vec3(baseXZ.x, -R, baseXZ.y) + rVec * R + tVec * excess;

      // Preserve exact card thickness along rotated radial normal (zero face/back z-fighting)
      pos = centerPos + rVec * pos.y;

      // Rotate surface normal cleanly along the same cylindrical frame
      float nD = dot(nrm.xz, nOut);
      float nY = nrm.y;
      vec2 nTan = nrm.xz - nOut * nD;
      nrm = normalize(vec3(nTan.x, 0.0, nTan.y) + tVec * nD + rVec * nY);
    }
  }

  // 2. Quadratic arch bend along local X and local Z
  if (abs(uBendX) > 0.0001 || abs(uBendY) > 0.0001) {
    float sx = 2.0 * uBendX * pos.x;
    float sz = 2.0 * uBendY * pos.z;
    pos.y += uBendX * pos.x * pos.x + uBendY * pos.z * pos.z;
    nrm = normalize(nrm + vec3(-sx * nrm.y, sx * nrm.x + sz * nrm.z, -sz * nrm.y));
  }
}
`;

/**
 * Injects GPU vertex bending and cylindrical corner-peel deformation into a
 * MeshStandardMaterial or MeshDepthMaterial. Uses a shared customProgramCacheKey
 * so all 54 cards reuse just 2 compiled WebGL programs (standard + depth) while
 * maintaining independent per-card uniform values.
 */
export function applyCardDeformShader(
  material: THREE.MeshStandardMaterial | THREE.MeshDepthMaterial,
  uniforms: CardDeformUniforms,
  hasNormals: boolean,
  enableDieCutRim = false,
  enableEdgeAntiMoire = false
): void {
  const cacheKey = hasNormals
    ? enableDieCutRim
      ? 'poker-card-deform-std-rim-v3'
      : enableEdgeAntiMoire
        ? 'poker-card-deform-std-edge-aa-v3'
        : 'poker-card-deform-std-v3'
    : 'poker-card-deform-depth-v3';
  material.customProgramCacheKey = () => cacheKey;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBendX = uniforms.uBendX;
    shader.uniforms.uBendY = uniforms.uBendY;
    shader.uniforms.uCurl = uniforms.uCurl;
    shader.uniforms.uCurlAngle = uniforms.uCurlAngle;
    shader.uniforms.uCurlRadius = uniforms.uCurlRadius;

    const extraVertDecl = [
      enableDieCutRim ? 'varying vec2 vCardLocalXZ;' : '',
      enableEdgeAntiMoire ? 'varying float vCardEdgeV;\nvarying vec3 vEdgeFlatViewNormal;' : '',
    ]
      .filter(Boolean)
      .join('\n');

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>\n${extraVertDecl}\n${DEFORM_GLSL_HELPERS}`
    );

    if (hasNormals) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        ${
          enableEdgeAntiMoire
            ? `{
          vec3 _flatObjNrm = vec3(normal.x, 0.0, normal.z);
          float _flatLen = length(_flatObjNrm);
          _flatObjNrm = _flatLen > 1e-4 ? (_flatObjNrm / _flatLen) : vec3(0.0, 1.0, 0.0);
          vec3 _flatPosTmp = vec3(position);
          deformCardVertex(_flatPosTmp, _flatObjNrm);
          vEdgeFlatViewNormal = normalize(normalMatrix * _flatObjNrm);
          vCardEdgeV = uv.y;
        }`
            : ''
        }
        {
          vec3 _cardDeformPosTmp = vec3(position);
          deformCardVertex(_cardDeformPosTmp, objectNormal);
        }`
      );
    }

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      ${enableDieCutRim ? 'vCardLocalXZ = position.xz;\n' : ''}
      {
        vec3 _cardDeformNrmTmp = vec3(0.0, 1.0, 0.0);
        deformCardVertex(transformed, _cardDeformNrmTmp);
      }`
    );

    // Subtle physical die-cut compressed paper rim roll-off on card faces & backs:
    // Prevents overlapping white card borders from fusing into one flat featureless white blob!
    if (enableDieCutRim) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        varying vec2 vCardLocalXZ;
        float sdRoundedCard(vec2 p, vec2 b, float r) {
          vec2 q = abs(p) - b + r;
          return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
        }`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Signed distance inward from rounded card perimeter (0 at cut edge, positive inward)
          float edgeDist = -sdRoundedCard(vCardLocalXZ, vec2(${(CARD_WIDTH * 0.5).toFixed(4)}, ${(CARD_HEIGHT * 0.5).toFixed(4)}), 0.068);
          // Micro die-cut bevel compression shadow along outer 1.2mm + faint warm hairline paper edge
          float rimShade = mix(0.86, 1.0, smoothstep(0.0, 0.016, edgeDist));
          float innerGlow = mix(0.96, 1.0, smoothstep(0.010, 0.042, edgeDist));
          diffuseColor.rgb *= rimShade * innerGlow;
        }`
      );
    }

    // Stacked-card Anti-Moiré Band-Limiting (Screen-space derivative Nyquist filtering + Specular AA):
    // 1) Disables coarse directional shadow-map sampling ONLY on the 0.3mm side strip so the 0.0066
    //    shadow texel grid never beats against 0.0056 stacked card edges (face/back/tabletop keep full shadows!).
    // 2) Smoothly band-limits the 3-ply paper stripe texture via fwidth(vCardEdgeV) to its exact mean tone
    //    when cards compress near Nyquist frequency, while preserving blue-core paper detail in macro views.
    if (enableEdgeAntiMoire) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#ifdef USE_SHADOWMAP
          #undef USE_SHADOWMAP
        #endif
        #include <common>
        varying float vCardEdgeV;
        varying vec3 vEdgeFlatViewNormal;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          float _edgeCardsPerPx = fwidth( vCardEdgeV );
          float _edgeMoireFade = smoothstep( 0.14, 0.48, _edgeCardsPerPx );
          // Energy-preserving warm paper edge average (eliminates high-frequency 3-ply stripe aliasing)
          sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, vec3( 0.875, 0.862, 0.838 ), _edgeMoireFade );
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        {
          float _nrmCardsPerPx = fwidth( vCardEdgeV );
          float _nrmMoireFade = smoothstep( 0.14, 0.44, _nrmCardsPerPx );
          vec3 _flatN = normalize( vEdgeFlatViewNormal ) * faceDirection;
          normal = normalize( mix( normal, _flatN, _nrmMoireFade ) );
        }`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float _rghCardsPerPx = fwidth( vCardEdgeV );
          float _rghMoireFade = smoothstep( 0.14, 0.50, _rghCardsPerPx );
          roughnessFactor = clamp( roughnessFactor + _rghMoireFade * 0.20, 0.0, 1.0 );
        }`
      );
    }
  };
}
