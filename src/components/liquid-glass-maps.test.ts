import { describe, expect, it } from 'vitest';
import {
  createBendMap,
  createRimMap,
  edgeBend,
  layRim,
  rimPatch,
  roundedRectField,
  type LiquidShape,
} from './liquid-glass-maps';

const capsule = { width: 120, height: 44, radius: 22, density: 1, bevel: 16 };
const createLiquidMaps = (shape: LiquidShape) => ({
  ...createBendMap(shape),
  ...createRimMap(shape),
});
const pixel =
  (maps: ReturnType<typeof createLiquidMaps>, plane: 'displacement' | 'light' | 'shade') =>
  (x: number, y: number) =>
    Array.from(maps[plane].slice((y * maps.width + x) * 4, (y * maps.width + x) * 4 + 4));

describe('liquid glass maps', () => {
  it('measures distance and outward normals on sides and corners', () => {
    expect(roundedRectField(60, 22, 120, 44, 22)).toEqual({ distance: -22, nx: 0, ny: 1 });
    const left = roundedRectField(2, 22, 120, 44, 22),
      right = roundedRectField(118, 22, 120, 44, 22);
    expect(left.distance).toBeCloseTo(right.distance);
    expect(left.nx).toBeCloseTo(-1);
    expect(right.nx).toBeCloseTo(1);
    const corner = roundedRectField(10, 10, 120, 44, 22);
    expect(Math.hypot(corner.nx, corner.ny)).toBeCloseTo(1);
    expect(corner.nx).toBeLessThan(0);
    expect(corner.ny).toBeLessThan(0);
  });

  it('bends fully at the outline and not past the bevel', () => {
    expect(edgeBend(0, 16)).toBe(1);
    expect(edgeBend(-16, 16)).toBe(0);
    expect(edgeBend(-30, 16)).toBe(0);
    let previous = 1;
    for (let distance = -0.5; distance > -16; distance -= 0.5) {
      const bend = edgeBend(distance, 16);
      expect(bend).toBeLessThanOrEqual(previous);
      previous = bend;
    }
  });

  it('shifts the backdrop inward at opposite rims and leaves the center neutral', () => {
    const at = pixel(createLiquidMaps(capsule), 'displacement');
    expect(at(60, 22)).toEqual([128, 128, 128, 255]);
    // feDisplacementMap samples at x + scale * (R - 0.5): the left rim reads from the right.
    expect(at(1, 22)[0]).toBeGreaterThan(200);
    expect(at(118, 22)[0]).toBeLessThan(55);
    expect(at(1, 22)[0]! + at(118, 22)[0]!).toBeCloseTo(255, -1);
    expect(at(60, 0)[1]).toBeGreaterThan(200);
    expect(at(60, 43)[1]).toBeLessThan(55);
  });

  it('lights the whole rim, brightest toward the light at the top left and its opposite', () => {
    // At density 2, as on most screens: one map pixel is too coarse for a diagonal stroke.
    const maps = createLiquidMaps({ ...capsule, density: 2 });
    const light = (x: number, y: number) => pixel(maps, 'light')(x, y)[3]!,
      shade = (x: number, y: number) => pixel(maps, 'shade')(x, y)[3]!;
    // The brightest pixel on the ray from (cx, cy) outward at `degrees` (0° is right, 90° down), in CSS px.
    const rim = (cx: number, cy: number, degrees: number, at = light, from = 15) => {
      const [dx, dy] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
      let most = 0;
      for (let r = from; r < 23; r += 0.1) {
        const [x, y] = [Math.floor((cx + dx * r) * 2), Math.floor((cy + dy * r) * 2)];
        if (x >= 0 && x < maps.width && y >= 0 && y < maps.height) most = Math.max(most, at(x, y));
      }
      return most;
    };
    const top = rim(60, 22, -90),
      bottom = rim(60, 22, 90),
      left = rim(22, 22, 180),
      right = rim(98, 22, 0),
      topLeft = rim(22, 22, -135),
      topRight = rim(98, 22, -45),
      bottomLeft = rim(22, 22, 135),
      bottomRight = rim(98, 22, 45);
    for (const lit of [top, bottom, left, right, topLeft, topRight, bottomLeft, bottomRight]) {
      expect(lit).toBeGreaterThan(110);
    }
    expect(topLeft).toBeGreaterThan(200);
    expect(topLeft).toBeGreaterThan(topRight + 80);
    expect(bottomRight).toBeGreaterThan(bottomLeft + 40);
    expect(top).toBeGreaterThan(bottom);
    expect(light(120, 44)).toBe(0);
    // On the outline itself, the shade sits on the diagonal the light misses.
    const outline = (cx: number, degrees: number) => rim(cx, 22, degrees, shade, 21.3);
    expect(outline(98, -45)).toBeGreaterThan(outline(22, -135) + 10);
    expect(shade(120, 0)).toBe(0);
    expect(shade(120, 44)).toBe(0);
  });

  it('gathers light inside the far rim, shades the near one and leaves the middle clear', () => {
    const maps = createLiquidMaps({ ...capsule, density: 2 });
    const light = (x: number, y: number) => pixel(maps, 'light')(x * 2, y * 2)[3]!,
      shade = (x: number, y: number) => pixel(maps, 'shade')(x * 2, y * 2)[3]!;
    // 6 px in, past the stroke and the diffuse light.
    expect(light(60, 38)).toBeGreaterThan(20);
    expect(light(60, 6)).toBe(0);
    expect(shade(60, 6)).toBeGreaterThan(4);
    expect(shade(60, 38)).toBe(0);
    // Falls off with depth, to nothing at the bevel.
    expect(light(60, 41)).toBeGreaterThan(light(60, 38));
    expect(light(60, 38)).toBeGreaterThan(light(60, 33));
    expect([light(60, 22), shade(60, 22)]).toEqual([0, 0]);
  });

  it('keeps the light near the rim where the bend reaches further in', () => {
    const slab = { width: 440, height: 90, radius: 22, density: 1, bevel: 26 };
    const wide = createLiquidMaps(slab),
      near = createLiquidMaps({ ...slab, glow: 10 });
    // 15 px above the bottom edge: inside the bend, past the shorter glow.
    expect(pixel(near, 'displacement')(220, 75)).toEqual(pixel(wide, 'displacement')(220, 75));
    expect(pixel(near, 'displacement')(220, 75)[1]).toBeLessThan(120);
    expect(pixel(wide, 'light')(220, 75)[3]).toBeGreaterThan(0);
    expect(pixel(near, 'light')(220, 75)[3]).toBe(0);
  });

  it('cuts the rim of any box from one small patch', () => {
    const card = { width: 300, height: 200, radius: 26, density: 1, bevel: 40, glow: 14 };
    const patch = rimPatch(card);
    expect([patch.width, patch.height, patch.sliceX]).toEqual([58, 58, 28]);
    const whole = createRimMap(card),
      part = createRimMap(patch);
    // Corners map one to one; a strip repeats its first line.
    const source = (at: number, size: number, small: number, slice: number) =>
      at < slice ? at : at >= size - slice ? at - size + small : slice;
    for (const plane of ['light', 'shade'] as const) {
      const alpha = (map: typeof whole, x: number, y: number) =>
        map[plane][(y * map.width + x) * 4 + 3];
      for (let y = 0; y < 200; y += 1)
        for (let x = 0; x < 300; x += 1)
          expect(
            alpha(part, source(x, 300, 58, patch.sliceX), source(y, 200, 58, patch.sliceY)),
          ).toBe(alpha(whole, x, y));
    }
    // A pill has no straight side left to stretch.
    const pill = rimPatch(capsule);
    expect([pill.height, pill.sliceY]).toEqual([44, 22]);
  });

  it('lays the light over the shade', () => {
    const plane = (alpha: number, value: number) =>
      new Uint8ClampedArray([value, value, value, alpha]);
    const over = (light: number, shade: number) =>
      Array.from(layRim({ width: 1, height: 1, light: plane(light, 255), shade: plane(shade, 0) }));
    expect(over(0, 0)).toEqual([0, 0, 0, 0]);
    expect(over(255, 255)).toEqual([255, 255, 255, 255]);
    expect(over(0, 102)).toEqual([0, 0, 0, 102]);
    expect(over(102, 0)).toEqual([255, 255, 255, 102]);
    expect(over(102, 255)).toEqual([102, 102, 102, 255]);
  });

  it('scales with density, bounds allocation and handles invalid geometry', () => {
    const dense = createLiquidMaps({ ...capsule, density: 2 });
    expect([dense.width, dense.height]).toEqual([240, 88]);
    for (const [width, height, radius, density] of [
      [8000, 900, 999, 2],
      [1, 1, 999, 1],
      [0, -1, 0, 0],
      [NaN, Infinity, NaN, NaN],
    ]) {
      const maps = createLiquidMaps({
        width: width!,
        height: height!,
        radius: radius!,
        density: density!,
        bevel: 16,
      });
      expect(Math.max(maps.width, maps.height)).toBeLessThanOrEqual(1024);
      expect(maps.displacement.length).toBe(maps.width * maps.height * 4);
      expect(maps.light.length).toBe(maps.displacement.length);
      expect(maps.shade.length).toBe(maps.displacement.length);
    }
  });
});
