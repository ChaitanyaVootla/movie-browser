export type SetUniform = (program: number, name: string, a: number, b: number, c: number, d: number) => void;

/** Sets a vec4 of the program that is in use, and leaves out what it already holds: most of them stay the same for seconds. */
export function uniformsOf(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): SetUniform {
  const known = programs.map(() => new Map<string, { at: WebGLUniformLocation | null; held: Float64Array }>());
  return (program, name, a, b, c, d) => {
    let u = known[program].get(name);
    if (!u) {
      u = { at: gl.getUniformLocation(programs[program], name), held: new Float64Array(4).fill(NaN) };
      known[program].set(name, u);
    }
    const { held } = u;
    if (held[0] === a && held[1] === b && held[2] === c && held[3] === d) return;
    held[0] = a;
    held[1] = b;
    held[2] = c;
    held[3] = d;
    gl.uniform4f(u.at, a, b, c, d);
  };
}
