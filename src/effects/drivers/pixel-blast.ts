/*
 * Pixel Field: an original single-pass WebGL shader written for Shader Tab.
 *
 * The screen is divided into a grid of small cells. A slow, domain-warped
 * gradient-noise field gives every cell a density; an 8x8 ordered-dither
 * (Bayer) threshold sets the level at which each cell appears, so dense regions
 * read as solid colour and thin regions break into scattered pixels. Cells grow
 * and shrink as the field drifts past their threshold rather than switching on
 * and off. The pointer carries a soft, slow lens that swells nearby cells, and
 * a click sends out one faint ring.
 *
 * The field is the same everywhere in a cell, so it is evaluated at the cell's
 * four corners instead of at its 256 pixels (at two device pixels per CSS
 * pixel): every cell is an instanced quad, its vertex shader works out how far
 * the cell has grown, and the fragment shader only draws the shape. One draw
 * call per frame, no buffers, no offscreen targets. A point per cell saves
 * another 0.1 ms on an M4, but needs a viewport wider than the canvas.
 */
import { getEffect, THEME_BRIGHTNESS } from '../presets';
import { hexColor, mountShader } from './webgl';
import type { DriverFactory, Pointer } from './types';

/** Output brightness per theme, baked into the shader instead of a CSS filter. */
const SHAPES: Record<string, number> = { square: 0, circle: 1, triangle: 2, diamond: 3 };
/** Cell pitch in CSS pixels; rounded to an even number of device pixels. */
const CELL_CSS = 8;
/** Click rings in flight at once. */
const RIPPLES = 4;
/** Seconds a ripple stays visible; must match RIPPLE_LIFE in the shader. */
const RIPPLE_LIFE = 2.4;
const CLICK_STRENGTH = 0.3;
/** Peak density the pointer lens adds under the pointer. */
const HOVER_STRENGTH = 0.12;
/** Time constants (seconds) of the lens fading in, fading out and following the pointer. */
const HOVER_IN = 0.6;
const HOVER_OUT = 2;
const HOVER_FOLLOW = 0.35;
/** Seconds after the last pointer move before the lens starts to fade. */
const HOVER_HOLD = 1.2;

const VERTEX = `#version 300 es
precision highp float;

#define RIPPLES ${RIPPLES}
#define RIPPLE_LIFE ${RIPPLE_LIFE.toFixed(2)}

uniform vec2 uResolution;
uniform float uTime;
uniform float uCell;
uniform float uColumns;
uniform vec3 uHover;          // xy: pointer in 0..1 (y up), z: strength
uniform vec4 uRipples[RIPPLES]; // xy: origin in 0..1 (y up), z: age in seconds, w: strength

flat out vec2 vCell; // x: how far the cell has grown, y: its tone

vec2 grad(vec2 cell) {
  vec3 q = fract(vec3(cell.xyx) * vec3(.1013, .1171, .0927));
  q += dot(q, q.yzx + 19.19);
  float angle = fract((q.x + q.y) * q.z) * 6.2831853;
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

float fbm(vec2 p) {
  const mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
  float sum = 0.0;
  float weight = .55;
  for (int octave = 0; octave < 3; octave++) {
    sum += weight * noise(p);
    p = turn * p + 7.31;
    weight *= .48;
  }
  return sum;
}

// Ordered-dither threshold of an 8x8 Bayer matrix, built from the 2x2 one.
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x * .5 + a.y * a.y * .75);
}
float bayer4(vec2 a) {
  return bayer2(a * .5) * .25 + bayer2(a);
}
float bayer8(vec2 a) {
  return bayer4(a * .5) * .25 + bayer2(a);
}

void main() {
  int columns = int(uColumns);
  vec2 cellId = vec2(gl_InstanceID % columns, gl_InstanceID / columns);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4((cellId + corner) * uCell / uResolution * 2.0 - 1.0, 0.0, 1.0);

  float aspect = uResolution.x / uResolution.y;
  vec2 center = (cellId + .5) * uCell / uResolution.y;

  float t = uTime * .6;
  vec2 p = center * 2.1;
  vec2 warp = vec2(
    noise(p * .55 + vec2(t * .21, -t * .13)),
    noise(p * .55 + vec2(4.7 - t * .17, 2.3 + t * .19))
  );
  float field = fbm(p + warp * 1.1 + vec2(t * .07, t * .03));
  vec2 focus = vec2(aspect * (.7 + .08 * sin(t * .23)), .32 + .07 * cos(t * .19));
  float pool = 1.0 - smoothstep(.15, 1.15, length(center - focus));
  float density = smoothstep(-.12, .42, field + pool * .26 - .09);

  float energy = 0.0;
  for (int index = 0; index < RIPPLES; index++) {
    vec4 ripple = uRipples[index];
    if (ripple.w <= 0.0 || ripple.z > RIPPLE_LIFE) continue;
    float dist = length(center - vec2(ripple.x * aspect, ripple.y));
    float life = ripple.z / RIPPLE_LIFE;
    float band = (dist - ripple.z * .3) / (.05 + ripple.z * .03);
    energy += exp(-band * band) * (1.0 - life) * (1.0 - life) * ripple.w;
  }
  vec2 hoverOffset = center - vec2(uHover.x * aspect, uHover.y);
  energy += exp(-dot(hoverOffset, hoverOffset) * 10.0) * uHover.z;

  float level = density + energy;
  float threshold = bayer8(cellId) * .96 + .02;
  // Cells swell from nothing as the level passes their threshold, so a drifting
  // field reads as pixels breathing in and out instead of blinking.
  vCell = vec2(
    smoothstep(threshold - .1, threshold + .12, level),
    mix(.62, 1.0, smoothstep(0.0, .35, level - threshold))
  );
}
`;

const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uCell;
uniform float uShape;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uInkStrength;
uniform float uBrightness;

flat in vec2 vCell;
out vec4 color;

float shapeDistance(vec2 p, float size) {
  if (uShape < .5) return max(abs(p.x), abs(p.y)) - size;
  if (uShape < 1.5) return length(p) - size * 1.12;
  if (uShape < 2.5) {
    float inradius = size * .68;
    p.y += inradius * .5;
    return max(-p.y, abs(p.x) * .8660254 + p.y * .5) - inradius;
  }
  return (abs(p.x) + abs(p.y)) * .7071068 - size * .98;
}

// Matches the CSS fallback gradients so the canvas fades in without a jump.
float glow(vec2 uv, vec2 center, vec2 radius, float stop) {
  return 1.0 - smoothstep(0.0, stop, length((uv - center) / radius));
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uResolution;

  vec3 paper = uPaper;
  paper = mix(paper, uInk, .33 * glow(uv, vec2(.75, .7), vec2(1.06, .99), .65));
  paper = mix(paper, uInk, .2 * glow(uv, vec2(.2, .2), vec2(1.13, 1.13), .6));

  float grow = vCell.x;
  if (grow > 0.0) {
    vec2 local = fract(frag / uCell) - .5;
    float size = floor(.34 * uCell + .5) / uCell * grow;
    float edge = shapeDistance(local, size) * uCell;
    float cover = clamp(.5 - edge, 0.0, 1.0) * smoothstep(0.0, .35, grow);
    paper = mix(paper, uInk, cover * vCell.y * uInkStrength);
  }
  // Half-step noise keeps the soft background gradients free of 8-bit banding.
  float grain = fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  color = vec4(paper * uBrightness + grain / 255.0, 1.0);
}
`;

/** Pointer coordinates (-1..1, y up) to shader UV (0..1, y down), written into `out`. */
function toUv(pointer: Pointer, out: { x: number; y: number }) {
  out.x = (pointer.x + 1) * 0.5;
  out.y = 1 - (pointer.y + 1) * 0.5;
}

export const createDriver: DriverFactory = (host, { theme, variant }) =>
  mountShader(host, {
    engine: 'shader-tab-webgl',
    context: 'webgl2',
    vertex: VERTEX,
    fragment: FRAGMENT,
    attribute: null,
    setup(context, uniform) {
      const gl = context as WebGL2RenderingContext;
      const columns = uniform('uColumns');
      let cells = 0;
      const resolution = uniform('uResolution');
      const time = uniform('uTime');
      const cell = uniform('uCell');
      const hover = uniform('uHover');
      const ripples = uniform('uRipples');

      const preset = getEffect('pixel-blast');
      gl.uniform3fv(uniform('uPaper'), hexColor(preset.base[theme]));
      gl.uniform3fv(uniform('uInk'), hexColor(preset[theme][0]));
      gl.uniform1f(uniform('uInkStrength'), theme === 'day' ? 0.82 : 0.78);
      gl.uniform1f(uniform('uBrightness'), THEME_BRIGHTNESS[theme]);
      gl.uniform1f(uniform('uShape'), SHAPES[variant] ?? 0);

      /* Click ring buffer, uploaded as-is; ages advance with real frame time. */
      const rippleData = new Float32Array(RIPPLES * 4);
      let nextRipple = 0;
      let ripplesLive = false;
      let clock = 0;
      const cursor = { x: 0.5, y: 0.5 };
      const tap = { x: 0.5, y: 0.5 };
      const smoothed = { x: 0.5, y: 0.5 };
      let lastMove = -Infinity;
      let hoverStrength = 0;

      const emit = (x: number, y: number, strength: number) => {
        const offset = nextRipple * 4;
        rippleData[offset] = x;
        rippleData[offset + 1] = y;
        rippleData[offset + 2] = 0;
        rippleData[offset + 3] = strength;
        nextRipple = (nextRipple + 1) % RIPPLES;
        ripplesLive = true;
      };

      return {
        resize({ pixelWidth, pixelHeight, density }) {
          gl.uniform2f(resolution, pixelWidth, pixelHeight);
          const size = Math.max(4, 2 * Math.round((CELL_CSS * density) / 2));
          const across = Math.ceil(pixelWidth / size);
          cells = across * Math.ceil(pixelHeight / size);
          gl.uniform1f(cell, size);
          gl.uniform1f(columns, across);
        },
        draw() {
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cells);
        },
        move(pointer) {
          toUv(pointer, cursor);
          if (lastMove === -Infinity) {
            smoothed.x = cursor.x;
            smoothed.y = cursor.y;
          }
          lastMove = clock;
        },
        click(pointer) {
          toUv(pointer, tap);
          emit(tap.x, tap.y, CLICK_STRENGTH);
        },
        frame(seconds, _pointer, delta) {
          clock += delta;
          const follow = 1 - Math.exp(-delta / HOVER_FOLLOW);
          smoothed.x += (cursor.x - smoothed.x) * follow;
          smoothed.y += (cursor.y - smoothed.y) * follow;
          const targetHover = clock - lastMove < HOVER_HOLD ? HOVER_STRENGTH : 0;
          hoverStrength +=
            (targetHover - hoverStrength) *
            (1 - Math.exp(-delta / (targetHover ? HOVER_IN : HOVER_OUT)));
          gl.uniform3f(hover, smoothed.x, smoothed.y, hoverStrength);
          if (ripplesLive) {
            ripplesLive = false;
            for (let index = 2; index < rippleData.length; index += 4) {
              if (rippleData[index + 1]! <= 0) continue;
              rippleData[index] = rippleData[index]! + delta;
              if (rippleData[index]! > RIPPLE_LIFE) rippleData[index + 1] = 0;
              else ripplesLive = true;
            }
            gl.uniform4fv(ripples, rippleData);
          }
          gl.uniform1f(time, seconds);
        },
      };
    },
  });
