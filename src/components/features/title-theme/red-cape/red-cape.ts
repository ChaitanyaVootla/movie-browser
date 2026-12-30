/** Man of Steel: the cape he wears is ours from the shoulder on: the still's own pixels on a cloth that flies on over the whole dark side. The hand is the wind, a click lifts off, the third breaks the sound barrier. */
import { clamp, type Rect } from "../kit";
import type { Move } from "../nailed-door/aside";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { ACROSS, ALONG, between, Cape, KNOTS } from "./cape";
import { CORNER, cutOf, HEM, netOf } from "./cut";
import { AIR_FRAG, CAPE_FRAG, CAPE_VERT, FOLD, FOLD_FRAG, FOLD_SIZE, ROOM_FRAG, WAVE } from "./shaders";

const [FOLDS, ROOM, CAPE, AIR] = [0, 1, 2, 3];
const [NET_U, NET_V] = [161, 81];
const ease = (t: number) => t * t * (3 - 2 * t);

function build(room: Room): Body {
  const { gl, store, scene: s, px, rng, time, bind } = room;
  const cut = cutOf(s);
  const cape = new Cape(cut.home, cut.long, s.phone ? 6 : undefined);
  cape.flow = 0.35;
  // The still's look goes over into ours slowly: it takes this many px.
  const about = { uSeam: cut.seam, uFar: s.phone ? 150 : s.still.height * 0.62, uCloth: [cut.long, s.height * 0.8] };
  const { still, ink } = s;

  // Height map of the folds, the net it is laid over, the waves of the hand.
  gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("EXT_color_buffer_half_float");
  const folds = store.texture(FOLD, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, FOLD_SIZE[0], FOLD_SIZE[1], 0, gl.RG, gl.HALF_FLOAT, null), true);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, folds, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const waves = store.texture(WAVE, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, ALONG, ACROSS, 0, gl.RED, gl.FLOAT, cape.wave));
  const order: number[] = [];
  for (let j = 0, n = 0; j < NET_V; j++) for (let i = 0; i < NET_U; i++, n++)
    if (i < NET_U - 1 && j < NET_V - 1) order.push(n, n + 1, n + NET_U, n + 1, n + NET_U + 1, n + NET_U);
  const corners = store.buffer(gl.ARRAY_BUFFER, netOf(cut, s, NET_U, NET_V), gl.STATIC_DRAW);
  const net = store.array((attribute) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    attribute(0, 3, CORNER, 0);
    attribute(1, 4, CORNER, 3);
    attribute(2, 4, CORNER, 7);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, store.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW));
  });
  const away = [new Float32Array(KNOTS * 2), new Float32Array(KNOTS * 2)] as const;
  const home = [cut.home.top.flat(), cut.home.low.flat()];
  const hem = HEM.map((y) => y / 720);

  let [busy, tear, ringAt, ringMuch, coneAt, coneMuch, coneY] = [false, 0, 0, 0, 0, 0, 0];
  let gusts = 0;
  /** Where he goes through the clouds. */
  const wayUp = s.phone || s.still.left < 80 ? s.width * 0.5 : s.still.left * 0.44;
  const middle = ink.left + ink.width * 0.5;
  const ground = s.phone ? s.height - 40 : s.height * 0.86;

  const gust = (much: number, seconds: number) => {
    gusts++;
    cape.blowing = Math.max(cape.blowing, much);
    cape.moving = true;
    time.after(seconds, () => {
      if (--gusts === 0) cape.blowing = 0;
    });
  };
  const ring = (much: number, seconds: number) => time.over(seconds, (t) => {
    ringAt = 30 + (s.phone ? 300 : 620) * (1 - (1 - t) ** 2.2);
    ringMuch = much * Math.min(1, t * 9) * (1 - ease(t));
  });
  /** Whipped tight upwards; the springs bring it home. */
  const lift = (much: number) => {
    busy = true;
    time.over(0.16, (t) => (cape.tight = 0.75 * t));
    time.over(0.24, (t) => cape.pull(cut.up, much * ease(t)));
    time.over(0.9, (t) => (cape.tight = 0.75 * (1 - ease(t))), 0.42);
    time.over(1.5, (t) => cape.pull(t < 1 ? cut.up : null, much * (1 - ease(t))), 0.5);
    time.after(1.9, () => (busy = false));
    gust(1.1, 0.9);
    ring(1.1, 1.7);
  };
  const boom = () => {
    busy = true;
    gust(0.35, 0.3);
    // It draws breath.
    time.over(0.34, (t) => {
      cape.tight = 0.9 * ease(t);
      cape.pull(cut.home, 1);
    });
    time.after(0.3, () => {
      gust(1.7, 1.1);
      ring(1, 2.1);
    });
    time.over(0.5, (t) => cape.pull(cut.gone, t * t * (2.4 - 1.4 * t)), 0.32);
    time.over(1.5, (t) => {
      coneAt = 0.1 + 0.34 * (1 - (1 - t) ** 2.4);
      coneY = s.height * (0.34 - 0.5 * ease(Math.min(1, t * 1.25)));
      coneMuch = Math.min(1, t * 7) * (1 - ease(clamp((t - 0.35) / 0.65, 0, 1)));
    }, 0.42);
    time.over(1.1, (t) => (tear = 1 - (1 - t) ** 3), 0.5);
    time.over(0.6, (t) => (cape.tight = 0.9 - 0.4 * t), 1.1);
    // Silence. Then it sinks back, slowly, full of air.
    time.over(2.7, (t) => {
      const { gone, hang } = cut;
      if (hang && t < 0.3) cape.pull(between(gone, hang, ease(t / 0.3)));
      else cape.pull(t < 1 ? hang ?? gone : null, 1 - ease(hang ? (t - 0.3) / 0.7 : t));
      cape.tight = 0.5 * (1 - Math.min(1, t * 1.7));
    }, 3);
    time.after(3.1, () => gust(0.42, 2.6));
    time.over(3, (t) => (tear = 1 - ease(t)), 3.6);
    time.after(5.9, () => (busy = false));
  };

  return {
    click(go, x, y) {
      const { u, v } = cape.under(x, y);
      if (busy) {
        cape.blow(clamp(u, 0.2, 0.95), v, 80, 700);
        gust(0.5, 0.2);
      } else if (go === 1) {
        // It starts at his shoulder.
        cape.blow(0.13, 0.6, 120, 820);
        lift(1);
        cape.blow(clamp(u, 0.15, 0.95), v, 95, 900);
      } else if (go === 2) {
        // The other way: a hard wave runs from his shoulders out to the end and cracks there.
        lift(0.72);
        for (let i = 0; i < 6; i++) time.after(0.3 + i * 0.085, () => cape.blow(0.16 + i * 0.15, 0.45 + 0.1 * Math.sin(i * 2), 120, i % 2 ? -820 : 980));
      } else boom();
    },
    stroke({ from, to, speed }) {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const far = Math.hypot(dx, dy);
      const strong = clamp(speed / 1300, 0.12, 1);
      const { u, v, off } = cape.under((from.x + to.x) / 2, (from.y + to.y) / 2);
      const near = Math.exp(-((off / 150) ** 2));
      cape.blow(Math.max(0.1, u), v, 44 + 40 * strong, clamp(far * 60, 0, 1500) * (0.4 + 1.1 * strong) * near);
      cape.shove(to.x, to.y, 260, dx * 5 * strong, dy * 8 * strong);
      cape.wind = clamp(cape.wind + far * 0.0021 * strong, 0, 1.15);
    },
    alone(turn) {
      if (busy) return;
      gust(turn === 1 ? 0.85 : 0.7, 1.35);
      cape.shove(s.phone ? s.width * 0.7 : 60, s.phone ? s.height : s.height * 0.9, 420, 0, s.phone ? -160 : -520);
      time.after(0.35, () => cape.blow(0.3, 0.35 + 0.3 * rng(), 130, 760));
      time.after(0.75, () => cape.blow(0.55, 0.6, 120, -620));
    },
    step: (dt) => cape.step(dt),
    draw() {
      const { canvas } = gl;
      const own = { ...about, uFlow: cape.flow, uWind: Math.min(1.2, cape.wind), uTight: cape.tight, uFold: FOLD, uWave: WAVE, uPxl: px };
      gl.activeTexture(gl.TEXTURE0 + WAVE);
      gl.bindTexture(gl.TEXTURE_2D, waves);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ALONG, ACROSS, gl.RED, gl.FLOAT, cape.wave);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE0 + FOLD);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, FOLD_SIZE[0], FOLD_SIZE[1]);
      gl.bindVertexArray(null);
      bind(FOLDS, own);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, folds);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const cone = [wayUp, coneY, coneAt, coneMuch];
      [cape.top, cape.low].forEach((line, e) => line.forEach((v, n) => (away[e][n] = v - home[e][n])));
      const left = clamp((Math.hypot(away[1][2], away[1][3]) - 4) / 14, 0, 1);
      const flare = [still.left + 0.415 * still.width, still.top + 0.605 * still.height];
      bind(ROOM, { ...own, uTear: [tear, tear], uCone: [wayUp, s.height * (s.phone ? 0.62 : 0.24), 0, 0], uLand: [still.left + 0.2 * still.width, still.left + 0.42 * still.width, still.top + still.height * 0.72, 0.4], uHem: hem, uFlare: flare, uLeft: left });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      bind(CAPE, { ...own, uTop: away[0], uLow: away[1], uHem: hem, uLeft: left, uKey: [0.47, 0.71, 0.525] });
      gl.bindVertexArray(net);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      if (cape.wind > 0.08 || ringMuch > 0.002 || coneMuch > 0.002) {
        bind(AIR, { ...own, uRing: [s.phone ? s.width * 0.5 : middle, ground, ringAt, ringMuch], uCone: cone });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    },
  };
}

/** Narrow pages: the still moves aside, his face stays whole. */
export function heBeside(hero: { width: number; height: number }, still: Rect): Move {
  return { left: still.left >= 0 ? still.left : Math.min(0, Math.max(still.left, hero.width - 0.86 * still.width)), top: still.top, scale: 1 };
}

export const RED_CAPE: HostSpec = {
  id: "red-cape",
  picture: "rWmmpaXZPhi3Bw3kTQgSIrc6kCv",
  people: [[0.635, 0.12], [0.67, 0.03], [0.75, -0.01], [0.84, 0.06], [0.855, 0.2], [0.845, 0.32], [0.82, 0.4], [0.87, 0.43], [0.91, 0.62], [0.92, 1], [0.42, 1], [0.43, 0.75], [0.465, 0.52], [0.6, 0.47], [0.645, 0.34]],
  letters: "page",
  alone: [0.4, 23, 34],
  programs: [[SCREEN_VERT, FOLD_FRAG], [SCREEN_VERT, ROOM_FRAG], [CAPE_VERT, CAPE_FRAG], [SCREEN_VERT, AIR_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};
