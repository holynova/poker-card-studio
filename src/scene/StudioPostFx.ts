import * as THREE from 'three';

/**
 * Generates a subtle Air-Cushion / micro-linen embossed playing-card normal map
 * (Bicycle / Yaoji satin varnish dimple texture) so overlapping cards catch
 * grazing studio softbox sheen organically instead of reflecting flat uniform white.
 */
export function createCardLinenNormalTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const freq = (Math.PI * 2 * 16) / size; // 16 subtle micro-linen cells per tile

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Smooth woven air-cushion dimple derivatives (dH/dx, dH/dy)
      const sx = Math.sin(x * freq);
      const cx = Math.cos(x * freq);
      const sy = Math.sin(y * freq);
      const cy = Math.cos(y * freq);

      // Gentle cross-linen height gradient
      const dHdx = (cx * (0.6 + 0.4 * sy)) * 0.28;
      const dHdy = (cy * (0.6 + 0.4 * sx)) * 0.28;

      const nx = -dHdx;
      const ny = -dHdy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 8);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Pass 1 (Full-Resolution):
 * Industry-standard Screen-Space Contact Shadows (SSCS, Unreal/Bend Studio)
 * + Dual-Radius Ground-Truth Horizon Ambient Occlusion (Micro-HBAO).
 *
 * Resolves sub-millimeter 0.0056-unit card-over-card overlap steps that coarse
 * directional shadow maps cannot capture:
 * - Upper card stays 100% crisp and bright (negative elevation -> 0 occlusion).
 * - Lower card receives a soft, physically-grounded contact shadow + crevice AO
 *   hugging the upper card's beveled perimeter!
 *
 * Output RGBA:
 * - R: Combined ambient occlusion factor (0 = unoccluded, 1 = deep crevice)
 * - G: Directional screen-space contact shadow (0 = lit, 1 = shadowed)
 * - B: Linear view-space depth normalized for edge-aware bilateral denoise
 */
export function createContactShadowAoMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uDepthTex: { value: null as THREE.Texture | null },
      uProjection: { value: new THREE.Matrix4() },
      uInvProjection: { value: new THREE.Matrix4() },
      uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uKeyLightViewDir: { value: new THREE.Vector3(0.4, 0.7, 0.5) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDepthTex;
      uniform mat4 uProjection;
      uniform mat4 uInvProjection;
      uniform vec2 uTexelSize;
      uniform vec3 uKeyLightViewDir;
      varying vec2 vUv;

      // Interleaved Gradient Noise (Jorge Jimenez / COD:AW) for alias-free dithering
      float ign(vec2 pixel) {
        return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
      }

      vec3 getViewPos(vec2 uv, float depth) {
        vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec4 vp = uInvProjection * clip;
        return vp.xyz / vp.w;
      }

      vec3 bestEdgeDelta(vec2 uv, vec3 P, vec2 stepUv) {
        float dPos = texture2D(uDepthTex, clamp(uv + stepUv, 0.0, 1.0)).r;
        float dNeg = texture2D(uDepthTex, clamp(uv - stepUv, 0.0, 1.0)).r;
        vec3 pPos = getViewPos(uv + stepUv, dPos);
        vec3 pNeg = getViewPos(uv - stepUv, dNeg);
        vec3 d1 = pPos - P;
        vec3 d2 = P - pNeg;
        return (abs(d1.z) < abs(d2.z)) ? d1 : d2;
      }

      void main() {
        float depth = texture2D(uDepthTex, vUv).r;
        // Skip sky dome background
        if (depth >= 0.9995) {
          gl_FragColor = vec4(0.0, 0.0, 1.0, 1.0);
          return;
        }

        vec3 P = getViewPos(vUv, depth);
        float viewDist = -P.z;
        // Skip far horizon tabletop beyond studio stage
        if (viewDist > 30.0) {
          gl_FragColor = vec4(0.0, 0.0, clamp(viewDist / 30.0, 0.0, 1.0), 1.0);
          return;
        }

        vec3 dX = bestEdgeDelta(vUv, P, vec2(uTexelSize.x, 0.0));
        vec3 dY = bestEdgeDelta(vUv, P, vec2(0.0, uTexelSize.y));
        vec3 N = normalize(cross(dX, dY));
        if (dot(N, -P) < 0.0) N = -N;
        float viewFacing = clamp(dot(N, normalize(-P)), 0.0, 1.0);
        float microFacingGuard = smoothstep(0.10, 0.34, viewFacing);

        vec2 pixelCoord = vUv / max(uTexelSize, vec2(1e-5));
        float noise = ign(pixelCoord);
        float baseAngle = noise * 6.2831853;

        // World-space to UV projection scale at current depth
        // uProjection[0][0] = 1 / (aspect * tan(fov/2)), uProjection[1][1] = 1 / tan(fov/2)
        vec2 uvPerWorld = vec2(uProjection[0][0], uProjection[1][1]) * (0.5 / max(viewDist, 0.4));

        // ------------------------------------------------------------------
        // 1. Dual-Radius Micro-HBAO (Card-on-Card 0.0056 step + Broad Table AO)
        // ------------------------------------------------------------------
        float microAo = 0.0;
        float broadAo = 0.0;

        // Tight card-edge crevice radius (0.058 world units): resolves 0.0056 card steps cleanly!
        const float R_MICRO = 0.058;
        // Broad tabletop & deck-stack ambient contact radius (0.28 world units)
        const float R_BROAD = 0.28;

        for (int i = 0; i < 8; i++) {
          float ang = baseAngle + float(i) * 0.78539816; // 2*PI/8
          vec2 dir = vec2(cos(ang), sin(ang));

          // Micro pass (2 rings: 0.42*R and 1.0*R) for crisp card-overlap crease
          float maxSinMicro = 0.0;
          for (int s = 1; s <= 2; s++) {
            float frac = (float(s) - 0.35 + 0.35 * noise) * 0.5;
            vec2 suv = vUv + dir * (R_MICRO * frac) * uvPerWorld;
            if (suv.x > 0.001 && suv.x < 0.999 && suv.y > 0.001 && suv.y < 0.999) {
              float sd = texture2D(uDepthTex, suv).r;
              if (sd < 0.9995) {
                vec3 S = getViewPos(suv, sd);
                vec3 D = S - P;
                float dist = length(D);
                float elev = dot(D, N);
                // Strictly positive elevation (> 0.0022) & tight range (< 0.11) -> ONLY upper overlapping edges darken lower surface!
                if (elev > 0.0020 && dist > 0.001 && dist < R_MICRO * 1.9) {
                  float sinH = clamp(elev / dist, 0.0, 1.0);
                  float atten = 1.0 - smoothstep(0.0, R_MICRO * 1.9, dist);
                  // Gentle contrast curve so 0.35mm card steps produce visible realistic contact occlusion
                  float occ = pow(sinH, 0.78) * atten;
                  maxSinMicro = max(maxSinMicro, occ);
                }
              }
            }
          }
          microAo += maxSinMicro;

          // Broad pass (2 rings) for soft studio ambient darkening under decks & spreads
          float maxSinBroad = 0.0;
          for (int s = 1; s <= 2; s++) {
            float frac = (float(s) - 0.3 + 0.3 * noise) * 0.5;
            vec2 suv = vUv + dir * (R_BROAD * frac) * uvPerWorld;
            if (suv.x > 0.001 && suv.x < 0.999 && suv.y > 0.001 && suv.y < 0.999) {
              float sd = texture2D(uDepthTex, suv).r;
              if (sd < 0.9995) {
                vec3 S = getViewPos(suv, sd);
                vec3 D = S - P;
                float dist = length(D);
                float elev = dot(D, N);
                if (elev > 0.004 && dist > 0.005 && dist < R_BROAD * 1.65) {
                  float sinH = clamp((elev - 0.003) / dist, 0.0, 1.0);
                  float atten = 1.0 - smoothstep(0.0, R_BROAD * 1.65, dist);
                  maxSinBroad = max(maxSinBroad, sinH * atten);
                }
              }
            }
          }
          broadAo += maxSinBroad;
        }

        microAo = clamp((microAo / 8.0) * 1.95 * microFacingGuard, 0.0, 1.0);
        broadAo = clamp((broadAo / 8.0) * 1.15, 0.0, 1.0);
        float combinedAo = clamp(max(microAo, broadAo * 0.72) + min(microAo, broadAo) * 0.25, 0.0, 1.0);

        // ------------------------------------------------------------------
        // 2. Screen-Space Contact Shadows (SSCS) along Key Light Direction
        // ------------------------------------------------------------------
        float contactShadow = 0.0;
        vec3 L = normalize(uKeyLightViewDir);
        float ndotl = dot(N, L);
        if (ndotl > 0.04) {
          // March 12 micro-steps from 0.005 up to 0.22 world units toward key light
          const int STEPS = 12;
          const float MAX_RAY = 0.22;
          vec3 rayOrigin = P + N * 0.0010;

          for (int s = 1; s <= STEPS; s++) {
            float u = (float(s) - 0.5 + (noise - 0.5) * 0.7) / float(STEPS);
            // Quadratic spacing packs dense precision right at 0.005..0.04 (card thickness scale!)
            float rayDist = MAX_RAY * (u * u * 0.78 + u * 0.22);
            vec3 samplePos = rayOrigin + L * rayDist;

            vec4 proj = uProjection * vec4(samplePos, 1.0);
            vec2 suv = (proj.xy / proj.w) * 0.5 + 0.5;
            if (suv.x <= 0.001 || suv.x >= 0.999 || suv.y <= 0.001 || suv.y >= 0.999) break;

            float sDepth = texture2D(uDepthTex, suv).r;
            if (sDepth >= 0.9995) continue;
            vec3 scenePos = getViewPos(suv, sDepth);

            // In view space (-Z forward), scenePos.z > samplePos.z means scene surface is closer to camera -> occludes ray!
            float dz = scenePos.z - samplePos.z;
            // Thickness window [0.0016, 0.14]: catches 0.0056 thin cards cleanly without false background hits
            if (dz > 0.0016 && dz < 0.14) {
              float distFade = 1.0 - smoothstep(0.55, 1.0, u);
              float thickFade = 1.0 - smoothstep(0.06, 0.14, dz);
              contactShadow = max(contactShadow, distFade * thickFade);
              if (contactShadow > 0.92) break;
            }
          }
          contactShadow *= smoothstep(0.04, 0.20, ndotl);
        }

        gl_FragColor = vec4(combinedAo, contactShadow, clamp(viewDist / 30.0, 0.0, 1.0), 1.0);
      }
    `,
  });
}

/**
 * Pass 2 (Edge-Aware Bilateral Denoise + Physical Shadow/AO Composite + ACES Tone Mapping):
 * Smooths out IGN dither noise across flat cards & tabletop while keeping card overlap
 * edges 100% razor-sharp via strict linear-depth bilateral weights!
 */
export function createStudioCompositeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.NormalBlending,
    toneMapped: true,
    uniforms: {
      uColorTex: { value: null as THREE.Texture | null },
      uAoTex: { value: null as THREE.Texture | null },
      uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uAoStrength: { value: 0.56 },
      uContactShadowStrength: { value: 0.52 },
      uShadowTint: { value: new THREE.Color('#2a2219') },
      uVignetteStrength: { value: 0.16 },
      uApplyToneMapping: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uColorTex;
      uniform sampler2D uAoTex;
      uniform vec2 uTexelSize;
      uniform float uAoStrength;
      uniform float uContactShadowStrength;
      uniform vec3 uShadowTint;
      uniform float uVignetteStrength;
      uniform float uApplyToneMapping;
      varying vec2 vUv;

      void main() {
        vec4 baseColor = texture2D(uColorTex, vUv);
        vec3 centerSample = texture2D(uAoTex, vUv).rgb;
        float centerZ = centerSample.b;

        // 5x5 sparse cross-bilateral filter: silky smooth on flat surfaces, zero bleed across card edges!
        vec2 aoAcc = centerSample.rg * 1.4;
        float wAcc = 1.4;

        for (int dy = -2; dy <= 2; dy++) {
          for (int dx = -2; dx <= 2; dx++) {
            if (dx == 0 && dy == 0) continue;
            // Skip extreme corners for fast 21-tap circular kernel
            if (abs(dx) == 2 && abs(dy) == 2) continue;
            vec2 off = vec2(float(dx), float(dy)) * uTexelSize;
            vec3 s = texture2D(uAoTex, clamp(vUv + off, 0.0, 1.0)).rgb;
            float spatialW = exp(-float(dx * dx + dy * dy) * 0.24);
            // Tight depth edge weight (0.0056 / 30 = 0.000187 normalized depth step -> scale 4200 preserves every single card edge!)
            float dz = abs(s.b - centerZ);
            float depthW = exp(-dz * 4200.0);
            float w = spatialW * depthW;
            aoAcc += s.rg * w;
            wAcc += w;
          }
        }

        vec2 filtered = aoAcc / max(wAcc, 1e-4);
        float ao = filtered.x;
        float contactShadow = filtered.y;

        // Physically grounded shadow & crevice darkening (tinted slightly warm/cool instead of dead black!)
        vec3 aoFactor = mix(vec3(1.0), mix(vec3(0.42), uShadowTint, 0.35) + vec3(0.18), ao * uAoStrength);
        vec3 csFactor = mix(vec3(1.0), mix(vec3(0.46), uShadowTint, 0.42) + vec3(0.14), contactShadow * uContactShadowStrength);

        vec3 col = baseColor.rgb * aoFactor * csFactor;

        // Gentle photographic optical vignette (studio medium-format lens falloff)
        vec2 vigUv = (vUv - 0.5) * vec2(1.25, 1.0);
        float vig = 1.0 - dot(vigUv, vigUv) * uVignetteStrength;
        col *= clamp(vig, 0.72, 1.0);

        gl_FragColor = vec4(col, baseColor.a);
        if (uApplyToneMapping > 0.5) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
  });
}
