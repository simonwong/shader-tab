type Value = number | readonly number[] | readonly (readonly number[])[];

const float = (value: number) => {
  const text = String(value);
  return /[.e]/.test(text) ? text : `${text}.0`;
};
const vector = (value: readonly number[]) => `vec${value.length}(${value.map(float).join(', ')})`;

/**
 * Writes uniforms that never change after mounting into the shader as
 * constants, so the compiler drops the branches they rule out and unrolls the
 * loops they bound. Arrays are padded with zeros to the length the shader
 * declares, which is what an unset uniform reads as. Returns the names it
 * wrote; one the shader does not declare as a float, vector or array of them
 * is left to be set as a uniform.
 */
export function inlineUniforms(
  source: string,
  values: Record<string, unknown>,
): { source: string; inlined: Set<string> } {
  const inlined = new Set<string>();
  const next = source.replace(
    /uniform\s+((?:lowp|mediump|highp)\s+)?(float|vec[234])\s+(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*;/g,
    (declaration, precision: string = '', type: string, name: string, length?: string) => {
      const value = values[name] as Value | undefined;
      if (value === undefined) return declaration;
      let constant: string;
      if (length === undefined) {
        if (type === 'float' ? typeof value !== 'number' : typeof value === 'number')
          return declaration;
        constant = typeof value === 'number' ? float(value) : vector(value as number[]);
      } else {
        const items = value as readonly (readonly number[])[];
        const size = Number(type.at(-1));
        const empty = Array.from({ length: size }, () => 0);
        constant = `${type}[${length}](${Array.from({ length: Number(length) }, (_, index) =>
          vector(items[index] ?? empty),
        ).join(', ')})`;
      }
      inlined.add(name);
      return `const ${precision}${type} ${name}${length === undefined ? '' : `[${length}]`} = ${constant};`;
    },
  );
  return { source: next, inlined };
}
