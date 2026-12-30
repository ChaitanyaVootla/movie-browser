/** Draws every leaf in one call from one painted sheet. */
import { ROW, type Sheet } from "./paint";

/** Floats per leaf. */
export const STRIDE = 16;
/** Squares along one side of a leaf's mesh: enough for a curl. */
const MESH = 7;

export interface Renderer {
  resize: (width: number, height: number, floor: number, fade: number) => void;
  draw: (data: Float32Array, count: number) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, program: WebGLProgram, sheet: Sheet, most: number): Renderer {
  const vao = gl.createVertexArray();
  const [leaves, grid, order] = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, leaves);
  gl.bufferData(gl.ARRAY_BUFFER, most * STRIDE * 4, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  const at = new Float32Array((MESH + 1) ** 2 * 2);
  const quads = new Uint16Array(MESH * MESH * 6);
  for (let j = 0, k = 0; j <= MESH; j++) for (let i = 0; i <= MESH; i++) at.set([(i / MESH) * 2 - 1, (j / MESH) * 2 - 1], 2 * k++);
  for (let j = 0, k = 0; j < MESH; j++) {
    for (let i = 0; i < MESH; i++, k += 6) {
      const a = j * (MESH + 1) + i;
      quads.set([a, a + 1, a + MESH + 1, a + 1, a + MESH + 2, a + MESH + 1], k);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, grid);
  gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, quads, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const textures = [
    { pixels: sheet.colour, format: gl.SRGB8_ALPHA8 },
    { pixels: sheet.body, format: gl.RGBA8 },
  ].map(({ pixels, format }, unit) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, sheet.size, sheet.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    // Past 1/16 the neighbours in the sheet would show.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, Math.log2(sheet.size / ROW) - 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  });
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, "uColour"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "uBody"), 1);
  const [size, sink] = [gl.getUniformLocation(program, "uSize"), gl.getUniformLocation(program, "uFade")];
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  return {
    resize(width, height, floor, fade) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(size, width, height);
      gl.uniform2f(sink, floor - fade, floor);
    },
    draw(data, count) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, leaves);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * STRIDE);
      gl.drawElementsInstanced(gl.TRIANGLES, MESH * MESH * 6, gl.UNSIGNED_SHORT, 0, count);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      [leaves, grid, order].forEach((b) => gl.deleteBuffer(b));
      gl.deleteVertexArray(vao);
    },
  };
}
