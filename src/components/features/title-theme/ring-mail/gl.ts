/** Small WebGL2 helpers and the GLSL every prop of hard bodies shares (ring-mail, shield-wall, gold-hoard). */

export type Values = Readonly<Record<string, number | readonly number[] | Float32Array>>;

/** Sets a program's uniforms by name; what the program does not have is left out. */
export function uniformsOf(gl: WebGL2RenderingContext, program: WebGLProgram): (values: Values) => void {
  const known = new Map<string, { at: WebGLUniformLocation; type: number }>();
  const n = Number(gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS));
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(program, i);
    const at = info && gl.getUniformLocation(program, info.name);
    if (info && at) known.set(info.name.replace("[0]", ""), { at, type: info.type });
  }
  return (values) => {
    for (const [name, value] of Object.entries(values)) {
      const u = known.get(name);
      if (!u) continue;
      const list = typeof value === "number" ? [value] : value;
      if (u.type === gl.FLOAT) gl.uniform1fv(u.at, list);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, list);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, list);
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.at, list);
      else gl.uniform1i(u.at, list[0]);
    }
  };
}

/** Makes textures and buffers and forgets none of them. */
export class Store {
  private readonly frees: (() => void)[] = [];
  constructor(readonly gl: WebGL2RenderingContext) {}

  texture(unit: number, wrap: number, least: number, fill: (gl: WebGL2RenderingContext) => void, mips = false): WebGLTexture | null {
    const { gl } = this;
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, least);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, least === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    fill(gl);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    this.frees.push(() => gl.deleteTexture(t));
    return t;
  }

  /** Draws `program` once into a square RGBA8 texture with mipmaps. The caller sets the viewport back. */
  baked(unit: number, size: number, program: WebGLProgram, values: Values, wrap: number, least: number): void {
    const { gl } = this;
    const t = this.texture(unit, wrap, least, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null));
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(program);
    uniformsOf(gl, program)(values);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.generateMipmap(gl.TEXTURE_2D);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp && least !== gl.NEAREST) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }

  buffer(target: number, data: ArrayBufferView | number, usage: number): WebGLBuffer | null {
    const { gl } = this;
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    if (typeof data === "number") gl.bufferData(target, data, usage);
    else gl.bufferData(target, data, usage);
    this.frees.push(() => gl.deleteBuffer(b));
    return b;
  }

  /** A vertex array; each `[location, numbers, stride, offset, per instance]` reads from the buffer bound in `bind`. */
  array(bind: (attribute: (at: number, n: number, stride: number, offset: number, each?: number) => void) => void): WebGLVertexArrayObject | null {
    const { gl } = this;
    const a = gl.createVertexArray();
    gl.bindVertexArray(a);
    bind((at, n, stride, offset, each = 0) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(at, each);
    });
    gl.bindVertexArray(null);
    this.frees.push(() => gl.deleteVertexArray(a));
    return a;
  }

  free(): void {
    this.frees.splice(0).forEach((f) => f());
  }
}

/** The shared textures' places; a prop's own begin at OWN_UNIT. */
export const UNITS = { uStill: 0, uLogo: 1, uCut: 2, uRoom: 3, uRelief: 4 } as const;
export const OWN_UNIT = 5;

export const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

const UNIFORMS = `
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 uArea;    // the canvas on the hero: left, top, width, height (css px)
uniform vec4 uInk;     // the title's box
uniform vec4 uStillAt; // the whole still
uniform vec3 uCutAt;   // the cut's margin and size in ink widths
uniform vec2 uSize;    // the hero
uniform float uTime, uPhone;
`;

/** Before a vertex shader: from hero css px and a height towards us to the screen. */
export const VERT = `#version 300 es
${UNIFORMS}
vec4 screen(vec3 p,float deep){vec2 m=vec2(uSize.x*.42,uSize.y*.5);float k=1.+p.z/1500.;vec2 q=(p.xy-m)*k+m;
  vec2 c=(q-uArea.xy)/uArea.zw*2.-1.;return vec4(c.x,-c.y,clamp(-p.z*deep,-.98,.98),1.);}
`;

/** Before a fragment shader. All colours linear; \`show\` ends it. */
export const FRAG = `#version 300 es
${UNIFORMS}
uniform sampler2D uStill, uLogo, uCut, uRoom, uRelief;
uniform int uZero;
out vec4 outColor;
#define ZERO uZero
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
/** Height -1..1, slope, plates; repeats every \`size\` px. */
vec4 relief(vec2 p,float size){vec4 t=texture(uRelief,p/size);return vec4((t.r*2.-1.)/1.3,(t.gb*2.-1.)*82./size,t.a);}
/** Css px to the letters, negative inside. */
float inkAt(vec2 p){vec2 u=((p-uInk.xy)/uInk.z+uCutAt.x)/uCutAt.yz;return textureLod(uCut,u,0.).r*uInk.z+length(p-clamp(p,uInk.xy-uCutAt.x*uInk.z,uInk.xy+uInk.zw+uCutAt.x*uInk.z));}
vec4 logoAt(vec2 p){vec2 u=(p-uInk.xy)/uInk.zw,i=step(vec2(0.),u)*step(u,vec2(1.));return texture(uLogo,u)*i.x*i.y;}
/** Css px to the texts (x) and to the people (y). */
vec2 roomAt(vec2 p){return textureLod(uRoom,p/uSize,0.).rg;}
vec3 stillAt(vec2 p,float blur){return textureLod(uStill,(p-uStillAt.xy)/uStillAt.zw,log2(max(1.,blur*float(textureSize(uStill,0).x)/uStillAt.z))).rgb;}
/** The still as a room around us, seen in direction r (right, down, to us). */
vec3 roomOf(vec3 r,float lod){return textureLod(uStill,clamp(vec2(.6,.42)+r.xy*vec2(.42,.46),.02,.98),lod).rgb;}
vec4 show(vec3 c,float a){c=max(c,0.);c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=min(c,1.)+(hash(gl_FragCoord.xy)-.5)/255.;a=clamp(a,0.,1.);return vec4(clamp(c,0.,1.)*a,a);}
`;
