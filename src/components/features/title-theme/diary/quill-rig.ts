/**
 * The quill's runtime: where it lies, what it follows, and writing its pose
 * to the DOM. The runner feeds it the pointer (layer space) and steps it in
 * its own frame loop; it never reads layout.
 */

import type { BookPlacement, InkTops, Rect } from "./layout";
import { applyQuill, paintQuill, quillLength, quillRest, stepQuill, WRITE_ANGLE, type QuillPose, type QuillSprite } from "./quill";

export interface QuillRig {
  /** After a (re)measure: repaint when the size or pixel ratio changed, find the rest pose. */
  layout(place: BookPlacement, logo: Rect | null, ink: InkTops | null, topMin: number, width: number, dpr: number, busy: boolean): void;
  /** The pointer went down on the book (layer space). */
  press(x: number, y: number): void;
  /** The pointer moved while pressed (layer space). */
  move(x: number, y: number, now: number): void;
  /** Let go: it lifts off the page, hangs a moment, then goes back to lie on the book. */
  release(now: number): void;
  /** One frame; `writing` = the visitor's hand holds it. True while it still moves. */
  step(dt: number, now: number, writing: boolean): boolean;
  /** Straight to its resting place (reduced motion, governor 3, resize). */
  rest(): void;
  pose(): QuillPose;
}

export function createQuillRig(el: HTMLCanvasElement, shadow: HTMLCanvasElement): QuillRig {
  let sprite: QuillSprite | null = null;
  let key = "";
  let restPose: QuillPose | null = null;
  const pose: QuillPose = { x: 0, y: 0, a: 0, lift: 0 };
  const ptr = { x: 0, y: 0, t: 0, vx: 0, vy: 0 };
  let tilt = 0;
  let releasedAt = -1e9;
  let heldSince = -1e9;
  let lastWritten = "";

  function draw(): void {
    if (!sprite) return;
    const sig = `${pose.x.toFixed(1)},${pose.y.toFixed(1)},${pose.a.toFixed(4)},${pose.lift.toFixed(3)}`;
    if (sig === lastWritten) return;
    lastWritten = sig;
    applyQuill(el, shadow, sprite, pose);
  }

  return {
    layout(place, logo, ink, topMin, width, dpr, busy) {
      const L = quillLength(place.g.W);
      const k = `${L}@${dpr}`;
      if (k !== key) {
        key = k;
        sprite = paintQuill(el, shadow, L, dpr);
        lastWritten = "";
      }
      restPose = quillRest(place, logo, ink, L, topMin, width);
      if (!busy) {
        Object.assign(pose, restPose);
        lastWritten = "";
      }
      draw();
    },
    press(x, y) {
      ptr.x = x;
      ptr.y = y;
      ptr.vx = 0;
      ptr.vy = 0;
      ptr.t = performance.now();
      heldSince = ptr.t;
    },
    move(x, y, now) {
      const dt = Math.max(1, now - ptr.t) / 1000;
      ptr.vx += ((x - ptr.x) / dt - ptr.vx) * 0.3;
      ptr.vy += ((y - ptr.y) / dt - ptr.vy) * 0.3;
      ptr.x = x;
      ptr.y = y;
      ptr.t = now;
    },
    release(now) {
      releasedAt = now;
      heldSince = -1e9;
    },
    step(dt, now, writing) {
      if (!restPose || !sprite) return false;
      let target: QuillPose;
      let tight = false;
      if (writing) {
        // The hand turns the quill a little with the stroke: leaning back on a stroke to the right.
        const want = Math.max(-1, Math.min(1, ptr.vx / 900)) * 0.16 + Math.max(-1, Math.min(1, ptr.vy / 1400)) * 0.05;
        tilt += (want - tilt) * (1 - Math.exp(-dt / 0.15));
        ptr.vx *= Math.exp(-dt / 0.12);
        ptr.vy *= Math.exp(-dt / 0.12);
        target = { x: ptr.x, y: ptr.y, a: WRITE_ANGLE + tilt, lift: 0 };
        // A short glide in from where it lay, then it keeps up with the ink.
        tight = now - heldSince > 140;
      } else if (now - releasedAt < 1100) {
        target = { x: ptr.x + 2, y: ptr.y - 3, a: WRITE_ANGLE + tilt * 0.5, lift: 1 };
      } else {
        tilt = 0;
        target = restPose;
      }
      const moving = stepQuill(pose, target, dt, tight);
      draw();
      return moving || writing || now - releasedAt < 1100;
    },
    rest() {
      if (!restPose) return;
      Object.assign(pose, restPose);
      draw();
    },
    pose: () => ({ ...pose }),
  };
}
