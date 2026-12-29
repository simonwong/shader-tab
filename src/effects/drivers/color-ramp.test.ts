import { expect, it } from 'vitest';
import { flowClock, oklab } from './color-ramp';

it('converts sRGB to OKLab', () => {
  const close = (hex: string, expected: number[]) =>
    oklab(hex).forEach((value, index) => expect(value).toBeCloseTo(expected[index]!, 3));
  close('#ffffff', [1, 0, 0]);
  close('#000000', [0, 0, 0]);
  close('#ff0000', [0.628, 0.2249, 0.1258]);
});

it('keeps the place in the flow when the motion level changes', () => {
  const flow = flowClock(0.5, 2);
  expect(flow.at(10)).toBe(5);
  flow.setMotion('lively');
  expect(flow.at(10)).toBe(5);
  expect(flow.at(11)).toBe(7);
  flow.setMotion('still');
  expect(flow.at(12)).toBe(7.5);
});
