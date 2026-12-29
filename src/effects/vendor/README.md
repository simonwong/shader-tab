# Vendored renderer code

Third-party drawing code copied into Shader Tab. Each file keeps its copyright
line and a "Modified by Shader Tab" note; full license texts ship in
`public/licenses/`. See `docs/shader-license-review.md` for the license review.

## ThreeUI (MIT, copyright Meng To)

Upstream: https://github.com/MengTo/threeui (license: `public/licenses/threeui.txt`).
The code was copied on 2026-09-21; the upstream head at that time was
`68802d5428071ada5c20db8094b1649e6bb770ed` (2026-09-01). The exact commit was not
recorded when the files were copied.

| File | Upstream source | Local changes |
| --- | --- | --- |
| `dataPixelArcRenderer.ts` | `src/shaders/data-pixel-arc/dataPixelArcRenderer.ts` | Shared clock and pixel budget; hue and saturation options removed, mode replaced by a `uLight` uniform. Now a fragment shader (`DATA_PIXEL_ARC_FRAGMENT`) that draws the same cell grid and arc as the original Canvas 2D loop; output is clamped and multiplied by `uDim`. |
| `predictiveArcRenderer.ts` | `src/shaders/predictive-arc/predictiveArcRenderer.ts` | Shared clock; hue and saturation options removed, mode replaced by a `uLight` uniform. Now a fragment shader (`PREDICTIVE_ARC_FRAGMENT`) that reproduces the Canvas 2D dot draw order, additive (dark) and source-over (light) blending and Chrome's edge coverage; each pixel visits the two dots per axis that can reach it (three below density 0.5); output multiplied by `uDim`. |
| `ribbon-field-shaders.ts` | `src/shaders/ribbon-field/ribbonFieldShaders.ts` | Added the `lightMode` branch for the day theme; the fine grain stays still instead of changing every frame; output clamped and multiplied by `uDim`. |
| `void-field-shaders.ts` | `src/shaders/neuform-isolated/` (Void Field, `sources/void-protocol.html`) | Output clamped and multiplied by `uDim`. Per-frame row flicker removed; pulse at 0.4x speed; pointer shift 0.02 instead of 0.05. |
| `amber-halftone-shaders.ts` | `src/shaders/neuform-isolated/` (Amber Halftone, `sources/amber-halftone.html`) | The three.js point cloud is replaced by one fullscreen fragment shader that draws the same halftone dots; colours are passed as three.js passed them (linear values written out unconverted). Output multiplied by `uDim`. |

ThreeUI code also lives outside this folder:

- `drivers/arc-particles.ts`: Signal Particles and Override Grid
  (`src/shaders/neuform-isolated/sources/signal-particles.html`,
  `override-grid.html`), ported from per-dot Canvas 2D loops to fragment shaders.
- `drivers/arc-amber.ts`: the Amber Halftone driver, drawn with raw WebGL
  instead of three.js.

## ShaderGradient (MIT, copyright ruucm and stone-skipper)

Upstream: https://github.com/ruucm/shadergradient (license:
`public/licenses/shader-gradient.txt`). The plane and waterPlane vertex and
fragment shaders of `@shadergradient/react` are ported to WebGL1 GLSL in
`drivers/shader-gradient.ts`, not in this folder. three.js and React Three
Fiber are not used: the plane geometry, camera and ambient lighting are computed
on the CPU, the output is multiplied by the theme brightness, and a static
±0.5/255 dither is added against banding.

## Liquid Glass UI (MIT, copyright Bilal Abdullah Gürşen)

Upstream: https://github.com/bilalgursen/liquid-glass (license:
`public/licenses/liquid-glass-ui.txt`), read at
`eb79ea775ff7f099145a2731c4468dc756337fbf` (2026-12-16). No file is copied; the
interaction of its glass is ported, not its WebGL engine:

- `src/components/glass-motion.ts`: the hover and press swell (`HOVER_SCALE`,
  `PRESS_SCALE`, `MAX_GROW_PX` and the hover springs of `glass-layer.tsx`), the
  light of a press (`LIGHT`), the pull (`PULL`, `rubberBand`) and `stepSpring`
  from `engine.ts`. The light and the pull are themselves Glass HQ's
  liquid-glass 0.0.2 (see `docs/liquid-glass-research.md`). Local changes: the
  glass element itself is scaled and translated in CSS and the light is a
  radial gradient layer, instead of a WebGL lens; the pull leaves out the drift
  of glass that moves on the page; every spring runs 1.2 times as fast
  (`TEMPO`).

## Glasswork (MIT, copyright Kubai087)

Upstream: https://github.com/kubai087/glasswork (license:
`public/licenses/glasswork.txt`), read at
`4f0b6744b898b3a9b98fbd913ab24fdb83c53162` (2026-11-06). No file is copied:

- `src/components/liquid-glass-maps.ts`: the falloff of the bend (`BEND_POWER`).
- `src/components/LiquidGlassPanel.tsx`: the size and edge offset of a slab's rim
  (`SLAB`) and the color split in three passes (`CHANNELS`), from `lens.js`.
- `src/styles/tokens.css`: the thin tint and the tone of light glass
  (`--liquid-fill`, `--liquid-tone`), from `glass.css`. Local changes: dark glass
  lifts the backdrop instead of dimming it (sheets, with text on them, still
  dim it), and fixed values per background
  stand in for its sampling of the wallpaper.

## Other code

Paper Shaders (Grain Gradient, Dithering, Fluted Glass) is imported from the
`@paper-design/shaders` npm package and is not copied here. The Fluted Glass
sample photo (`src/assets/fluted-glass/paper-flowers.webp`) comes from the
paper-design/shaders repository (Apache-2.0). Pixel Field
(`drivers/pixel-blast.ts`) is original Shader Tab code.
