/** The picture of the lit snow, kept between frames. Drawn with smooth edges, and only where something has changed. */
export interface Plate {
  /** Makes it as large as the canvas; whether that made a new, empty one. */
  fit: (w: number, h: number) => boolean;
  /** Clears a part of it (device px, from the bottom left), lets `draw` paint there, keeps the result. */
  renew: (x: number, y: number, w: number, h: number, draw: () => void) => void;
  dispose: () => void;
}

export function createPlate(gl: WebGL2RenderingContext, unit: number): Plate {
  const [rough, fine] = [gl.createFramebuffer(), gl.createFramebuffer()];
  const samples = gl.createRenderbuffer();
  const picture = gl.createTexture();
  let [width, height] = [0, 0];
  return {
    fit(w, h) {
      if (w === width && h === height) return false;
      [width, height] = [w, h];
      gl.bindRenderbuffer(gl.RENDERBUFFER, samples);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number), gl.RGBA8, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rough);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, samples);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fine);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return true;
    },
    renew(x, y, w, h, draw) {
      const [x0, y0] = [Math.max(0, Math.floor(x)), Math.max(0, Math.floor(y))];
      const [x1, y1] = [Math.min(width, Math.ceil(x + w)), Math.min(height, Math.ceil(y + h))];
      if (x1 <= x0 || y1 <= y0) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, rough);
      gl.viewport(0, 0, width, height);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, y0, x1 - x0, y1 - y0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      draw();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rough);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fine);
      // Many cards resolve samples only as a whole; the scissor keeps the rest of the picture.
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose() {
      gl.deleteFramebuffer(rough);
      gl.deleteFramebuffer(fine);
      gl.deleteRenderbuffer(samples);
      gl.deleteTexture(picture);
    },
  };
}
