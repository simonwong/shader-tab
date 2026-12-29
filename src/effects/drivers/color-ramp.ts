/*
 * What the original gradient shaders (Gradient Ribbon, Glass Gradient and Light
 * Gradient) share: noise, a list of six colours blended in OKLab, and a clock
 * whose speed follows the motion level.
 */
import type { Motion } from '../motion';
import { hexColor } from './webgl';

/** `hash` (0 to 1) and gradient `noise` (about -0.5 to 0.5); valid in GLSL ES 1.00 and 3.00. */
export const NOISE = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec2 grad(vec2 cell) {
  float angle = hash(cell) * 6.2831853;
  return vec2(cos(angle), sin(angle));
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(grad(i), f);
  float b = dot(grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(grad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(grad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

/** `ramp` reads the colour list `uStops` at a place from 0 to 1; `toSrgb` makes the result a screen colour. */
export const RAMP = `
uniform vec3 uStops[6]; // OKLab

vec3 ramp(float place) {
  float at = clamp(place, 0.0, 1.0) * 5.0;
  int index = min(int(at), 4);
  return mix(uStops[index], uStops[index + 1], smoothstep(0.0, 1.0, at - float(index)));
}

vec3 toSrgb(vec3 lab) {
  float l = lab.x + .3963377774 * lab.y + .2158037573 * lab.z;
  float m = lab.x - .1055613458 * lab.y - .0638541728 * lab.z;
  float s = lab.x - .0894841775 * lab.y - 1.2914855480 * lab.z;
  l *= l * l; m *= m * m; s *= s * s;
  vec3 rgb = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(rgb * 12.92, 1.055 * pow(rgb, vec3(1.0 / 2.4)) - .055, step(.0031308, rgb));
}
`;

/** `#rrggbb` as OKLab (https://bottosson.github.io/posts/oklab/). */
export function oklab(hex: string): [number, number, number] {
  const [r, g, b] = hexColor(hex).map(channel =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Adds up time at the speed of the motion level, so a change of level changes the speed and not the picture. */
export function flowClock(soft: number, lively: number) {
  let speed = soft;
  let last = 0;
  let flow = 0;
  return {
    setMotion(motion: Motion) {
      speed = motion === 'lively' ? lively : soft;
    },
    at(seconds: number): number {
      flow += (seconds - last) * speed;
      last = seconds;
      return flow;
    },
  };
}
