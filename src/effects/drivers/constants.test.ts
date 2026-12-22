import { describe, expect, it } from 'vitest';
import { inlineUniforms } from './constants';

describe('inlineUniforms', () => {
  it('writes scalars and vectors as constants, keeping their precision', () => {
    const { source, inlined } = inlineUniforms(
      'uniform mediump float u_shape;\nuniform vec4 u_back;\nuniform float u_time;',
      { u_shape: 4, u_back: [0.5, 1, 0, 1e-7] },
    );
    expect(source).toBe(
      'const mediump float u_shape = 4.0;\nconst vec4 u_back = vec4(0.5, 1.0, 0.0, 1e-7);\nuniform float u_time;',
    );
    expect([...inlined]).toEqual(['u_shape', 'u_back']);
  });

  it('pads an array to its declared length, as unset uniforms read zero', () => {
    const { source } = inlineUniforms('uniform vec3 u_colors[3];', {
      u_colors: [
        [1, 0, 0],
        [0, 1, 0],
      ],
    });
    expect(source).toBe(
      'const vec3 u_colors[3] = vec3[3](vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 0.0));',
    );
  });

  it('leaves textures and names the shader does not declare as uniforms', () => {
    const code = 'uniform sampler2D u_image;';
    const { source, inlined } = inlineUniforms(code, { u_image: {}, u_scale: 1 });
    expect(source).toBe(code);
    expect(inlined.size).toBe(0);
  });
});
