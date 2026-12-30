/** Draws the title in one mesh, and once per layout the earth it stands on. Knows the play's state, changes nothing in it. */
import type { Letter, Skin } from "./letters";
import { FINE, SKIN_FLOATS } from "./letters";
import { DROP, seen, SEED } from "./motes";
import type { Play } from "./play";
import { DROP_KIND, DUST_KIND, LETTERS, MOTE_FLOATS, NODE_ROW, RINGS, SEED_KIND, SHADOW_KIND } from "./rubber.glsl";
import type { Stage } from "./stage";

const MOST_CARDS = 260;
/** How deep a letter is, against the default. */
const DEEP = 1;

export interface Atlas {
  width: number;
  height: number;
  data: Float32Array;
  /** Where a letter's picture starts, in units. */
  at: number[];
}
/** All distance pictures side by side. */
export function atlasOf(letters: readonly Letter[]): Atlas {
  // The skin's rim looks a cell beyond its own picture: nothing of the next letter may be there.
  const gap = 18;
  const width = letters.reduce((a, l) => a + l.field.w + gap, gap);
  const height = Math.max(...letters.map((l) => l.field.h));
  const data = new Float32Array(width * height * 2).fill(-8);
  const at: number[] = [];
  let x = gap;
  for (const { field } of letters) {
    at.push(x / FINE);
    for (let y = 0; y < field.h; y++) {
      for (let i = 0; i < field.w; i++) {
        const [from, to] = [y * field.w + i, (y * width + x + i) * 2];
        data[to] = field.d[from];
        data[to + 1] = field.soft[from];
      }
    }
    x += field.w + gap;
  }
  return { width, height, data, at };
}

export interface Renderer {
  /** Paints the earth of this page and hands it over as a picture (valid until the next draw). */
  earth: (s: Stage, dpr: number, base: readonly [number, number, number]) => HTMLCanvasElement;
  /** `scale`: device px per css px of the letters' sheet. */
  setView: (s: Stage, scale: number) => void;
  draw: (play: Play) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], still: HTMLImageElement, letters: readonly Letter[], skin: Skin, atlas: Atlas): Renderer {
  const [earth, rubber, mote] = programs;
  const canvas = gl.canvas as HTMLCanvasElement;
  const at = (p: WebGLProgram) => {
    const known = new Map<string, WebGLUniformLocation | null>();
    return (name: string) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
      return known.get(name) ?? null;
    };
  };
  const [ofEarth, ofRubber, ofMote] = [at(earth), at(rubber), at(mote)];
  const buffers: WebGLBuffer[] = [];
  const buffer = (target: number, data: BufferSource | number, usage: number) => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(target, b);
    if (typeof data === "number") gl.bufferData(target, data, usage);
    else gl.bufferData(target, data, usage);
    return b;
  };
  const texture = (unit: number, filter: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };

  const stillTex = texture(0, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, still);
  const fieldTex = texture(1, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, atlas.width, atlas.height, 0, gl.RG, gl.FLOAT, atlas.data);
  const nodeTex = texture(2, gl.NEAREST);
  // Two texels a node: where it is and how thin; which way the grid runs there.
  const nodeRows = Math.ceil((skin.total * 2) / NODE_ROW);
  const nodes = new Float32Array(NODE_ROW * nodeRows * 4);
  /** What never changes is told once. */
  const settle = () => {
    gl.useProgram(rubber);
    gl.uniform1i(ofRubber("uNodes"), 2);
    gl.uniform1i(ofRubber("uField"), 1);
    gl.uniform2f(ofRubber("uFieldSize"), atlas.width, atlas.height);
    gl.uniform1f(ofRubber("uFine"), FINE);
    gl.uniform1f(ofRubber("uDeep"), DEEP);
    gl.uniform4fv(ofRubber("uGrid"), grid);
    gl.uniform4f(ofRubber("uView"), ...view);
    gl.uniform2f(ofRubber("uCanvas"), canvas.width, canvas.height);
  };
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NODE_ROW, nodeRows, 0, gl.RGBA, gl.FLOAT, nodes);

  const corners = buffer(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const box = gl.createVertexArray();
  gl.bindVertexArray(box);
  const corner = gl.getAttribLocation(earth, "aCorner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  buffer(gl.ARRAY_BUFFER, skin.floats, gl.STATIC_DRAW);
  ([[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 1, 8]] as const).forEach(([where, size, from]) => {
    gl.enableVertexAttribArray(where);
    gl.vertexAttribPointer(where, size, gl.FLOAT, false, SKIN_FLOATS * 4, from * 4);
  });
  buffer(gl.ARRAY_BUFFER, skin.nodes, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(4);
  gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_SHORT, 0, 0);
  buffer(gl.ELEMENT_ARRAY_BUFFER, skin.index, gl.STATIC_DRAW);

  const cards = new Float32Array(MOST_CARDS * MOTE_FLOATS);
  const cardVao = gl.createVertexArray();
  gl.bindVertexArray(cardVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const cardData = buffer(gl.ARRAY_BUFFER, cards.byteLength, gl.DYNAMIC_DRAW);
  const cardsFrom = (first: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, cardData);
    for (const [where, from] of [[1, 0], [2, 4]]) {
      gl.enableVertexAttribArray(where);
      gl.vertexAttribPointer(where, 4, gl.FLOAT, false, MOTE_FLOATS * 4, (first * MOTE_FLOATS + from) * 4);
      gl.vertexAttribDivisor(where, 1);
    }
  };
  gl.bindVertexArray(null);

  const grid = new Float32Array(LETTERS * 4);
  letters.forEach((l, k) => grid.set([l.lattice.hx, l.lattice.hy, l.field.left - atlas.at[k], l.field.top], k * 4));
  const poses = new Float32Array(LETTERS * 4);
  const rings = new Float32Array(RINGS * 4);
  let view: readonly [number, number, number, number] = [1, 0, 0, 0];
  /** Letters whose nodes on the card may be old: one more time after they came to rest. */
  const moved = letters.map(() => true);

  /** Shadows first, then what flies in front. Returns how many are shadows. */
  const lay = (play: Play): [number, number] => {
    let n = 0;
    const card = (x: number, y: number, wide: number, high: number, kind: number, force: number, turn: number, own: number) => {
      if (n >= MOST_CARDS) return;
      const o = n++ * MOTE_FLOATS;
      cards[o] = x;
      cards[o + 1] = y;
      cards[o + 2] = wide;
      cards[o + 3] = high;
      cards[o + 4] = kind;
      cards[o + 5] = force;
      cards[o + 6] = turn;
      cards[o + 7] = own;
    };
    letters.forEach((l, k) => {
      const [b, p] = [play.bodies[k], play.poses[k]];
      const mid = (l.left + l.right) / 2;
      let [low, shift] = [-Infinity, 0];
      for (const i of l.lattice.feet) {
        low = Math.max(low, b.y[i]);
        shift += b.x[i] - l.lattice.x[i];
      }
      shift /= l.lattice.feet.length || 1;
      const lift = Math.max(0, -low);
      const near = Math.exp(-lift / 20);
      const s = p.s;
      for (const [x0, x1] of l.soles) {
        const x = p.x + ((x0 + x1) / 2 - mid + shift) * s;
        const half = ((x1 - x0) / 2) * s;
        // Tight and dark where it stands; wide and faint to the side away from the light.
        card(x + (7 + lift * 0.3) * s, p.y + 1.2 * s, half + (13 + lift * 0.25) * s, (6.2 + lift * 0.06) * s, SHADOW_KIND, 0.5 * (0.35 + 0.65 * near), 0, 0);
        card(x + 2.2 * s, p.y - 0.6 * s, half + 5 * s, 4.2 * s, SHADOW_KIND, 0.86 * near, 0, 0);
      }
    });
    for (const s of play.seeds) {
      if (s.kind !== SEED) continue;
      const up = Math.max(0, s.floor - s.y);
      if (up < 60) card(s.x + 1.5 + up * 0.2, s.floor + s.r * 0.75, s.r * 1.5 + up * 0.1, s.r * 0.5, SHADOW_KIND, 0.7 * Math.exp(-up / 22) * seen(s), 0, 0);
    }
    const shadows = n;
    play.dust.all.forEach((d, i) => {
      const t = d.age / d.life;
      card(d.x, d.y, d.r, d.r * 0.85, DUST_KIND, d.a * Math.min(1, t * 9) * (1 - t) ** 1.4, 0, i * 7.3);
    });
    play.seeds.forEach((s, i) => {
      if (s.kind === SEED) card(s.x, s.y, s.r * 1.16, s.r * 0.9, SEED_KIND, seen(s), s.turn, i);
      else {
        const speed = Math.hypot(s.vx, s.vy);
        const long = 1 + Math.min(0.7, speed / 1100);
        card(s.x, s.y, s.r * long, s.r / Math.sqrt(long), DROP_KIND, s.kind === DROP ? 1 : 0.9, Math.atan2(s.vy, s.vx), 0);
      }
    });
    return [shadows, n - shadows];
  };

  return {
    earth: (s, dpr, base) => {
      canvas.width = Math.round(s.width * dpr);
      canvas.height = Math.round(s.height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.useProgram(earth);
      gl.uniform1i(ofEarth("uStill"), 0);
      gl.uniform2f(ofEarth("uSize"), canvas.width / dpr, canvas.height / dpr);
      gl.uniform1f(ofEarth("uDpr"), dpr);
      gl.uniform3f(ofEarth("uPhoto"), s.photo.left, s.photo.top, s.photo.scale);
      gl.uniform4f(ofEarth("uEdge"), s.edge.far, s.edge.near, s.edge.from, s.edge.to);
      gl.uniform4f(ofEarth("uQuiet"), s.quiet.left, s.quiet.top, s.quiet.right, s.foot);
      gl.uniform1f(ofEarth("uAbove"), s.kind === "above" ? 1 : 0);
      gl.uniform3f(ofEarth("uBase"), ...base);
      gl.bindVertexArray(box);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return canvas;
    },
    setView: (s, scale) => {
      view = [s.u * scale, s.left * scale, s.foot * scale, 0];
      settle();
    },
    draw: (play) => {
      let changed = false;
      skin.starts.forEach((start, k) => {
        const b = play.bodies[k];
        if (!b.awake && !moved[k]) return;
        [moved[k], changed] = [b.awake, true];
        for (let i = 0; i < b.n; i++) {
          const o = (start + i) * 8;
          nodes[o] = b.x[i];
          nodes[o + 1] = b.y[i];
          nodes[o + 2] = b.thick[i];
          for (let j = 0; j < 4; j++) nodes[o + 4 + j] = b.run[i * 4 + j];
        }
      });
      if (changed) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, nodeTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODE_ROW, nodeRows, gl.RGBA, gl.FLOAT, nodes);
      }
      play.poses.forEach((p, k) => poses.set([p.s, p.x, p.y, (letters[k].left + letters[k].right) / 2], k * 4));
      rings.fill(0);
      play.rings.forEach((r, i) => i < RINGS && rings.set([r.x, r.y, r.t, r.force], i * 4));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const [shadows, flying] = lay(play);
      gl.useProgram(mote);
      gl.uniform4f(ofMote("uView"), ...view);
      gl.uniform2f(ofMote("uCanvas"), canvas.width, canvas.height);
      gl.bindVertexArray(cardVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, cardData);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, cards, 0, (shadows + flying) * MOTE_FLOATS);
      if (shadows) {
        cardsFrom(0);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, shadows);
      }
      gl.useProgram(rubber);
      gl.uniform4fv(ofRubber("uPose"), poses);
      gl.uniform4fv(ofRubber("uRings"), rings);
      gl.bindVertexArray(mesh);
      const drawn = (k: number) => gl.drawElements(gl.TRIANGLES, skin.ranges[k][1], gl.UNSIGNED_SHORT, skin.ranges[k][0] * 2);
      if (play.front < 0) {
        const [first, last] = [skin.ranges[0], skin.ranges[skin.ranges.length - 1]];
        gl.drawElements(gl.TRIANGLES, last[0] + last[1] - first[0], gl.UNSIGNED_SHORT, 0);
      } else {
        letters.forEach((_, k) => k !== play.front && drawn(k));
        drawn(play.front);
      }
      if (flying) {
        gl.useProgram(mote);
        gl.bindVertexArray(cardVao);
        cardsFrom(shadows);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flying);
      }
      gl.bindVertexArray(null);
    },
    dispose: () => {
      for (const b of buffers) gl.deleteBuffer(b);
      for (const t of [stillTex, fieldTex, nodeTex]) gl.deleteTexture(t);
      for (const v of [box, mesh, cardVao]) gl.deleteVertexArray(v);
    },
  };
}
