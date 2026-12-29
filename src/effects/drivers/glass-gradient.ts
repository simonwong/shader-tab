/*
 * Glass Gradient: an original WebGL shader written for Shader Tab, after the
 * picture series "10 glass-inspired gradients" by Areesha Fatima
 * (https://x.com/areeshhaa/status/2137552043342701037). The series is a set of
 * still images; no code, image or palette comes from there.
 *
 * Six colours drift behind a pane of patterned glass. The pane never moves, so
 * it is worked out once per size and kept in a texture: for every pixel, how far
 * the glass shifts the view and how much light it catches. A frame reads that one
 * texel, looks up the picture behind at the shifted place and adds the light.
 */
import { GLASS_PALETTES, type Theme } from '../presets';
import { flowClock, NOISE, oklab, RAMP } from './color-ramp';
import { FULLSCREEN_VERTEX_300, mountShader } from './webgl';
import type { DriverFactory } from './types';

type Colors = readonly [string, string, string, string, string];

/**
 * The colours after the ground (in `GLASS_PALETTES`). The pictures are what they
 * are by contrast, from near black to near white, so both themes show the same
 * one and only `BRIGHTNESS` differs.
 */
export const COLORS: Record<string, Colors> = {
  rain: ['#12103c', '#2c2fae', '#6d86f6', '#f5b2c4', '#f0482f'],
  crackle: ['#0a1a55', '#1f49f5', '#7fd6f9', '#f7f0e2', '#1f44e8'],
  hammered: ['#1c4fae', '#2f8fec', '#6fc4fa', '#d5ebfb', '#1f55b4'],
  wave: ['#3b1470', '#a52d9c', '#fb4a6c', '#fd9440', '#fce5ae'],
  frosted: ['#1d3a86', '#2f7ae8', '#a3d6fb', '#fcefe2', '#fb9a78'],
};

/**
 * How fast the gradient drifts at the default motion level. Behind glass every
 * edge of the pane is an edge in the picture, so the motion budget of
 * `scripts/review-motion.mjs` allows less than an open gradient gets.
 */
export const FLOW: Record<string, number> = {
  rain: 0.2,
  crackle: 0.17,
  hammered: 0.3,
  wave: 0.32,
  frosted: 0.25,
};

/** Nearly the full colours: at `THEME_BRIGHTNESS` the white facets would turn grey. */
const BRIGHTNESS: Record<Theme, number> = { day: 1, night: 0.88 };

/** The same at the lively motion level, which has no budget. */
const LIVELY_FLOW = 1.6;

/** Farthest shift the glass texture can hold, in page heights. */
const REACH = 0.6;

const PANE_COMMON = `precision highp float;
uniform vec2 uSize; // pixels
uniform float uUnit; // pixels in a CSS pixel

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

const vec2 LIGHT = vec2(-.4, .917); // where the light comes from
`;

/**
 * One pane per variant. `pane` returns the shift of the view (xy, in CSS
 * pixels), shade (z, negative is darker) and shine (w, 0 to 1). `q` is the pixel
 * in CSS pixels from the centre, y up, so the pattern keeps its size in every
 * window; `page` is the page's height in the same unit.
 */
export const PANES: Record<string, string> = {
  // Water running down the pane: fine streaks that pull the view up and down,
  // and slim drops, each a lens with a faint bright rim.
  rain: `
vec3 drops(vec2 q, float wide, float tall, float seed, float share) {
  q.x += 3.0 * noise(vec2(q.x / 40.0, q.y / 46.0 + seed));
  float column = floor(q.x / wide);
  float at = q.y / (tall * (.6 + .8 * hash(vec2(column, seed + 5.0)))) + hash(vec2(column, seed)) * 17.0;
  vec2 pick = hash2(vec2(column + seed * 13.0, floor(at)));
  if (pick.x > share) return vec3(0.0);
  float x = (fract(q.x / wide) - .5) * 2.0;
  float y = (fract(at) - .5) * 2.0;
  float body = sqrt(max(0.0, 1.0 - y * y)) * (.4 + .5 * pick.y) + .001;
  float across = abs(x) / body;
  float inside = 1.0 - smoothstep(.6, 1.0, across);
  float rim = smoothstep(.45, .8, across) * (1.0 - smoothstep(.85, 1.15, across)) * step(.08, body);
  return vec3(-x * 8.0 * inside, (pick.y - .45) * 2.0 * inside, rim * step(x * y, .1));
}
vec4 pane(vec2 q, float page) {
  float smear = noise(vec2(q.x / 24.0, q.y / 420.0)) * .16;
  smear += noise(vec2(q.x / 8.0, q.y / 130.0 + 9.0)) * .15;
  smear += noise(vec2(q.x / 3.5, q.y / 60.0 + 3.0)) * .05;
  vec3 slim = drops(q, 8.0, 58.0, 1.0, .5);
  vec3 wide = drops(q + 31.0, 12.0, 76.0, 2.0, .34);
  vec2 shift = vec2(slim.x + wide.x, (smear + slim.y * .12 + wide.y * .17) * page);
  return vec4(shift, 0.0, .17 * slim.z + .24 * wide.z);
}`,
  // Broken panes: every facet shows one spot of the view, so it is nearly flat,
  // and a few catch a far one. The shards they belong to are edged with a crack.
  crackle: `
vec4 pane(vec2 q, float page) {
  vec2 bent = q + 9.0 * vec2(noise(q / 60.0), noise(q / 60.0 + 5.0));
  vec2 centre, id, inner, innerId;
  float border, innerBorder;
  cells(bent / 98.0 + 2.0, centre, id, border);
  cells(bent / 47.0 + 7.0, inner, innerId, innerBorder);
  border *= 98.0;
  innerBorder *= 47.0;
  vec2 pick = hash2(innerId + 9.0);
  vec2 shift = inner * 47.0 * .6;
  shift += ((pick - .5) * vec2(.2, .15) + (hash2(id) - .5) * vec2(.2, .15)) * page;
  shift.y += step(.86, hash(innerId + 21.0)) * .55 * (pick.x - .35) * page;
  float shade = -.2 * (1.0 - smoothstep(.6, 3.0, border)) + (pick.y - .55) * .2;
  float shine = .24 * (1.0 - smoothstep(.3, 1.1, border)) + .05 * (1.0 - smoothstep(.2, .8, innerBorder));
  return vec4(shift, shade, shine);
}`,
  // Beaten glass: small domes, each mostly the colour behind its middle, lit
  // from above, with a soft groove around it and a dot of light near the top.
  hammered: `
vec4 pane(vec2 q, float page) {
  vec2 bent = q + 6.0 * vec2(noise(q / 24.0), noise(q / 24.0 + 5.0));
  vec2 centre, id;
  float border;
  cells(bent / 35.0, centre, id, border);
  vec2 shift = centre * 35.0 * .4 + (hash2(id) - .5) * vec2(.05, .11) * page;
  float edge = 1.0 - smoothstep(0.0, .22, border);
  shift += centre * 35.0 * 1.8 * edge;
  float shade = -dot(centre, LIGHT) * .3 - .2 * edge * edge;
  vec2 glint = centre + LIGHT * .16;
  return vec4(shift, shade, .4 * exp(-dot(glint, glint) * 130.0) + .1 * exp(-dot(glint, glint) * 16.0));
}`,
  // Upright round ribs that sway together. Each squeezes a wide part of the
  // view into its width, so colours repeat from rib to rib.
  wave: `
vec4 pane(vec2 q, float page) {
  float bend = 27.0 * sin(q.y / 58.0 + .5 * sin(q.y / 210.0)) + 12.0 * sin(q.y / 143.0 + 1.3);
  float x = (fract((q.x + bend) / 17.5) - .5) * 2.0;
  float round_ = x * (.5 + .5 * x * x);
  float shade = -.42 * smoothstep(.55, 1.0, x) - .3 * smoothstep(.75, 1.0, -x);
  float shine = .16 * exp(-pow((x + .55) / .16, 2.0));
  return vec4(-round_ * .11 * page, round_ * .06 * page, shade, shine);
}`,
  // Ground glass: no pattern, every pixel looks a little to the side.
  frosted: `
vec4 pane(vec2 q, float page) {
  vec2 grit = floor(q * 2.0);
  vec2 aside = hash2(grit) + hash2(grit + 7.7) - 1.0;
  return vec4(aside * .045 * page, (hash(grit + 3.1) - .5) * .06, 0.0);
}`,
};

/**
 * The picture behind each pane: `view` returns the OKLab colour at `u`, which
 * runs from 0 to 1 across the page and down it, so a wide window and a tall one
 * show all of it.
 */
export const VIEWS: Record<string, string> = {
  // Night over city lights: dark, indigo, a glow of pink at the left, red below.
  rain: `
vec3 view(vec2 u) {
  float low = u.y + .08 * (u.x - .5);
  float place = .4 * smoothstep(.2, .54, u.y) + .2 * smoothstep(.5, .74, u.y) + .4 * smoothstep(.74, 1.04, low);
  vec3 lab = ramp(place);
  float glow = (1.0 - smoothstep(0.0, .34, u.x)) * smoothstep(.36, .6, u.y) * (1.0 - smoothstep(.75, 1.0, u.y));
  return mix(lab, uStops[4], .55 * glow);
}`,
  // Black, blue and a burst of light two thirds down, then blue again.
  crackle: `
vec3 view(vec2 u) {
  float light = u.y + .1 * (u.x - .6);
  vec3 lab = ramp(.4 * smoothstep(.16, .38, light) + .2 * smoothstep(.4, .62, light));
  lab = mix(lab, uStops[4], 1.0 - smoothstep(.08, .17, length((u - vec2(.64, .64)) * vec2(.4, 1.0))));
  return mix(lab, uStops[5], smoothstep(.7, .78, light));
}`,
  // A morning sky from deep blue down to white, a dark hill and warm light below.
  hammered: `
vec3 view(vec2 u) {
  vec3 lab = ramp(.8 * clamp((u.y - .16 * (u.x - .5) + .02) / .72, 0.0, 1.0));
  lab = mix(lab, vec3(.94, -.01, .05), .6 * smoothstep(.7, 1.05, u.x) * smoothstep(.5, .7, u.y));
  float hill = length((u - vec2(.3, 1.06)) * vec2(1.0, 1.5));
  lab = mix(lab, vec3(.8, .05, .04), .45 * (1.0 - smoothstep(.42, .52, hill)));
  return mix(lab, uStops[5], 1.0 - smoothstep(.3, .42, hill));
}`,
  // Dusk: violet, magenta, red, orange, cream, a pale lilac past both sides.
  wave: `
vec3 view(vec2 u) {
  float place = (u.y - .06) * 1.2 - .3 * (u.x - .5) * (1.0 - u.y);
  place -= .12 * smoothstep(.55, 1.0, u.x);
  vec3 lab = ramp(place);
  float side = smoothstep(.5, .62, abs(u.x - .5));
  return mix(lab, vec3(.68, .04, -.05), .75 * side);
}`,
  // Dawn: the light comes in from the right, a warm sun at the bottom.
  frosted: `
vec3 view(vec2 u) {
  float place = .8 * smoothstep(-.12, .84, u.y + .42 * (u.x - .55));
  place -= .18 * exp(-pow((u.y - .8) / .1, 2.0)) * smoothstep(0.0, .5, u.x);
  float sun = length((u - vec2(.72, 1.12)) * vec2(.62, 1.0));
  return mix(ramp(place), uStops[5], 1.0 - smoothstep(.08, .34, sun));
}`,
};

const paneFragment = (id: string) => `${PANE_COMMON}${PANES[id]!}
void main() {
  float page = uSize.y / uUnit;
  vec4 glass = pane((gl_FragCoord.xy - .5 * uSize) / uUnit, page);
  // Fine grain, as in a photograph.
  glass.z += (hash(floor(gl_FragCoord.xy / uUnit * 1.6) + 3.3) - .5) * .13;
  vec4 value = vec4(vec3(glass.xy / page / ${REACH.toFixed(2)}, glass.z) * .5 + .5, glass.w);
  // The texture has 8 bits; half-step noise keeps slow slopes free of steps.
  value += (vec4(hash(gl_FragCoord.xy), hash(gl_FragCoord.xy + 19.1), hash(gl_FragCoord.xy + 47.7), .5) - .5) / 255.0;
  gl_FragColor = clamp(value, 0.0, 1.0);
}
`;

const viewFragment = (id: string) => `#version 300 es
precision highp float;

uniform sampler2D uPane;
uniform vec2 uSize; // pixels
uniform float uTime;
uniform float uBrightness;

out vec4 color;

${NOISE}
${RAMP}
${VIEWS[id]!}

void main() {
  vec4 texel = texelFetch(uPane, ivec2(gl_FragCoord.xy), 0);
  vec3 glass = texel.xyz * 2.0 - 1.0;
  vec2 p = (gl_FragCoord.xy - .5 * uSize) / uSize.y + glass.xy * ${REACH.toFixed(2)};
  // Slow swells push the picture about.
  vec2 swell = vec2(noise(p * 1.7 + vec2(uTime * .4, 3.0)), noise(p * vec2(1.7, 1.2) + vec2(9.0, uTime * .4)));
  swell += .28 * noise(p * vec2(3.6, 2.6) + vec2(5.0 - uTime * .5, uTime * .3));
  vec2 u = vec2(p.x * uSize.y / uSize.x + .5, .5 - p.y);
  vec3 lab = view(u + swell * vec2(.35, .3));
  // Dark colours take less shade, so the ground stays even.
  lab.x += glass.z * mix(.12, .42, lab.x);
  lab = mix(lab, vec3(1.0, 0.0, 0.0), texel.w);
  // Half-step noise keeps the soft fades free of 8-bit banding.
  color = vec4(toSrgb(lab) * uBrightness + (hash(gl_FragCoord.xy + 17.3) - .5) / 255.0, 1.0);
}
`;

export const createDriver: DriverFactory = (host, { theme, variant }) => {
  const id = Object.hasOwn(COLORS, variant) ? variant : 'rain';
  return mountShader(host, {
    engine: 'shader-tab-webgl',
    context: 'webgl2',
    vertex: FULLSCREEN_VERTEX_300,
    fragment: viewFragment(id),
    setup(gl, uniform, resources) {
      const size = uniform('uSize');
      const time = uniform('uTime');
      const stops = [GLASS_PALETTES[id]![theme].back, ...COLORS[id]!];
      gl.uniform3fv(uniform('uStops'), stops.flatMap(oklab));
      gl.uniform1f(uniform('uBrightness'), BRIGHTNESS[theme]);
      const texture = resources.texture();
      const pane = resources.pass(paneFragment(id));
      const paneSize = pane.uniform('uSize');
      const paneUnit = pane.uniform('uUnit');
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const flow = flowClock(FLOW[id]!, LIVELY_FLOW);
      let paneWidth = 0;
      let paneHeight = 0;
      return {
        setMotion: flow.setMotion,
        resize({ pixelWidth: width, pixelHeight: height, height: cssHeight }) {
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
          pane.draw(texture, width, height, () => {
            gl.uniform2f(paneSize, width, height);
            gl.uniform1f(paneUnit, height / cssHeight);
          });
        },
        frame(seconds) {
          gl.uniform1f(time, flow.at(seconds));
        },
      };
    },
  });
};
