/** Puts a painted canvas on texture unit 0 of a GL prop's own context (a sampler reads unit 0 by itself). Returns the undo. */
export function uploadTexture(canvas: HTMLCanvasElement, paint: (sheet: HTMLCanvasElement) => void): () => void {
  const gl = canvas.getContext("webgl2");
  if (!gl) return () => undefined;
  const sheet = document.createElement("canvas");
  paint(sheet);
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return () => gl.deleteTexture(texture);
}
