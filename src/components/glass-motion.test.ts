import { describe, expect, it } from 'vitest';
import {
  lightRadius,
  pullOf,
  rubberBand,
  SPRINGS,
  stepSpring,
  stretchOf,
  swellOf,
  type Spring,
  type SpringShape,
} from './glass-motion';

/** Runs a spring from 0 to 1 at 60 fps; returns its path and the seconds it took to settle. */
function run(shape: SpringShape, limit = 3) {
  const s: Spring = { x: 0, v: 0 };
  const path: number[] = [];
  let t = 0;
  while (stepSpring(s, 1, shape, 1 / 60)) {
    path.push(s.x);
    t += 1 / 60;
    if (t > limit) throw new Error('The spring never settled.');
  }
  return { path, seconds: t, end: s };
}

describe('springs', () => {
  it('settle exactly on the target and stop', () => {
    for (const shape of Object.values(SPRINGS)) {
      const { end } = run(shape);
      expect(end).toEqual({ x: 1, v: 0 });
    }
  });

  it('answer quickly: the light is up within 0.2 s and every spring is within 2% by 0.8 s', () => {
    const light = run(SPRINGS.lightRise);
    expect(light.path.findIndex(x => x >= 0.95) / 60).toBeLessThan(0.2);
    for (const shape of Object.values(SPRINGS)) {
      const { path } = run(shape);
      const near = path.length - path.toReversed().findIndex(x => Math.abs(x - 1) > 0.02);
      expect(near / 60).toBeLessThan(0.8);
    }
  });

  it('overshoot only where they bounce', () => {
    expect(Math.max(...run(SPRINGS.hoverX).path)).toBeGreaterThan(1.1);
    expect(Math.max(...run(SPRINGS.lightFade).path)).toBeLessThanOrEqual(1);
  });

  it('swell width and height out of phase, so the glass wobbles as it grows', () => {
    const x = run(SPRINGS.hoverX).path;
    const y = run(SPRINGS.hoverY).path;
    const apart = Math.max(...x.slice(0, y.length).map((value, i) => Math.abs(value - y[i]!)));
    expect(apart).toBeGreaterThan(0.1);
  });
});

describe('rubberBand', () => {
  it('follows a short pull almost one to one and never reaches its limit', () => {
    expect(rubberBand(0.5, 10)).toBeCloseTo(0.5 * 0.55, 1);
    expect(rubberBand(10_000, 10)).toBeLessThan(10);
    expect(rubberBand(10_000, 10)).toBeGreaterThan(9.9);
    expect(rubberBand(-40, 10)).toBe(-rubberBand(40, 10));
    expect(rubberBand(40, 0)).toBe(0);
  });
});

describe('swellOf', () => {
  it('grows small glass by its share and caps wide glass at 6 px a side', () => {
    expect(swellOf(42).hover).toBeCloseTo(0.04);
    expect(swellOf(42).press).toBeCloseTo(0.08);
    const wide = swellOf(400);
    expect(wide.hover * 400).toBeCloseTo(12);
    expect(wide.press * 400).toBeCloseTo(12);
  });
});

describe('lightRadius', () => {
  it('spans most of the glass within its bounds', () => {
    expect(lightRadius(20)).toBe(36);
    expect(lightRadius(100)).toBe(90);
    expect(lightRadius(600)).toBe(180);
  });
});

/** A pull of `x` px sideways on 40 px glass. */
const pulledBy = (x: number) => stretchOf({ x, v: 0 }, { x: 0, v: 0 }, 40, 40, true);

describe('pull', () => {
  it('lets small glass travel further for its size than large glass', () => {
    const small = pullOf(42);
    const large = pullOf(400);
    expect(small.small).toBe(true);
    expect(small.limit).toBeCloseTo(4 + 0.15 * 42);
    expect(large.small).toBe(false);
    expect(large.limit).toBe(10);
  });

  it('stretches along the pull, thins across it and stops at its cap', () => {
    const some = pulledBy(6);
    expect(some.sx).toBeGreaterThan(1);
    expect(some.sy).toBeLessThan(1);
    expect(pulledBy(10_000).sx).toBeCloseTo(1.2);
    expect(pulledBy(0)).toEqual({ sx: 1, sy: 1 });
  });
});
