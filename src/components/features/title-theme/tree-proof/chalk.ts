/**
 * The chalk that lies on the board: a texture that strokes are drawn into and wiped out of. Red: how hard it was pressed,
 * green: the haze a wipe leaves. The board's shader gives it the grain of the slate.
 */
import { sizeOf } from "./plate";
import { paper, TABLED, type Brushes, type Painter } from "../instant-photos/own-surface";
import type { SurfaceScene } from "../kit/surface";

/** x, y from; x, y to; half width; how hard at both ends; 0 chalk, 1 wipe, 2 the haze settles. All css px. */
export type Mark = readonly [ax: number, ay: number, bx: number, by: number, r: number, from: number, to: number, kind: number];

export interface Marking {
  /** What was drawn since the last time; empties itself. */
  take(): Mark[];
}

export const CHALK_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 aLine; layout(location=1) in vec4 aHow;
uniform vec2 uSheet;
out vec2 vP; flat out vec4 vLine; flat out vec4 vHow;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec2 d=aLine.zw-aLine.xy; float l=length(d); vec2 u=l>.001?d/l:vec2(1.,0.); float r=aHow.x*1.25+1.5;
  vP=(aLine.xy+aLine.zw)*.5+u*q.x*(l*.5+r)+vec2(-u.y,u.x)*q.y*r;
  if(aHow.w>1.5) vP=(q*.5+.5)*uSheet;
  vLine=aLine; vHow=aHow; gl_Position=vec4(vP/uSheet*2.-1.,0.,1.);
}`;

export const CHALK_FRAGMENT = `#version 300 es
precision highp float; uniform sampler2D uTable;
in vec2 vP; flat in vec4 vLine; flat in vec4 vHow; out vec4 outColor;
${TABLED}
void main(){
  if(vHow.w>1.5){ outColor=vec4(0.,0.,0.,vHow.y); return; }
  vec2 d=vLine.zw-vLine.xy,o=vP-vLine.xy; float l=dot(d,d),t=l>.0001?clamp(dot(o,d)/l,0.,1.):0.,far=length(o-d*t);
  if(vHow.w<.5){
    float r=vHow.x*(.9+.25*nz(vP*.35)); outColor=vec4(mix(vHow.y,vHow.z,t)*(1.-smoothstep(r-.75,r+.55,far)),0.,0.,0.);
  } else {
    // A dry cloth: clean in the middle, what it took lies in streaks and along its edge.
    vec2 u=l>.0001?d/sqrt(l):vec2(1.,0.); float across=dot(vP,vec2(-u.y,u.x)),along=dot(vP,u),e=far/vHow.x+.14*(nz(vP/19.)-.5);
    float a=(1.-smoothstep(.72,1.02,e))*vHow.y,streak=nz(vec2(across/2.6,along/160.))*.6+nz(vec2(across/7.,along/260.)+9.)*.6;
    float h=.1+.5*smoothstep(.5,.95,e)*streak+.42*smoothstep(.55,.95,streak); outColor=vec4(0.,h*a,0.,a);
  }
}`;

const FLOATS = 8;
const MOST = 700;

export function chalkPainter({ gl, programs, unit }: Brushes): Painter<Marking> {
  const [program] = programs;
  let sheet: ReturnType<typeof paper> | null = null;
  let size = { w: 1, h: 1, width: 1, height: 1 };
  const vertices = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const data = new Float32Array(MOST * FLOATS);
  gl.bindVertexArray(vertices);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach((i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  });
  gl.bindVertexArray(null);
  const draw = (marks: Mark[], kind: number) => {
    data.set(marks.flat());
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, marks.length * FLOATS);
    gl.blendEquation(kind === 0 ? gl.MAX : gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, kind === 0 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    // Settling: only the haze gets less.
    gl.colorMask(kind !== 2, true, true, true);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, marks.length);
  };
  return {
    scene: (s: SurfaceScene, px: number) => {
      sheet?.dispose();
      const { w, h } = sizeOf(s, px);
      size = { w, h, width: s.width, height: s.height };
      sheet = paper(gl, unit("uChalk"), w, h, gl.RG8, true);
      sheet.aim();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      sheet.settle();
    },
    before: (play) => {
      const marks = play.take();
      if (!marks.length || !sheet) return;
      sheet.aim();
      gl.viewport(0, 0, size.w, size.h);
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, "uSheet"), size.width, size.height);
      gl.bindVertexArray(vertices);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enable(gl.BLEND);
      // In their order: what is wiped after it was drawn is gone.
      for (let i = 0; i < marks.length; ) {
        const kind = marks[i][7];
        let to = i;
        while (to < marks.length && marks[to][7] === kind && to - i < MOST) to++;
        draw(marks.slice(i, to), kind);
        i = to;
      }
      gl.colorMask(true, true, true, true);
      gl.blendEquation(gl.FUNC_ADD);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      sheet.settle();
    },
    dispose: () => {
      sheet?.dispose();
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vertices);
    },
  };
}
