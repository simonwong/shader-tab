/*
 * Gradient Ribbon: an original single-pass WebGL shader written for Shader Tab,
 * after the recipe published at https://www.sujin.tech/prompts/gradients: a
 * gradient is a colour list, a shape and a surface. No code comes from there.
 *
 * The shape is one wide band that curves across the page. It gives every pixel
 * one number, its place in the colour list (0 at the top edge, 1 at the bottom
 * edge); the variant's surface bends that number, and only then does it become
 * a colour. The list starts and ends on the ground and is blended in OKLab, so
 * the band has no edges and no grey middle.
 */
import { RIBBON_PALETTES, THEME_BRIGHTNESS, type Theme } from '../presets';
import { flowClock, NOISE, oklab, RAMP } from './color-ramp';
import { FULLSCREEN_VERTEX_300, mountShader } from './webgl';
import type { DriverFactory } from './types';

type Colors = readonly [string, string, string, string];

/** The band's colours from its top edge to its bottom edge; the ground around it is in `RIBBON_PALETTES`. */
export const COLORS: Record<string, Record<Theme, Colors>> = {
  grain: {
    day: ['#cfe5dc', '#7fc4bd', '#5b9fcb', '#bcd0ea'],
    night: ['#0a3b6e', '#0e86d4', '#2bd4c4', '#d8fff0'],
  },
  thread: {
    day: ['#8fa8ea', '#4a62c8', '#c0709a', '#ef9468'],
    night: ['#1f4bff', '#fff0dc', '#ff8f2b', '#e8382c'],
  },
  smoke: {
    day: ['#dcb9d2', '#f7d3a8', '#f0a07c', '#d9a3b0'],
    night: ['#7a2350', '#ffd9b0', '#ff8a45', '#8e2430'],
  },
  metal: {
    day: ['#b9c6e6', '#7b94d2', '#a9bbec', '#ffffff'],
    night: ['#0b1f86', '#1f4bff', '#8db0ff', '#edf2ff'],
  },
};

/** Gap between two threads in CSS pixels, where the band has its mean height. */
const THREAD_CSS = 11;
/** Mean height of the band, as a share of the page's height; twice the mean of `tall` in `band`. */
const BAND = 0.5;

/**
 * How fast the band and its noise move. The motion budget of
 * `scripts/review-motion.mjs` counts pixels that change visibly in a second, so
 * a sharp surface and the stronger contrast of the night palettes have to move
 * slower. The pointer moves nothing for the same reason.
 */
export const FLOW: Record<string, Record<Theme, number>> = {
  grain: { day: 0.5, night: 0.32 },
  thread: { day: 0.006, night: 0.006 },
  smoke: { day: 0.5, night: 0.25 },
  metal: { day: 0.18, night: 0.09 },
};

/**
 * The same at the lively motion level, which has no budget: here the band
 * itself is seen moving. The clock already runs 1.8 times faster at that level.
 */
export const LIVELY_FLOW: Record<string, number> = {
  grain: 2,
  thread: 0.8,
  smoke: 1.5,
  metal: 1.2,
};

/**
 * Strength of the light that runs along the band. It is wide and faint, so it
 * can travel fast enough to be seen moving where the band itself cannot.
 */
export const GLOW: Record<string, Record<Theme, number>> = {
  grain: { day: 0.09, night: 0.07 },
  thread: { day: 0.135, night: 0.11 },
  smoke: { day: 0.1, night: 0.1 },
  metal: { day: 0.1, night: 0.08 },
};

/** Shared by every surface. The colour list is the ground, four colours and the ground again. */
const COMMON = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uClock; // unscaled time, for the light, which moves no edge
uniform float uGlow;
uniform float uThreads;
uniform float uBrightness;

out vec4 color;

${NOISE}
${RAMP}

// The band at x: its middle and half its height, in page heights.
// One big wave, a smaller and faster one, and a slight tilt.
vec2 band(float x) {
  float middle = .5 + .05 * x
    + .17 * sin(x * 2.9 + uTime * .5 + 2.6)
    + .04 * sin(x * 6.1 - uTime * .7 + 1.0);
  float tall = .25 + .09 * sin(x * 2.2 - uTime * .4 - .5);
  return vec2(middle, tall);
}
`;

/**
 * `surface` turns a place in the colour list into an OKLab colour. `p` is the
 * pixel in page heights (x from the centre, y up), `ribbon` is `band(p.x)`.
 */
export const SURFACES: Record<string, string> = {
  // Fine noise moves the place each pixel picks its colour from. It is fixed to
  // the screen, so the colours drift through still grain.
  grain: `
vec3 surface(vec2 p, vec2 ribbon, float place) {
  float scatter = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.0;
  return ramp(place + scatter * .2);
}`,
  // Lines that follow the band and draw together where it narrows, each in the
  // one colour of its place, thinner towards the edges.
  thread: `
vec3 surface(vec2 p, vec2 ribbon, float place) {
  place += .045 * noise(vec2(p.x * 5.0 + 3.0, place * 4.0 + uTime * .3));
  float at = place * uThreads;
  float own = (floor(at) + .5) / uThreads;
  if (own < 0.0 || own > 1.0) return uStops[0];
  float body = sin(own * 3.14159265);
  float wide = mix(.03, .37, body);
  float pixel = fwidth(at);
  float cover = clamp((wide - abs(fract(at) - .5)) / pixel + .5, 0.0, 1.0);
  // Colour travels through the threads; the threads barely move.
  vec3 lab = ramp(own + .06 * sin(uClock * .5 + p.x) * body);
  return mix(uStops[0], lab, cover);
}`,
  // Four layers of noise push the band up and down; the light comes from above,
  // so the underside of every lump is darker.
  smoke: `
float cloud(vec2 p) {
  const mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
  float sum = 0.0;
  float weight = 1.0;
  for (int layer = 0; layer < 4; layer++) {
    sum += weight * noise(p);
    p = turn * p + 7.31;
    weight *= .46;
  }
  return sum;
}
vec3 surface(vec2 p, vec2 ribbon, float place) {
  vec2 at = p * vec2(2.3, 2.7) - vec2(uTime * .12, uTime * .3);
  float lump = cloud(at);
  float light = cloud(at + vec2(.05, .16)) - lump;
  vec3 lab = ramp(place + lump * .42);
  float inside = clamp(distance(lab, uStops[0]) * 5.0, 0.0, 1.0);
  lab.x -= light * .13 * inside;
  return lab;
}`,
  // Noise bent by noise shifts repeats of the colour list until they close into
  // loops and pools: a third ground, wide colours, a thin bright line.
  metal: `
vec3 surface(vec2 p, vec2 ribbon, float place) {
  vec2 at = p * 2.2 + vec2(uTime * .1, 3.0);
  float bend = noise(at * .9 + vec2(4.7, uTime * .16));
  float fold = noise(at + vec2(bend * 1.6, -bend * 1.2));
  float phase = fract(place * 1.6 + fold * 2.6);
  float colour = phase < .3 ? 0.0 : (phase - .3) / .7;
  // The palest colour is the fourth of the list; hurry past it.
  colour = colour < .78 ? colour / .78 * .68 : .68 + (colour - .78) / .22 * .32;
  float away = abs(p.y - ribbon.x) / ribbon.y;
  return mix(uStops[0], ramp(colour), 1.0 - smoothstep(.7, 1.45, away));
}`,
};

const MAIN = `
void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 p = vec2(frag.x - .5 * uResolution.x, frag.y) / uResolution.y;
  // A tall page would only see a straight piece of the wave: show more of it.
  p.x *= max(1.0, 1.1 * uResolution.y / uResolution.x);
  vec2 ribbon = band(p.x);
  float place = .5 - (p.y - ribbon.x) / (2.0 * ribbon.y);
  vec3 lab = surface(p, ribbon, place);
  // Light runs along the band and leaves the ground alone.
  float light = noise(vec2(p.x * 1.5 - uClock * 1.1, place * 1.3 - uClock * .25));
  lab.x += light * uGlow * clamp(distance(lab, uStops[0]) * 5.0, 0.0, 1.0);
  vec3 rgb = toSrgb(lab);
  // Half-step noise keeps the soft fades free of 8-bit banding.
  color = vec4(rgb * uBrightness + (hash(frag + 17.3) - .5) / 255.0, 1.0);
}
`;

export const createDriver: DriverFactory = (host, { theme, variant }) => {
  const id = Object.hasOwn(COLORS, variant) ? variant : 'grain';
  return mountShader(host, {
    engine: 'shader-tab-webgl',
    context: 'webgl2',
    vertex: FULLSCREEN_VERTEX_300,
    fragment: COMMON + SURFACES[id]! + MAIN,
    setup(gl, uniform) {
      const resolution = uniform('uResolution');
      const threads = uniform('uThreads');
      const time = uniform('uTime');
      const clock = uniform('uClock');
      const ground = RIBBON_PALETTES[id]![theme].back;
      gl.uniform3fv(uniform('uStops'), [ground, ...COLORS[id]![theme], ground].flatMap(oklab));
      gl.uniform1f(uniform('uBrightness'), THEME_BRIGHTNESS[theme]);
      gl.uniform1f(uniform('uGlow'), GLOW[id]![theme]);
      const flow = flowClock(FLOW[id]![theme], LIVELY_FLOW[id]!);
      return {
        setMotion: flow.setMotion,
        resize({ pixelWidth, pixelHeight, height }) {
          gl.uniform2f(resolution, pixelWidth, pixelHeight);
          gl.uniform1f(threads, Math.max(12, Math.round((BAND * height) / THREAD_CSS)));
        },
        frame(seconds) {
          gl.uniform1f(time, flow.at(seconds));
          gl.uniform1f(clock, seconds);
        },
      };
    },
  });
};
