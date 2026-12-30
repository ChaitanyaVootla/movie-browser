/** Edge of Tomorrow: the second of the blast stands in the air beside the still's own fires; the hand turns its time and looks round it. */
import { clamp, type Rect } from "../kit";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import type { Move } from "../nailed-door/aside";
import { PEOPLE, PICTURE, placeBlast } from "./layout";
import { PART, throwParts, type Parts } from "./parts";
import { BEACH_FRAG, BLOCK, CLOD_FRAG, CLOD_VERT, CLOUD, DUST_FRAG, GRAIN, NOISE_FRAG, SAND_FRAG, SAND_VERT, SMOKE_FRAG, TITLE_FRAG, TITLE_VERT } from "./shaders";
import { BlastTime, REST, type Shot } from "./time";

const [NOISE, DUST, BEACH, SMOKE, CLOD, SAND, TITLE] = [0, 1, 2, 3, 4, 5, 6];

/** How far it has opened at a time of the blast. */
export const grown = (tau: number) => (tau <= 0 ? 0 : tau < REST ? Math.pow(tau, 0.62) : 1 + 0.16 * (1 - Math.exp(-(tau - REST) * 1.4)));
/** How bright the fire in it is. */
export const glowOf = (shot: Shot) => Math.min(1, shot.tau * 3.2) * Math.exp(-Math.max(0, shot.tau - 0.25) * 0.42) * (1 - clamp(shot.rain * 2, 0, 1));

function build(room: Room): Body {
  const { gl, store, scene, px, rng, bind } = room;
  const s = placeBlast(scene);
  const blast = new BlastTime(s, rng);
  const { still, ink } = s;
  const size = s.phone ? 0.62 * (s.width / 390) : clamp(s.height / 540, 0.8, 1.2);
  const keep: Rect[] = [{ left: ink.left - 6, top: ink.top - 6, width: ink.width + 12, height: ink.height + 12 }, ...s.texts];

  // A block of noise, once.
  const block = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + GRAIN);
  gl.bindTexture(gl.TEXTURE_3D, block);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, BLOCK, BLOCK, BLOCK);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const into = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, into);
  gl.viewport(0, 0, BLOCK, BLOCK);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(null);
  for (let z = 0; z < BLOCK; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, block, 0, z);
    bind(NOISE, { uSlice: z });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // The dust is reckoned in a smaller picture: it has no hard edge.
  const fine = s.phone ? 0.95 : 0.62;
  const [w, h] = [Math.round(s.width * fine), Math.round(s.height * fine)];
  const cloud = store.texture(CLOUD, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null));
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cloud, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const slot = () => {
    const shape = (bytes: number) => {
      const buffer = store.buffer(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW);
      // Two views of it: all, and from the first one before the dust.
      const from = (skip: number) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, PART * 4, skip * PART * 4);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, PART * 4, skip * PART * 4 + 16);
      };
      const array = store.array((attribute) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        attribute(0, 4, PART, 0, 1);
        attribute(1, 4, PART, 4, 1);
      });
      return { buffer, array, from };
    };
    return { of: -1, reach: 0, parts: null as Parts | null, clods: shape(200 * PART * 4), sand: shape(1200 * PART * 4) };
  };
  const slots = [slot(), slot()];
  const fill = (i: number, shot: Shot) => {
    const to = slots[i];
    if (to.of !== shot.throw) {
      to.of = shot.throw;
      const parts = throwParts(shot.throw, shot, s.reach, size, keep, s.phone);
      to.parts = parts;
      gl.bindBuffer(gl.ARRAY_BUFFER, to.clods.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, parts.clods);
      gl.bindBuffer(gl.ARRAY_BUFFER, to.sand.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, parts.sand);
    }
    return to;
  };
  // The eye goes round it a little with the hand.
  const look = [0, 0];
  const to = [0, 0];
  let clock = 0;
  const lookTo = (x: number, y: number) => {
    to[0] = clamp((x - s.foot.x) / s.width, -0.6, 0.6) * 0.62;
    to[1] = clamp((y - s.height * 0.5) / s.height, -0.5, 0.5) * 0.2;
  };

  return {
    click: (go, x) => blast.click(go, x),
    stroke(step) {
      lookTo(step.to.x, step.to.y);
      blast.stroke(step);
    },
    hover(p) {
      lookTo(p.x, p.y);
      return blast.hover(p) || Math.abs(to[0] - look[0]) + Math.abs(to[1] - look[1]) > 0.004;
    },
    alone: (turn) => blast.alone(turn),
    step(dt) {
      clock += dt;
      let moving = blast.step(dt, clock);
      for (const i of [0, 1]) {
        const d = to[i] - look[i];
        if (Math.abs(d) > 0.0015) {
          look[i] += d * (1 - Math.exp(-dt * 6));
          moving = true;
        }
      }
      return moving;
    },
    draw() {
      const shots = blast.shots.map((shot, i) => ({ shot, i })).filter(({ shot }) => shot.tau > 0.012);
      const main = shots.reduce<Shot | null>((a, { shot }) => (!a || glowOf(shot) * shot.reach > glowOf(a) * a.reach ? shot : a), null);
      const fire = main ? [main.x, main.y - main.reach * 0.2 * grown(main.tau), main.reach, glowOf(main) * grown(main.tau)] : [s.foot.x, s.foot.y, s.reach, 0];
      const own = {
        uPxl: px, uPx2: fine, uLook: look, uFire: fire, uHorizon: s.horizon, uRate: blast.rate, uGrain: GRAIN, uCloud: CLOUD, uSteps: s.phone ? 50 : 60,
        uLand: s.phone ? [0, 0, still.top + still.height * 0.66, still.top + still.height * 0.9] : [still.left + still.width * 0.12, still.left + still.width * 0.36, 0, 0],
      };
      const of = (shot: Shot) => ({ ...own, uBlast: [shot.x, shot.y, shot.reach, grown(shot.tau)], uWhen: [shot.tau, shot.rain, shot.near, shot.throw % 977] });
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0 + CLOUD);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, into);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(null);
      for (const { shot } of shots) {
        bind(DUST, of(shot));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0 + CLOUD);
      gl.bindTexture(gl.TEXTURE_2D, cloud);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      bind(BEACH, own);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const clods = (front: boolean) => {
        for (const { shot, i } of shots) {
          const { parts, clods: c } = fill(i, shot);
          if (!parts) continue;
          bind(CLOD, of(shot));
          gl.bindVertexArray(c.array);
          c.from(front ? parts.behind : 0);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, front ? parts.clods.length / PART - parts.behind : parts.behind);
        }
        gl.bindVertexArray(null);
      };
      clods(false);
      bind(SMOKE, own);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (const { shot, i } of shots) {
        const { parts, sand } = fill(i, shot);
        bind(SAND, of(shot));
        gl.bindVertexArray(sand.array);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, (parts?.sand.length ?? 0) / PART);
      }
      gl.bindVertexArray(null);
      bind(TITLE, own);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      clods(true);
    },
  };
}

/** Tablets: both faces stand right of the title and above it. */
export function theyBeside(hero: { width: number; height: number }, still: Rect, titleRight: number): Move {
  if (still.left >= 0) return { left: still.left, top: still.top, scale: 1 };
  // Her hair begins at .445 of the still, his face ends at .735: that much has to fit beside the title.
  const scale = clamp((hero.width - titleRight - 10) / (0.29 * still.width), 0.78, 1);
  return { left: hero.width - 0.735 * still.width * scale, top: still.top, scale };
}

export const REWIND_BLAST: HostSpec = {
  id: "rewind-blast",
  picture: PICTURE,
  people: PEOPLE,
  letters: "mine",
  alone: [0.4, 21, 32], // its own movement takes about 3 s, then at least 15 s of rest
  programs: [[SCREEN_VERT, NOISE_FRAG], [SCREEN_VERT, DUST_FRAG], [SCREEN_VERT, BEACH_FRAG], [SCREEN_VERT, SMOKE_FRAG], [CLOD_VERT, CLOD_FRAG], [SAND_VERT, SAND_FRAG], [TITLE_VERT, TITLE_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};
