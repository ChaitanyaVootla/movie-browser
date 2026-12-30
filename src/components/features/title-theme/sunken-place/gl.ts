/** WebGL2 for this prop's three canvases: programs that link off the main thread, indexed meshes, textures, one depth target. */
export type Uniform = number | readonly number[];

export interface Pass {
  /** Makes the pass current and sets uniforms. Names starting with "s" are texture units, with "k" whole numbers; 9 / 16 = matrices, longer = vec4[]. */
  use: (uniforms: Record<string, Uniform>) => void;
}
/** Position, normal, uv: 8 floats a corner. */
export interface MeshData {
  corners: Float32Array;
  faces: Uint16Array;
}
export interface Gl {
  gl: WebGL2RenderingContext;
  pass: (name: string, vert: string, frag: string) => Pass;
  mesh: (data: MeshData) => () => void;
  /** One channel (`mono`) or RGBA, with mip levels. */
  texture: (source: TexImageSource, mono?: boolean) => WebGLTexture | null;
  bind: (unit: number, texture: WebGLTexture | null) => void;
  /** A square depth picture to cast shadows with. */
  depthTarget: (size: number) => { texture: WebGLTexture | null; begin: () => void; end: () => void };
  /** Calls back once every pass made so far is linked; not when one failed. */
  whenReady: (then: () => void) => void;
  readonly lost: boolean;
  dispose: () => void;
}

/** One triangle over everything. */
export const FILL = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*noise(p)+.27*noise(p*2.1+7.)+.15*noise(p*4.3+3.)+.08*noise(p*8.7+1.);}
`;

export function createGl(canvas: HTMLCanvasElement, antialias: boolean): Gl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias, depth: antialias, preserveDrawingBuffer: false, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  const programs: { name: string; program: WebGLProgram; fs: WebGLShader; ok: boolean }[] = [];
  const garbage: (() => void)[] = [];
  let lost = false;
  let poll = 0;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const set = (l: WebGLUniformLocation, name: string, v: Uniform) => {
    if (typeof v === "number") {
      if (name[0] === "s" || name[0] === "k") gl.uniform1i(l, v);
      else gl.uniform1f(l, v);
    } else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else if (v.length === 9) gl.uniformMatrix3fv(l, false, v);
    else if (v.length === 16) gl.uniformMatrix4fv(l, false, v);
    else gl.uniform4fv(l, v);
  };

  return {
    gl,
    pass: (name, vert, frag) => {
      const program = gl.createProgram();
      const [vs, fs] = ([[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const).map(([type, src]) => {
        const s = gl.createShader(type);
        if (!s || !program) return null;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(program, s);
        garbage.push(() => gl.deleteShader(s));
        return s;
      });
      if (!program || !vs || !fs) {
        lost = true;
        return { use: () => undefined };
      }
      gl.linkProgram(program);
      garbage.push(() => gl.deleteProgram(program));
      programs.push({ name, program, fs, ok: false });
      const where = new Map<string, WebGLUniformLocation | null>();
      return {
        use: (uniforms) => {
          gl.useProgram(program);
          for (const key in uniforms) {
            if (!where.has(key)) where.set(key, gl.getUniformLocation(program, key));
            const l = where.get(key);
            if (l) set(l, key, uniforms[key]);
          }
        },
      };
    },
    mesh: ({ corners, faces }) => {
      const vao = gl.createVertexArray();
      const [vb, ib] = [gl.createBuffer(), gl.createBuffer()];
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
      [3, 3, 2].forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, [0, 12, 24][i]);
      });
      gl.bindVertexArray(null);
      garbage.push(() => {
        gl.deleteVertexArray(vao);
        gl.deleteBuffer(vb);
        gl.deleteBuffer(ib);
      });
      return () => {
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      };
    },
    texture: (source, mono = false) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (mono) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, source);
      else {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      }
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mono ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      garbage.push(() => gl.deleteTexture(t));
      return t;
    },
    bind: (unit, t) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
    depthTarget: (size) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      garbage.push(() => {
        gl.deleteFramebuffer(frame);
        gl.deleteTexture(t);
      });
      return {
        texture: t,
        begin: () => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
          gl.viewport(0, 0, size, size);
          gl.clear(gl.DEPTH_BUFFER_BIT);
        },
        end: () => gl.bindFramebuffer(gl.FRAMEBUFFER, null),
      };
    },
    whenReady: (then) => {
      const check = () => {
        if (lost) return;
        for (const p of programs) {
          if (p.ok) continue;
          // Asking for the link status before it is done would wait for the compiler on the page's thread.
          if (parallel && !gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR)) {
            poll = window.setTimeout(check, 60);
            return;
          }
          if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
            if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`sunken-place ${p.name}: ${gl.getShaderInfoLog(p.fs) || gl.getProgramInfoLog(p.program)}`);
            lost = true;
            return;
          }
          p.ok = true;
        }
        then();
      };
      poll = window.setTimeout(check, 60);
    },
    get lost() {
      return lost;
    },
    dispose: () => {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      garbage.forEach((f) => f());
      // Not loseContext(): React strict mode mounts twice on the same canvas.
    },
  };
}
