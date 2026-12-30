/** Draws the counter once and the glass, the light, the bubbles every frame, on one canvas. Knows the play, changes only its list of new beads. */
import { BEAD } from "./beads.glsl";
import { counterBox, type Scene } from "./layout";
import { boilAt, type Play } from "./play";
import { BACK, FLOOR, HEIGHT, TABLETS, seen } from "./shape";

const CHIPS = [1.86, 0.075, -0.42, 0.5, 1.93, 0.226, -0.36, 0.5, 2.62, 0.075, 0.3, 0.5, 0, 0, 0, 0];
const CHIP_AXES = [0, 1, 0, 0.074, 0.01, 1, 0.012, 0.074, 0, 1, 0, 0.074, 0, 1, 0, 0];

export interface Renderer {
  setView: (l: Scene, dpr: number, behind: TexImageSource, logo: TexImageSource) => void;
  draw: (p: Play, fine: boolean) => void;
  dispose: () => void;
}

type Box = readonly [left: number, top: number, width: number, height: number];

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Renderer {
  const [counter, copy, floor, letters, loose, glass, boil, beads] = programs;
  const canvas = gl.canvas as HTMLCanvasElement;
  /** Where a program keeps its numbers; one it does not have is null, which WebGL takes silently. */
  const known = new Map(programs.map((p) => [p, new Map<string, WebGLUniformLocation | null>()]));
  let now = counter;
  let places = known.get(counter) ?? new Map<string, WebGLUniformLocation | null>();
  const pick = (p: WebGLProgram) => {
    now = p;
    places = known.get(p) ?? places;
    gl.useProgram(p);
  };
  const at = (name: string) => {
    const place = places.get(name);
    if (place !== undefined) return place;
    const found = gl.getUniformLocation(now, name);
    places.set(name, found);
    return found;
  };
  const four = (name: string, a: number, b: number, c: number, d: number) => gl.uniform4f(at(name), a, b, c, d);
  const texture = (unit: number, mip: boolean): WebGLTexture => {
    const t = gl.createTexture() as WebGLTexture;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  // 0 what is behind the glass, 1 the counter, 2 the title.
  const textures = [texture(0, true), texture(1, true), texture(2, false)];
  const frame = gl.createFramebuffer();
  const empty = gl.createVertexArray();
  const list = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(list);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [4, 4, 2].forEach((size, k) => {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k, size, gl.FLOAT, false, BEAD * 4, k * 16);
    gl.vertexAttribDivisor(k, 1);
  });
  gl.bindVertexArray(null);
  let room = 0;
  let l: Scene | null = null;
  let ratio = 1;
  let strip: Box = [0, 0, 1, 1];
  const [wetP, wetN, dryP, dryN] = [0, 1, 2, 3].map(() => new Float32Array(TABLETS * 4));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const samplers = () => {
    gl.uniform1i(at("uBehind"), 0);
    gl.uniform1i(at("uCounter"), 1);
    gl.uniform1i(at("uLogo"), 2);
  };
  const box = (b: Box) => {
    gl.uniform4f(at("uBox"), b[0], b[1], b[2], b[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  return {
    setView(scene, dpr, behind, logo) {
      l = scene;
      ratio = dpr;
      const c = counterBox(l, BACK);
      strip = [c.left, c.top, c.width, c.height];
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, behind);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, textures[2]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, logo);
      const [w, h] = [Math.max(1, Math.round(c.width * dpr)), Math.max(1, Math.round(c.height * dpr))];
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures[1]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[1], 0);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(empty);
      pick(counter);
      samplers();
      four("uGlass", l.foot.x - c.left, l.foot.y - c.top, l.u, l.front);
      // It looks the still up by the place on the hero, not on the strip.
      gl.uniform2f(at("uHero"), l.width, l.height);
      gl.uniform2f(at("uOff"), c.left, c.top);
      four("uEdge", ...l.edge);
      gl.uniform4fv(at("uChips"), CHIPS);
      gl.uniform4fv(at("uChipN"), CHIP_AXES);
      gl.uniform1i(at("uMany"), l.chips ? 3 : 0);
      gl.uniform2f(at("uView"), c.width, c.height);
      box([0, 0, c.width, c.height]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.generateMipmap(gl.TEXTURE_2D);
      // What stays the same from frame to frame is said once.
      for (const p of programs) {
        if (p === counter) continue;
        pick(p);
        samplers();
        gl.uniform2f(at("uView"), l.box.width, l.box.height);
        gl.uniform2f(at("uHero"), l.width, l.height);
        four("uEdge", ...l.edge);
        four("uCounterBox", ...strip);
        four("uInk", l.ink.left, l.ink.top, l.ink.width, l.ink.height);
        gl.uniform1f(at("uShade"), 0.62);
        four("uRingN", 0.24, 0.94, 0.24, 0.05);
        gl.uniform1f(at("uHome"), l.foot.x);
      }
    },
    draw(p, fine) {
      if (!l) return;
      const { u, foot } = l;
      const rays = fine || ratio < 1.5 ? 4 : 2;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(empty);
      pick(copy);
      box(strip);

      // In the water they are the glass's, on the counter and in the air they stand for themselves.
      const [cos, sin, lift, gx] = [Math.cos(p.lean.x), Math.sin(p.lean.x), p.lift.x, p.x.x];
      let [wet, dry] = [0, 0];
      let [left, right, high] = [99, -99, 0];
      let [px, pz, strength] = [0, 0, 0];
      for (const t of p.tablets) {
        if (t.mode === "gone") continue;
        const inside = t.mode === "water";
        const [ps, ns, n] = inside ? [wetP, wetN, wet++] : [dryP, dryN, dry++];
        if (inside) {
          px += t.p[0] * t.r;
          pz += t.p[2] * t.r;
          strength += t.r;
        } else {
          left = Math.min(left, t.p[0] - 0.55);
          right = Math.max(right, t.p[0] + 0.55);
          high = Math.max(high, t.p[1] + 0.5);
        }
        ps.set(t.p, n * 4);
        ps[n * 4 + 3] = t.r;
        ns.set(t.n, n * 4);
        ns[n * 4 + 3] = t.h;
      }
      const w = Math.max(strength, 0.001);
      const over = p.boil < 0 ? { over: 0, run: 0, whole: 1 } : boilAt(p.time - p.boil);
      const shared = (x: number) => {
        four("uGlass", foot.x + x * u, foot.y, u, l?.front ?? 9);
        four("uPose", cos, sin, lift, rays);
        four("uWater", p.level, p.swing.x, p.roll.x, p.bend.x);
        four("uStir", p.ripple, p.time, p.milk, p.time);
      };
      const tablets = (ps: Float32Array, ns: Float32Array, n: number) => {
        if (n) {
          gl.uniform4fv(at("uTabP"), ps);
          gl.uniform4fv(at("uTabN"), ns);
        }
        gl.uniform1i(at("uTabs"), n);
      };
      /** A part of the canvas in units of the glass at home. */
      const part = (x0: number, x1: number, y1: number, y0 = -1.1): Box => {
        const top = Math.max(0, foot.y - y1 * u);
        return [foot.x + x0 * u, top, (x1 - x0) * u, Math.min(l?.box.height ?? 0, foot.y - y0 * u) - top];
      };
      pick(floor);
      shared(gx);
      gl.uniform1f(at("uHomeX"), gx);
      tablets(dryP, dryN, dry);
      box(strip);

      pick(letters);
      shared(gx);
      const margin = l.phone ? 30 : 70;
      box([Math.max(0, l.ink.left - margin), Math.max(0, l.ink.top - margin), l.ink.width + 2 * margin, l.ink.height + margin * 1.4]);

      const flying = p.tablets.some((t) => t.mode === "air");
      const loosely = () => {
        if (!dry) return;
        pick(loose);
        shared(0);
        tablets(dryP, dryN, dry);
        box(part(left, right, seen(0, high, 0)[1] + 0.5));
      };
      // What flies is in front of the glass, what lies is behind its edge.
      if (!flying) loosely();
      pick(glass);
      shared(gx);
      tablets(wetP, wetN, wet);
      four("uFoam", p.head, p.raft, over.over, over.run);
      four("uPlume", px / w, pz / w, p.level, Math.min(3, strength * 3.2) * Math.min(1, p.fizz * 1.5));
      four("uRing", 0.2, FLOOR + 0.075, 0.12, p.ring ? 0.3 : 0);
      const tilt = Math.abs(p.lean.x) * HEIGHT;
      box(part(gx - 1.06 - tilt, gx + 1.06 + tilt, seen(0, HEIGHT + lift, -1)[1] + 0.12));
      const b = p.beads;
      gl.bindVertexArray(list);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (room !== b.room) {
        room = b.room;
        gl.bufferData(gl.ARRAY_BUFFER, b.data, gl.DYNAMIC_DRAW);
      } else if (b.fresh.count) gl.bufferSubData(gl.ARRAY_BUFFER, b.fresh.from * BEAD * 4, b.data, b.fresh.from * BEAD, Math.min(b.fresh.count, b.room - b.fresh.from) * BEAD);
      b.fresh = { from: 0, count: 0 };
      pick(beads);
      shared(gx);
      gl.uniform1f(at("uFull"), 0.25 + 0.9 * p.raft);
      gl.uniform1i(at("uDrops"), 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.room);
      gl.bindVertexArray(empty);
      if (flying) loosely();
      if (over.over > 0) {
        pick(boil);
        shared(gx);
        four("uFoam", p.head, p.raft, over.over, over.run);
        gl.uniform1f(at("uGone"), over.whole);
        box(part(gx - 2.4, gx + 2.4, seen(0, HEIGHT + 1.7, 0)[1]));
      }
      pick(beads);
      gl.bindVertexArray(list);
      gl.uniform1i(at("uDrops"), 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.room);
      gl.bindVertexArray(null);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(frame);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(list);
      gl.deleteVertexArray(empty);
    },
  };
}
