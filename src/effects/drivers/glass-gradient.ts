/*
 * Glass Gradient: an original WebGL shader written for Shader Tab, after the
 * picture series "10 glass-inspired gradients" by Areesha Fatima
 * (https://x.com/areeshhaa/status/2137552043342701037). The series is a set of
 * still images; no code, image or palette comes from there.
 *
 * A gradient of six colours drifts behind a pane of patterned glass. The pane
 * never moves, so it is worked out once per size and kept in a texture: for
 * every pixel, how far the glass shifts the view and how much light it catches.
 * A frame reads that one texel, looks up the gradient at the shifted place and
 * adds the light.
 */
import { GLASS_PALETTES, THEME_BRIGHTNESS, type Theme } from '../presets';
import { flowClock, NOISE, oklab, RAMP } from './color-ramp';
import { FULLSCREEN_VERTEX_300, mountShader } from './webgl';
import type { DriverFactory } from './types';

type Colors = readonly [string, string, string, string, string];

/** The gradient after its ground (in `GLASS_PALETTES`), from the top left to the bottom right. */
export const COLORS: Record<string, Record<Theme, Colors>> = {
  rain: {
    day: ['#d3dcf2', '#a9bce8', '#c9c3e6', '#f2ccd2', '#f0a692'],
    night: ['#15164a', '#2f35a6', '#6d83e8', '#b0708f', '#b03a2c'],
  },
  crackle: {
    day: ['#dbe8ee', '#a9cbe6', '#7fa4dd', '#b9d9e6', '#f3e8d6'],
    night: ['#0a1640', '#1c3fae', '#3f7be0', '#6fb0d6', '#14296a'],
  },
  hammered: {
    day: ['#cfe5ec', '#9fcbe0', '#86b3d6', '#c6e0e2', '#f2e4cc'],
    night: ['#10305f', '#17599c', '#3a93cb', '#62a8c8', '#123a70'],
  },
  bullseye: {
    day: ['#fae2b8', '#f6c48c', '#ee9f78', '#f3c9a0', '#f7e6cd'],
    night: ['#4a1228', '#9c2a26', '#dd6a24', '#e2943f', '#5a1626'],
  },
};

/**
 * How fast the gradient drifts at the default motion level. Behind glass every
 * edge of the pane is an edge in the picture, so the motion budget of
 * `scripts/review-motion.mjs` allows less than an open gradient gets.
 */
export const FLOW: Record<string, Record<Theme, number>> = {
  rain: { day: 0.5, night: 0.3 },
  crackle: { day: 0.32, night: 0.2 },
  hammered: { day: 0.32, night: 0.3 },
  bullseye: { day: 0.5, night: 0.3 },
};

/** The same at the lively motion level, which has no budget. */
const LIVELY_FLOW = 1.6;

/** Farthest shift the glass texture can hold, in page heights. */
const REACH = 0.6;

const PANE_COMMON = `precision highp float;
uniform vec2 uSize; // pixels

${NOISE}

vec2 hash2(vec2 cell) {
  return vec2(hash(cell), hash(cell + 41.3));
}

// Cells around scattered points: the cell's own point relative to p, its id,
// and the distance to the nearest border.
void cells(vec2 p, out vec2 centre, out vec2 id, out float border) {
  vec2 base = floor(p);
  vec2 f = p - base;
  float nearest = 8.0;
  centre = vec2(0.0);
  vec2 home = vec2(0.0);
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 cell = vec2(float(x), float(y));
      vec2 at = cell + .12 + .76 * hash2(base + cell) - f;
      float d = dot(at, at);
      if (d < nearest) {
        nearest = d;
        centre = at;
        home = cell;
      }
    }
  border = 8.0;
  for (int y = -2; y <= 2; y++)
    for (int x = -2; x <= 2; x++) {
      vec2 cell = home + vec2(float(x), float(y));
      vec2 at = cell + .12 + .76 * hash2(base + cell) - f;
      vec2 apart = at - centre;
      if (dot(apart, apart) > 1e-5)
        border = min(border, dot(.5 * (centre + at), normalize(apart)));
    }
  id = base + home;
}

const vec2 LIGHT = vec2(-.55, .835); // where the light comes from
`;

/**
 * One pane per variant: `pane` returns the shift of the view in page heights
 * (xy) and the light it catches (z, 0 for none, negative for shade). `p` is the
 * pixel in page heights from the centre, y up; `pixel` is the size of one.
 */
export const PANES: Record<string, string> = {
  // Water running down the pane: long smears, and a few thin runs that catch the light.
  rain: `
vec3 runs(vec2 p, float columns, float along, float seed) {
  float column = floor(p.x * columns);
  float at = p.y * along + hash(vec2(column, seed)) * 17.0;
  vec2 pick = hash2(vec2(column + seed * 13.0, floor(at)));
  float x = (fract(p.x * columns) - .5) * 2.0;
  float y = (fract(at) - .5) * 2.0;
  // Narrow at the top, widest near the foot.
  float wide = mix(.25, .8, pick.y) * (1.0 - smoothstep(-.7, 1.0, y)) * smoothstep(-1.0, -.8, y);
  if (pick.x > .42 || wide < .02) return vec3(0.0);
  float inside = 1.0 - smoothstep(wide * .35, wide, abs(x));
  return vec3(-x * .03, -.13, .12 - x * .5) * inside;
}
vec3 pane(vec2 p, float pixel) {
  float smear = noise(vec2(p.x * 30.0, p.y * 1.5)) * .36 + noise(vec2(p.x * 95.0, p.y * 3.0 + 9.0)) * .2;
  float sheen = noise(vec2(p.x * 95.0 + .35, p.y * 3.0 + 9.0)) - noise(vec2(p.x * 95.0 - .35, p.y * 3.0 + 9.0));
  vec3 glass = vec3(0.0, smear, sheen * .22);
  glass += runs(p, 58.0, 3.1, 1.0);
  glass += runs(p + 3.7, 97.0, 5.3, 2.0) * .7;
  return glass;
}`,
  // Broken panes: every shard shows another part of the gradient, with a finer
  // set of facets inside and a thin bright line along the cracks.
  crackle: `
vec3 pane(vec2 p, float pixel) {
  vec2 bent = p + .018 * vec2(noise(p * 9.0), noise(p * 9.0 + 5.0));
  vec2 centre, id, inner, innerId;
  float border, innerBorder;
  cells(bent * 5.2 + 2.0, centre, id, border);
  cells(bent * 11.0 + 7.0, inner, innerId, innerBorder);
  border /= 5.2;
  innerBorder /= 11.0;
  vec2 tilt = (hash2(id) - .5) * .5 - centre / 5.2 * .5;
  vec2 facet = (hash2(innerId + 9.0) - .5) * .2 * smoothstep(0.0, 2.0 * pixel, innerBorder);
  vec2 shift = (tilt + facet) * smoothstep(0.0, 3.0 * pixel, border);
  float light = dot(facet, LIGHT) * 1.1;
  light += .5 * (1.0 - smoothstep(.6 * pixel, 2.4 * pixel, border));
  light -= .3 * (1.0 - smoothstep(0.0, .012, border));
  return vec3(shift, light);
}`,
  // Beaten glass: shallow dents that act as small lenses, so each one holds a
  // small picture of the gradient around it.
  hammered: `
vec3 pane(vec2 p, float pixel) {
  vec2 bent = p + .02 * vec2(noise(p * 9.0), noise(p * 9.0 + 5.0));
  vec2 centre, id;
  float border;
  cells(bent * 8.0, centre, id, border);
  float slope = 1.0 - smoothstep(0.0, .5, border);
  vec2 shift = centre * (.2 + .22 * slope) + (hash2(id) - .5) * .1;
  shift *= smoothstep(0.0, 3.0 * pixel * 8.0, border);
  float light = -dot(centre, LIGHT) * slope * .55;
  light -= .16 * (1.0 - smoothstep(0.0, .05, border));
  return vec3(shift, light);
}`,
  // Pressed rings around a point beside the middle, each a round rib.
  bullseye: `
vec3 pane(vec2 p, float pixel) {
  vec2 away = p - vec2(.3, .07);
  float radius = length(away);
  vec2 outward = away / max(radius, .001);
  // Half a ring in the middle, so the centre is a round button.
  float x = (fract(radius * 21.0 + .5) - .5) * 2.0;
  float inside = 1.0 - smoothstep(max(0.0, 1.0 - 4.0 * pixel * 21.0), 1.0, abs(x));
  vec2 shift = -outward * x * .12 * inside;
  float light = dot(outward, LIGHT) * x * .34 * inside;
  light -= .2 * smoothstep(.6, 1.0, abs(x));
  return vec3(shift, light);
}`,
};

const paneFragment = (id: string) => `${PANE_COMMON}${PANES[id]!}
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * uSize) / uSize.y;
  vec3 glass = pane(p, 1.0 / uSize.y);
  vec4 value = vec4(glass.xy / ${REACH.toFixed(2)}, glass.z, 0.0) * .5 + .5;
  // The texture has 8 bits; half-step noise keeps slow slopes free of steps.
  value += (vec4(hash(gl_FragCoord.xy), hash(gl_FragCoord.xy + 19.1), hash(gl_FragCoord.xy + 47.7), .5) - .5) / 255.0;
  gl_FragColor = clamp(value, 0.0, 1.0);
}
`;

const FRAGMENT = `#version 300 es
precision highp float;

uniform sampler2D uPane;
uniform vec2 uSize; // pixels
uniform float uTime;
uniform float uBrightness;

out vec4 color;

${NOISE}
${RAMP}

void main() {
  vec4 glass = texelFetch(uPane, ivec2(gl_FragCoord.xy), 0) * 2.0 - 1.0;
  vec2 p = (gl_FragCoord.xy - .5 * uSize) / uSize.y;
  p += glass.xy * ${REACH.toFixed(2)};
  // The gradient falls from the top left; a wide page sees the same span as a tall one.
  float span = 1.0 / (1.0 + .45 * uSize.x / uSize.y);
  float place = .5 + (p.x * .45 - p.y) * 1.25 * span;
  place += .5 * noise(p * 1.1 + vec2(uTime * .5, 3.0 - uTime * .3));
  place += .22 * noise(p * 2.3 + vec2(9.0 - uTime * .4, uTime * .6));
  vec3 lab = ramp(place);
  // Dark colours catch less light, so the ground stays dark.
  lab.x += glass.z * mix(.12, .42, lab.x);
  vec3 rgb = toSrgb(lab);
  // Half-step noise keeps the soft fades free of 8-bit banding.
  color = vec4(rgb * uBrightness + (hash(gl_FragCoord.xy + 17.3) - .5) / 255.0, 1.0);
}
`;

export const createDriver: DriverFactory = (host, { theme, variant }) => {
  const id = Object.hasOwn(COLORS, variant) ? variant : 'rain';
  return mountShader(host, {
    engine: 'shader-tab-webgl',
    context: 'webgl2',
    vertex: FULLSCREEN_VERTEX_300,
    fragment: FRAGMENT,
    setup(gl, uniform, resources) {
      const size = uniform('uSize');
      const time = uniform('uTime');
      const stops = [GLASS_PALETTES[id]![theme].back, ...COLORS[id]![theme]];
      gl.uniform3fv(uniform('uStops'), stops.flatMap(oklab));
      gl.uniform1f(uniform('uBrightness'), THEME_BRIGHTNESS[theme]);
      const texture = resources.texture();
      const pane = resources.pass(paneFragment(id));
      const paneSize = pane.uniform('uSize');
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const flow = flowClock(FLOW[id]![theme], LIVELY_FLOW);
      let paneWidth = 0;
      let paneHeight = 0;
      return {
        setMotion: flow.setMotion,
        resize({ pixelWidth: width, pixelHeight: height }) {
          // A tab that comes back is resized to the size it had; the pane is still good.
          if (width === paneWidth && height === paneHeight) return;
          paneWidth = width;
          paneHeight = height;
          gl.uniform2f(size, width, height);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            width,
            height,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
          );
          pane.draw(texture, width, height, () => gl.uniform2f(paneSize, width, height));
        },
        frame(seconds) {
          gl.uniform1f(time, flow.at(seconds));
        },
      };
    },
  });
};
