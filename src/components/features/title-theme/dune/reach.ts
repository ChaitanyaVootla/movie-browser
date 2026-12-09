/**
 * Small geometry for the sand runner: is a point near a box, does a blast ring
 * reach a box; and the frame-time governor's level.
 */

import type { Box } from "./logo-sand";

/** The shortest way from a point to a box. */
function distanceTo(box: Box, x: number, y: number): number {
  const dx = x < box.left ? box.left - x : x > box.left + box.width ? x - box.left - box.width : 0;
  const dy = y < box.top ? box.top - y : y > box.top + box.height ? y - box.top - box.height : 0;
  return Math.hypot(dx, dy);
}

/** A ring (or a thump: `inner` 0) reaches into the box this frame. */
export function reaches(box: Box | null, x: number, y: number, inner: number, outer: number): boolean {
  if (!box) return false;
  if (distanceTo(box, x, y) > outer) return false;
  const far = Math.hypot(
    Math.max(Math.abs(x - box.left), Math.abs(x - box.left - box.width)),
    Math.max(Math.abs(y - box.top), Math.abs(y - box.top - box.height))
  );
  return far >= inner;
}

export function fxLevel(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function near(box: Box | null, x: number, y: number, margin: number): boolean {
  return (
    !!box &&
    x > box.left - margin &&
    x < box.left + box.width + margin &&
    y > box.top - margin &&
    y < box.top + box.height + margin
  );
}
