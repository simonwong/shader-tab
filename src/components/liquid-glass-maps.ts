/*
 * Material maps for liquid glass over a rounded rectangle, after the WGSL maps
 * in Glass-HQ/liquid-glass (MIT), which bends the backdrop inward at the rim.
 * How the bend falls off across it is Glasswork's (MIT, Copyright (c) 2026
 * Kubai087, https://github.com/kubai087/glasswork). A thin specular stroke runs the whole rim, lit from the
 * top left: brightest where the rim faces the light and, a little less, where
 * it faces away (light passing through the glass), dimmest on the diagonal
 * between them, where a soft shade darkens it. The reference lights only the
 * top and bottom and shades the sides. Inside the stroke, light gathers along
 * the far rim and leaves the near one in faint shade, which the reference has not.
 */

export interface LiquidShape {
  /** Border-box size and corner radius in CSS pixels. */
  width: number;
  height: number;
  radius: number;
  /** Map pixels per CSS pixel. */
  density: number;
  /** Depth in CSS pixels over which the rim bends the backdrop. */
  bevel: number;
  /** Depth in CSS pixels of the light and shade gathered inside the rim; the bevel's when left out. */
  glow?: number;
}

export interface BendMap {
  width: number;
  height: number;
  /** R and G hold the inward shift for feDisplacementMap, 128 is neutral. */
  displacement: Uint8ClampedArray<ArrayBuffer>;
}

export interface RimMap {
  width: number;
  height: number;
  /** White specular stroke, diffuse rim light and the glow inside the far rim. */
  light: Uint8ClampedArray<ArrayBuffer>;
  /** Black shade on the rim's diagonal away from the light and inside the near rim. */
  shade: Uint8ClampedArray<ArrayBuffer>;
}

const MAX_MAP_SIDE = 1024;
const sat = (value: number) => Math.min(1, Math.max(0, value));
const finite = (value: number, fallback: number) => (Number.isFinite(value) ? value : fallback);

/** Signed distance to the outline (negative inside) and the outward normal. */
export function roundedRectField(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const px = x - width / 2,
    py = y - height / 2;
  const qx = Math.abs(px) - (width / 2 - radius),
    qy = Math.abs(py) - (height / 2 - radius);
  if (qx > 0 && qy > 0) {
    const length = Math.hypot(qx, qy);
    return {
      distance: length - radius,
      nx: (Math.sign(px) * qx) / length,
      ny: (Math.sign(py) * qy) / length,
    };
  }
  if (qx > qy) return { distance: qx - radius, nx: Math.sign(px) || 1, ny: 0 };
  return { distance: qy - radius, nx: 0, ny: Math.sign(py) || 1 };
}

/** How fast the bend falls off across the rim: Glasswork's exponent. */
const BEND_POWER = 2.6;

/** Rim bend from 1 at the outline to 0 at the bevel depth. */
export function edgeBend(distance: number, bevel: number) {
  return Math.pow(1 - sat(-distance / bevel), BEND_POWER);
}

/** Direction the light comes from: up and to the left, 65° above the horizontal. */
const LIGHT_X = -Math.cos((65 * Math.PI) / 180),
  LIGHT_Y = -Math.sin((65 * Math.PI) / 180);
/** How much of the light reaches the rim facing away from it. */
const LIGHT_THROUGH = 0.75;
/** The rim's light where it faces neither way, as a share of its brightest. */
const RIM_FLOOR = 0.5;
/** Light gathered on the far side of the glass, and the shade it leaves on the near side: strength at the rim. */
const CAUSTIC = 0.34;
const NEAR_SHADE = 0.09;
/** Depth in CSS pixels of the soft light inside the stroke. */
const DIFFUSE_DEPTH = 4.5;
const SPECULAR_SPREAD = Math.cos(1.35);
const DIM_SPREAD = 0.6;
const SHADE_OPACITY = 0.3;
const lobe = (cosine: number, spread: number) => sat((cosine - spread) / (1 - spread));

/**
 * A lens lit from one side throws its light to the other: the inside of the rim
 * glows where it faces away from the light (positive, to 1) and lies in soft
 * shade where it faces the light (negative, to -1). This is what gives the
 * glass its thickness where the backdrop is too even to show refraction.
 */
function lightThrough(nx: number, ny: number) {
  return -(nx * LIGHT_X + ny * LIGHT_Y);
}

/** How squarely a rim with outward normal (nx, ny) faces the light, 0 to 1. */
export function rimFacing(nx: number, ny: number) {
  const toward = nx * LIGHT_X + ny * LIGHT_Y;
  const facing = toward > 0 ? toward : -toward * LIGHT_THROUGH;
  return Math.pow(lobe(facing, SPECULAR_SPREAD), 1.25);
}

/** A shape made safe to draw, and the size of its map. */
function layout(input: LiquidShape) {
  const w = Math.max(1, finite(input.width, 1)),
    h = Math.max(1, finite(input.height, 1));
  const density = Math.min(Math.max(0.25, finite(input.density, 1)), MAX_MAP_SIDE / Math.max(w, h));
  const radius = Math.min(Math.max(0, finite(input.radius, 0)), w / 2, h / 2);
  const bevel = Math.max(1, finite(input.bevel, 1));
  const glow = Math.max(1, finite(input.glow ?? bevel, bevel));
  const width = Math.max(1, Math.round(w * density)),
    height = Math.max(1, Math.round(h * density));
  return { w, h, radius, bevel, glow, width, height };
}

/** Calls `draw` for each map pixel no deeper than `depth`: most of a large pane lies further in, where a map holds nothing. */
function eachRimPixel(
  { w, h, radius, width, height }: ReturnType<typeof layout>,
  depth: number,
  draw: (offset: number, distance: number, nx: number, ny: number) => void,
) {
  // Between the corners, everything further in than this is deeper than `depth`.
  const inset = Math.max(depth, radius);
  const left = Math.ceil((inset * width) / w - 0.5),
    right = Math.floor(((w - inset) * width) / w - 0.5);
  for (let row = 0; row < height; row++) {
    const y = ((row + 0.5) * h) / height;
    const between = y >= inset && y <= h - inset;
    for (let column = 0; column < width; column++) {
      if (between && column === left && right > left) column = right;
      const x = ((column + 0.5) * w) / width;
      const { distance, nx, ny } = roundedRectField(x, y, w, h, radius);
      if (distance > -depth) draw((row * width + column) * 4, distance, nx, ny);
    }
  }
}

export function createBendMap(input: LiquidShape): BendMap {
  const shape = layout(input);
  const { width, height, bevel } = shape;
  // Neutral: no shift, opaque.
  const displacement = new Uint8ClampedArray(width * height * 4).fill(128);
  for (let alpha = 3; alpha < displacement.length; alpha += 4) displacement[alpha] = 255;
  eachRimPixel(shape, bevel, (offset, distance, nx, ny) => {
    const bend = edgeBend(distance, bevel);
    displacement[offset] = 127.5 * (1 - nx * bend) + 0.5;
    displacement[offset + 1] = 127.5 * (1 - ny * bend) + 0.5;
  });
  return { width, height, displacement };
}

export function createRimMap(input: LiquidShape): RimMap {
  const shape = layout(input);
  const { width, height, glow } = shape;
  const light = new Uint8ClampedArray(width * height * 4),
    shade = new Uint8ClampedArray(width * height * 4);
  // One map pixel, in CSS pixels: the antialiasing width.
  const aa = shape.w / width;
  eachRimPixel(shape, Math.max(glow, DIFFUSE_DEPTH, aa + 1), (offset, d, nx, ny) => {
    const coverage = sat(0.5 - d / aa);
    const stroke = sat((d + 0.9) / aa + 0.5) * coverage;
    const facing = rimFacing(nx, ny);
    const reach = RIM_FLOOR + (1 - RIM_FLOOR) * facing;
    let specular = reach * stroke;
    specular /= 1 + 0.5 * (1 - specular);
    const diffuse = reach * 0.18 * Math.pow(1 - sat(-d / DIFFUSE_DEPTH), 2) * coverage;
    // Starts inside the stroke, so the rim facing the light stays the brightest, and fades with depth.
    const inner = Math.pow(1 - sat(-d / glow), 2) * coverage * (1 - stroke);
    const through = lightThrough(nx, ny);
    const caustic = CAUSTIC * sat(through) * inner;
    light[offset] = light[offset + 1] = light[offset + 2] = 255;
    light[offset + 3] = sat(specular + diffuse + caustic) * 255;

    // The reference draws this stroke just outside the outline; this map stops at the border box.
    const rim = d + 0.5;
    const falloff = 1 - sat(-rim / 0.5);
    const ramp = 0.25 * (falloff > 0 ? 1 : 0) + 0.75 * falloff;
    const outline = ramp * sat((rim + 0.5) / aa + 0.5) * sat(-rim / aa + 0.5);
    const dim = lobe(1 - facing, DIM_SPREAD) * outline;
    const near = NEAR_SHADE * sat(-through) * inner;
    shade[offset + 3] = sat((dim / (1 + 0.4 * (1 - dim))) * SHADE_OPACITY + near) * 255;
  });
  return { width, height, light, shade };
}

/** The light laid over the shade, as one image. */
export function layRim({ light, shade }: RimMap) {
  const pixels = new Uint8ClampedArray(light.length);
  for (let offset = 0; offset < light.length; offset += 4) {
    const over = light[offset + 3]! / 255;
    const alpha = over + (shade[offset + 3]! / 255) * (1 - over);
    // The shade is black, so only the light's share of the coverage has a color.
    pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = alpha ? (255 * over) / alpha : 0;
    pixels[offset + 3] = alpha * 255;
  }
  return pixels;
}

export interface RimPatch extends LiquidShape {
  /** Size in CSS pixels of the corners, which keep theirs; the strips between them stretch. */
  sliceX: number;
  sliceY: number;
}

/**
 * The smallest shape with the same rim: along a straight side its light only
 * depends on depth, so a box of any size takes its rim from this one, cut in
 * nine (`border-image`), and the image stays small and sharp.
 */
export function rimPatch(shape: LiquidShape): RimPatch {
  const corner = Math.ceil(Math.max(shape.radius, shape.glow ?? shape.bevel, DIFFUSE_DEPTH)) + 2;
  const width = Math.min(shape.width, 2 * corner + 2),
    height = Math.min(shape.height, 2 * corner + 2);
  return {
    ...shape,
    width,
    height,
    glow: shape.glow ?? shape.bevel,
    sliceX: Math.min(corner, width / 2),
    sliceY: Math.min(corner, height / 2),
  };
}
