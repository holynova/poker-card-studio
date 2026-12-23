<p align="right">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Poker Card Studio — 3D WebGL playing card choreography with 12 zero-clipping acts">
</p>

<p align="center">
  <a href="https://poker-card-studio.xiaosang.cc/"><strong>Live Demo</strong></a> ·
  <a href="https://github.com/holynova/poker-card-studio"><strong>GitHub Repository</strong></a> ·
  <code>v1.0.4</code>
</p>

<p align="center">
  <img src="./assets/screenshot.png" width="100%" alt="Poker Card Studio live 3D screenshot showing Texas Hold'em on emerald casino felt with Yaoji 990 deck">
</p>

**Poker Card Studio** is an interactive 3D playing-card animation studio built with Three.js, React 19, TypeScript, and custom GPU vertex deformation shaders. Every one of the 54 cards renders at authentic paper thickness with beveled edges, procedural Web Audio foley, and verified zero-clipping 3D physics.

## Highlights

- **12 Choreography Acts (91.4s Showreel)**: 3-Row Gather, Charlier & Sybil Cut, Riffle & Bridge, Ribbon Domino Wave, Deck Flip & Thumb Fan, Aerial Card Spring, Top Shot & Snap Change, Texas Hold'em Deal, Corner Curl Peek (with manual curl slider), 4-Seat Deal, Circular Lotus Spread, and Grand Finale Reveal.
- **5 Face Styles × 6 Back Styles**: Defaults to authentic Mainland China engraved faces + Yaoji No.990 magenta marble back, plus Yaoji No.258 red micro-plaid, Yaoji No.958 navy filigree, Studio Pop, Classic Heritage, Obsidian Gold, Swiss Minimal, Celestial Deco, and Seigaiha Wave.
- **Real-Time Studio Optics**: Full-resolution 32-bit `DepthTexture` Screen-Space Contact Shadows (SSCS), dual-radius Micro-HBAO crevice occlusion, 3D 45° beveled paper rims, Air-Cushion micro-linen normal maps, selective bokeh DOF, and 5 switchable studio lighting presets (Warm Linen, Casino Felt, Walnut Lounge, Noir Spotlight, Soft Gallery).
- **Verified Zero Clipping**: Automated 15-axis 3D SAT collision & deformed-mesh floor audit passes at 25 fps across multiple seeds (`pnpm test`).

## Quick Start

```bash
pnpm install
pnpm dev
```

Build and verify locally:

```bash
pnpm typecheck && pnpm test && pnpm build
```

## Controls

| Action | Shortcut / Control |
| --- | --- |
| Play / Pause | `Space` |
| Switch Act (1–12) | `1`–`9`, `0`, `-`, `=` or `←` / `→` |
| Cycle Lighting Preset | `L` |
| Randomize Hand Feel | `S` |
| Pure Fullscreen / Mute / Reset Camera | `H` / `M` / `R` |

## Mobile & Live Access

Scan to open [https://poker-card-studio.xiaosang.cc/](https://poker-card-studio.xiaosang.cc/):

<p align="left">
  <img src="./assets/qr.png" width="160" alt="QR code for Poker Card Studio live demo">
</p>
