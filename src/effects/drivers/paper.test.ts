import { expect, it } from 'vitest';
import { PAPER_PALETTES } from '../presets';
import { DOT_ORBIT, DOT_REACH, PAPER_SHADERS } from './paper';

it('gives every Paper family with its own palettes a shader', () => {
  const missing = Object.keys(PAPER_PALETTES).filter(effect => !(effect in PAPER_SHADERS));
  expect(missing).toEqual([]);
});

it('dithers the mesh gradient, whose shader has no dither of its own', () => {
  const code = PAPER_SHADERS['mesh-gradient']!.fragmentShader;
  expect(code).toMatch(/color \+= 1\. \/ 256\. \*[^;]+;\s+fragColor = vec4\(color, opacity\);/);
});

it('looks for the nearest dot only in the pixel’s own cell', () => {
  const code = PAPER_SHADERS['dot-orbit']!.fragmentShader;
  expect(code).toContain('int y = 0; y <= 0; y++');
  expect(code).toContain('int x = 0; x <= 0; x++');
  expect(code).toMatch(/float dots = step\(dist, [\d.]+\) - step\(dist, [\d.]+\) \* smoothstep/);
  // In cells, as the shader computes them: how far a dot's centre strays from the middle, and its radius.
  const stray = 0.25 * DOT_ORBIT.spreading * Math.SQRT2;
  const radius = 0.25 * DOT_ORBIT.size;
  // Every dot lies inside its reach, and no reach touches the edge of the cell.
  expect(radius).toBeLessThan(DOT_REACH);
  expect(stray + DOT_REACH).toBeLessThan(0.5);
});
