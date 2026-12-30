/** Moves a sheet on the graphics card: four small pictures of its points, handed round; the play sees them a moment later. */
import { MOST_HOLDS, type Air, type Sheet } from "./sheet";
import { farAt, type Stage } from "./stage";

export interface Sim {
  /** One frame of `dt` seconds. */
  step: (sheet: Sheet, dt: number, air: Air) => void;
  /** The points as the drawing needs them, bound to texture unit 0. */
  bind: (sheet: Sheet) => void;
  setView: (s: Stage, zone: readonly [number, number, number, number]) => void;
  dispose: () => void;
}
interface Body {
  tex: WebGLTexture[];
  fbo: WebGLFramebuffer[];
  edge: WebGLTexture;
  edgeFbo: WebGLFramebuffer;
  pack: WebGLBuffer;
  sync: WebGLSync | null;
  /** Seconds since the points were last asked for. */
  since: number;
  /** Length of the step before. */
  h: number;
  fresh: boolean;
}

/** One small step takes about this long. */
const SMALL_STEP = 0.0056;
const FASTEST = 7000;

export function createSim(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], relief: WebGLTexture, empty: WebGLVertexArrayObject): Sim {
  const [first, solve, layers, edge] = programs;
  const spots = (p: WebGLProgram) => {
    const at = (name: string) => gl.getUniformLocation(p, name);
    return { p, grid: at("uGrid"), cell: at("uCell"), hold: at("uHold"), pleat: at("uPleat"), zone: at("uZone"), reach: at("uReach"), relief: at("uRelief"), far: at("uFar"), roof: at("uRoof"), how: at("uHow"), from: at("uFrom"), to: at("uTo"), air: at("uAir"), wind: at("uWind"), puff: at("uPuff"), puffV: at("uPuffV"), time: at("uTime") };
  };
  const [F, S, L] = [first, solve, layers].map(spots);
  const edgeGrid = gl.getUniformLocation(edge, "uGrid");
  /** What the programs were last told about the sheet, so that it is only said again when it changes. */
  let told = "";
  const bodies = new Map<Sheet, Body>();
  const holds = new Int32Array(MOST_HOLDS * 4);
  const pleats = new Float32Array(MOST_HOLDS * 4);
  const places = new Float32Array(MOST_HOLDS * 4);
  const starts = new Float32Array(MOST_HOLDS * 4);
  const far = new Float32Array(24);
  const open = new Float32Array(24).fill(1e6);
  let reach = 1;
  let roof: Stage["roof"] = null;

  const picture = (w: number, h: number): [WebGLTexture, WebGLFramebuffer] => {
    const t = gl.createTexture() as WebGLTexture;
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    const f = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return [t, f];
  };
  const bodyOf = (s: Sheet): Body => {
    const had = bodies.get(s);
    if (had) return had;
    const four = [0, 1, 2, 3].map(() => picture(s.nx, s.ny));
    const [e, eFbo] = picture(s.nx + 2, s.ny + 2);
    const pack = gl.createBuffer() as WebGLBuffer;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
    // Not a READ usage: the copy Chrome keeps for those is thrown away each time, with a warning.
    gl.bufferData(gl.PIXEL_PACK_BUFFER, s.n * 16, gl.STREAM_COPY);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const b: Body = { tex: four.map((f) => f[0]), fbo: four.map((f) => f[1]), edge: e, edgeFbo: eFbo, pack, sync: null, since: 1, h: SMALL_STEP, fresh: true };
    bodies.set(s, b);
    return b;
  };
  const free = (b: Body) => {
    [...b.tex, b.edge].forEach((t) => gl.deleteTexture(t));
    [...b.fbo, b.edgeFbo].forEach((f) => gl.deleteFramebuffer(f));
    gl.deleteBuffer(b.pack);
    if (b.sync) gl.deleteSync(b.sync);
  };
  const on = (unit: number, t: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };
  /** Takes the points that were asked for, if they have arrived. */
  const look = (s: Sheet, b: Body) => {
    if (!b.sync || gl.getSyncParameter(b.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return;
    gl.deleteSync(b.sync);
    b.sync = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b.pack);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, s.next);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    s.see();
  };

  return {
    setView: (s, zone) => {
      bodies.forEach(free);
      bodies.clear();
      told = "";
      reach = 23 / s.height;
      roof = s.roof;
      for (let k = 0; k < 24; k++) far[k] = farAt(s, k / reach);
      for (const at of [F, S]) {
        gl.useProgram(at.p);
        gl.uniform4f(at.zone, zone[0], zone[1], zone[2], zone[3]);
        gl.uniform1f(at.reach, reach);
        gl.uniform1i(at.relief, 1);
      }
      for (const p of programs) {
        gl.useProgram(p);
        gl.uniform1i(gl.getUniformLocation(p, "uY"), 4);
        gl.uniform1i(gl.getUniformLocation(p, "uX"), 5);
        gl.uniform1i(gl.getUniformLocation(p, "uO"), 6);
      }
    },
    step: (s, dt, air) => {
      const b = bodyOf(s);
      if (s.laid) {
        // Both the points now and those of a step ago: it starts from rest.
        for (const k of [0, 1]) {
          on(4, b.tex[k]);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.nx, s.ny, gl.RGBA, gl.FLOAT, s.p);
        }
        if (b.sync) gl.deleteSync(b.sync);
        b.sync = null;
        s.laid = false;
      }
      look(s, b);
      const steps = Math.max(2, Math.min(6, Math.round(dt / SMALL_STEP)));
      const h = dt / steps;
      const cw = (s.width / (s.nx - 1)) * s.size;
      const ch = (s.height / (s.ny - 1)) * s.size;
      s.held.forEach((g, k) => {
        holds.set([g.node % s.nx, (g.node / s.nx) | 0, g.wide, g.pleat ? 1 : 0], k * 4);
        // A pinch is one fold with the hand on its back.
        pleats.set(g.pleat ? [g.pleat.squeeze, g.pleat.depth, (Math.PI * 2) / g.pleat.every, g.pleat.tilt] : [0.36, 0.45, Math.PI / 2, 0], k * 4);
      });
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, s.nx, s.ny);
      gl.bindVertexArray(empty);
      on(1, relief);
      const tell = `${s.nx},${cw.toFixed(3)},${air.wall},${s.held.map((g) => `${g.node}/${g.wide}/${g.pleat?.squeeze}`).join()}`;
      if (tell !== told) {
        told = tell;
        for (const at of [F, S, L]) {
          gl.useProgram(at.p);
          gl.uniform2i(at.grid, s.nx, s.ny);
          gl.uniform2f(at.cell, cw, ch);
          if (at === L) continue;
          gl.uniform4iv(at.hold, holds);
          gl.uniform4fv(at.pleat, pleats);
          gl.uniform4fv(at.far, air.wall ? far : open);
          gl.uniform2f(at.roof, air.wall && roof ? roof.x : 1e6, roof?.y ?? 0);
        }
      }
      starts.fill(0);
      places.fill(0);
      s.held.forEach((p, i) => {
        starts.set([p.fromX, p.fromY, p.fromZ, 1], i * 4);
        places.set([p.x, p.y, p.z, 1], i * 4);
      });
      for (const at of [S, F]) {
        gl.useProgram(at.p);
        gl.uniform4fv(at.from, starts);
        gl.uniform4fv(at.to, places);
      }
      gl.uniform4f(F.air, air.gravity, air.drag, air.billow, air.press);
      gl.uniform4f(F.wind, air.windX, air.windY, air.windZ, 0);
      const g = s.gust;
      gl.uniform4f(F.puff, g[0], g[1], Math.max(1, g[2]), 1 / steps);
      gl.uniform3f(F.puffV, g[3], g[4], g[5]);
      g.fill(0, 3);
      // 0 = now, 1 = a step ago, 2 and 3 are free.
      for (let k = 1; k <= steps; k++) {
        const part = k / steps;
        if (k > 1) gl.useProgram(first);
        if (k <= 2) gl.uniform4f(F.time, h, 1 / b.h, FASTEST, 0);
        gl.uniform4f(F.how, s.push, air.floor, air.ease, part);
        on(5, b.tex[0]);
        on(6, b.tex[1]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.activeTexture(gl.TEXTURE4);
        const pass = () => {
          gl.bindTexture(gl.TEXTURE_2D, b.tex[2]);
          gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo[3]);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          [b.tex[2], b.tex[3], b.fbo[2], b.fbo[3]] = [b.tex[3], b.tex[2], b.fbo[3], b.fbo[2]];
        };
        if (s.size > 0.7 && !(k & 1)) {
          gl.useProgram(layers);
          pass();
        }
        gl.useProgram(solve);
        gl.uniform4f(S.how, s.push, air.floor, air.ease, part);
        pass();
        // The step before is not needed any more: now goes there, the new one becomes now.
        const [now, before, next] = [0, 1, 2].map((i) => [b.tex[i], b.fbo[i]] as const);
        [b.tex[0], b.fbo[0]] = next;
        [b.tex[1], b.fbo[1]] = now;
        [b.tex[2], b.fbo[2]] = before;
        b.h = h;
      }
      for (const p of s.held) [p.fromX, p.fromY, p.fromZ] = [p.x, p.y, p.z];
      b.since += dt;
      if (!b.sync && b.since >= air.every) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo[0]);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b.pack);
        gl.readPixels(0, 0, s.nx, s.ny, gl.RGBA, gl.FLOAT, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        b.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        b.since = 0;
      }
      b.fresh = true;
    },
    bind: (s) => {
      const b = bodyOf(s);
      if (b.fresh) {
        gl.bindVertexArray(empty);
        gl.useProgram(edge);
        gl.uniform2i(edgeGrid, s.nx, s.ny);
        on(4, b.tex[0]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.edgeFbo);
        gl.viewport(0, 0, s.nx + 2, s.ny + 2);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        b.fresh = false;
      }
      on(0, b.edge);
    },
    dispose: () => bodies.forEach(free),
  };
}
