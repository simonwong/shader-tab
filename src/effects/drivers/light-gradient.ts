/*
 * Light Gradient: an original WebGL shader written for Shader Tab, after the
 * picture series of ten gradients that Lutz posted from Gradient Archive
 * (https://x.com/lutzvis/status/2137584176488456376). The series is a set of
 * still images; no code, image or palette comes from there.
 *
 * Three pictures of light over a quiet ground: streaks through a prism, crossing
 * beams, and ridges lit along their crests. All of them are worked out from
 * noise and a list of six colours in one pass.
 */
import { LIGHT_PALETTES, THEME_BRIGHTNESS, type Theme } from '../presets';
import { flowClock, NOISE, oklab, RAMP } from './color-ramp';
import { FULLSCREEN_VERTEX_300, mountShader } from './webgl';
import type { DriverFactory } from './types';

type Colors = readonly [string, string, string, string, string];

/** The colours after the ground (in `LIGHT_PALETTES`), roughly from dim to bright. */
export const COLORS: Record<string, Record<Theme, Colors>> = {
  prism: {
    day: ['#c3c6f0', '#f4dcc8', '#c9efd9', '#c8f1f4', '#f8fdff'],
    night: ['#1a2360', '#64386e', '#196b6c', '#2f7fa0', '#86aed2'],
  },
  beam: {
    day: ['#a9c9f1', '#7fb0ec', '#a5e2ee', '#e6f6fb', '#ffffff'],
    night: ['#0c2f7c', '#1f62cc', '#1d8fae', '#7fd3ee', '#eaf4ff'],
  },
  ridge: {
    day: ['#b9d8d0', '#93bfba', '#c3cfe8', '#dfe6f6', '#fffbe6'],
    night: ['#0c4a45', '#04211f', '#26364a', '#5a70a4', '#cfe9b0'],
  },
};

/** How fast each picture moves at the default motion level, within the budget of `scripts/review-motion.mjs`. */
export const FLOW: Record<string, Record<Theme, number>> = {
  prism: { day: 0.4, night: 0.3 },
  beam: { day: 2, night: 1.2 },
  ridge: { day: 0.8, night: 0.5 },
};

/** The same at the lively motion level, which has no budget. */
const LIVELY_FLOW = 3;

/**
 * One picture per variant: `scene` returns the OKLab colour at `p`, the pixel in
 * page heights from the centre, y up. `wide` is half the page's width in the
 * same unit, `grain` still noise from -1 to 1.
 */
export const SCENES: Record<string, string> = {
  // Streaks of light that all lean one way over a wash of two quiet colours.
  // Every streak goes through peach and mint on its way to white, as if split.
  prism: `
vec3 scene(vec2 p, float wide, float grain) {
  vec2 along = normalize(vec2(1.0, .82));
  float u = dot(p, along);
  float v = dot(p, vec2(-along.y, along.x));
  v += .08 * noise(vec2(u * .8, v * 1.2 + uTime * .1));
  vec3 lab = mix(uStops[0], uStops[1], smoothstep(-.3, .3, noise(vec2(v * 1.5 + 5.0, u * .5 + uTime * .2))));
  float streak = noise(vec2(v * 1.9 + 2.3, u * .3 - uTime * .22));
  streak += .55 * noise(vec2(v * 5.2 + 8.1, u * .45 + uTime * .3));
  streak += .3 * noise(vec2(v * 14.0 + 1.7, u * .5 - uTime * .35));
  streak += grain * .03;
  lab = mix(lab, uStops[2], .75 * smoothstep(-.12, .06, streak));
  lab = mix(lab, uStops[3], .85 * smoothstep(.02, .16, streak));
  lab = mix(lab, uStops[4], smoothstep(.12, .26, streak));
  return mix(lab, uStops[5], smoothstep(.2, .55, streak));
}`,
  // Two beams that cross right of the middle and rock a little. Each has one
  // firm edge and one that fades, and opens up as it leaves the crossing.
  beam: `
float shaft(vec2 p, vec2 from, float angle, float narrow, float open, out float across) {
  vec2 d = p - from;
  vec2 way = vec2(cos(angle), sin(angle));
  float far = length(vec2(dot(d, way), .25)) - .2; // rounded, so the edges bend and do not break
  across = dot(d, vec2(-way.y, way.x)) / (narrow + open * far);
  float soft = .05 + .09 * far;
  return smoothstep(-1.0 - soft, -1.0 + soft, across) * (1.0 - smoothstep(0.0, 1.3, across));
}
vec3 scene(vec2 p, float wide, float grain) {
  vec2 from = vec2(.42 * wide, -.1 + .02 * sin(uTime * .5));
  float fall = .5 + .6 * p.y + .22 * p.x / wide + .4 * noise(p * .9 + uTime * .12);
  vec3 lab = mix(uStops[0], uStops[1], smoothstep(0.0, .6, fall));
  lab = mix(lab, uStops[2], smoothstep(.45, 1.15, fall));
  float across;
  float rise = shaft(p, from, .36 + .05 * sin(uTime * .6), .05, .19, across);
  lab = mix(lab, mix(uStops[4], uStops[3], smoothstep(-1.0, .5, across)), rise * .92);
  float drop = shaft(p, from, -.42 + .05 * sin(uTime * .45 + 1.0), .025, .11, across);
  lab = mix(lab, mix(uStops[5], uStops[4], smoothstep(-.7, .9, across)), drop * .94);
  lab.x += grain * .012;
  return lab;
}`,
  // Five ridges from back to front. Each hides the ones behind it, is darker
  // further down, and some catch light along the crest.
  ridge: `
vec3 scene(vec2 p, float wide, float grain) {
  vec3 lab = mix(uStops[1], uStops[0], smoothstep(.1, .55, p.y + .12 * noise(p * 1.4 + uTime * .1)));
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    float x = p.x * (.75 + .12 * n) + n * 7.3;
    float crest = .3 - .17 * n + .26 * noise(vec2(x + uTime * .1, n + uTime * .12))
      + .07 * noise(vec2(x * 2.3 - uTime * .12, n * 3.1));
    float depth = crest - p.y;
    float lit = .5 + .5 * sin(n * 2.4 + 1.2 * p.x + uTime * .25);
    vec3 top = i < 2 ? uStops[1] : (i == 2 ? uStops[3] : uStops[4]);
    vec3 foot = i < 3 ? uStops[2] : uStops[3];
    vec3 body = mix(top, foot, smoothstep(0.0, .3, depth + grain * .03));
    body = mix(body, uStops[5], (i < 2 ? .2 : .95) * lit * exp(-max(depth, 0.0) * 38.0));
    lab = mix(lab, body, smoothstep(-.003, .004 + .01 * lit, depth));
  }
  lab.x += grain * .014;
  return lab;
}`,
};

const fragment = (id: string) => `#version 300 es
precision highp float;

uniform vec2 uSize; // pixels
uniform float uTime;
uniform float uBrightness;

out vec4 color;

${NOISE}
${RAMP}
${SCENES[id]!}

void main() {
  vec2 p = (gl_FragCoord.xy - .5 * uSize) / uSize.y;
  float grain = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.0;
  vec3 rgb = toSrgb(scene(p, .5 * uSize.x / uSize.y, grain));
  // Half-step noise keeps the soft fades free of 8-bit banding.
  color = vec4(rgb * uBrightness + (hash(gl_FragCoord.xy + 17.3) - .5) / 255.0, 1.0);
}
`;

export const createDriver: DriverFactory = (host, { theme, variant }) => {
  const id = Object.hasOwn(COLORS, variant) ? variant : 'prism';
  return mountShader(host, {
    engine: 'shader-tab-webgl',
    context: 'webgl2',
    vertex: FULLSCREEN_VERTEX_300,
    fragment: fragment(id),
    setup(gl, uniform) {
      const size = uniform('uSize');
      const time = uniform('uTime');
      const stops = [LIGHT_PALETTES[id]![theme].back, ...COLORS[id]![theme]];
      gl.uniform3fv(uniform('uStops'), stops.flatMap(oklab));
      gl.uniform1f(uniform('uBrightness'), THEME_BRIGHTNESS[theme]);
      const flow = flowClock(FLOW[id]![theme], LIVELY_FLOW);
      return {
        setMotion: flow.setMotion,
        resize({ pixelWidth, pixelHeight }) {
          gl.uniform2f(size, pixelWidth, pixelHeight);
        },
        frame(seconds) {
          gl.uniform1f(time, flow.at(seconds));
        },
      };
    },
  });
};
