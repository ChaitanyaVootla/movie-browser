/**
 * One card element on the page: its two canvas sides, the light overlays and
 * the edge hairlines, and the writes that put a pose on screen. Every write is
 * skipped when the value has not changed, so a frame touches only what moved.
 */

import { cssTransform, lightFor, rotation, type Pose } from "./pose";

export interface CardView {
  root: HTMLElement;
  face: HTMLCanvasElement;
  back: HTMLCanvasElement;
  shade: [HTMLElement, HTMLElement];
  glint: [HTMLElement, HTMLElement];
  edges: HTMLElement[];
  last: { transform: string; shade: string; glint: string; edge: string; visible: boolean; side: number };
}

export function viewOf(root: HTMLElement): CardView | null {
  const sides = root.querySelectorAll<HTMLElement>("[data-side]");
  const face = sides[0]?.querySelector("canvas");
  const back = sides[1]?.querySelector("canvas");
  const shade = [sides[0]?.querySelector<HTMLElement>("[data-shade]"), sides[1]?.querySelector<HTMLElement>("[data-shade]")];
  const glint = [sides[0]?.querySelector<HTMLElement>("[data-glint]"), sides[1]?.querySelector<HTMLElement>("[data-glint]")];
  const edges = Array.from(root.querySelectorAll<HTMLElement>("[data-edge]"));
  if (!face || !back || !shade[0] || !shade[1] || !glint[0] || !glint[1] || edges.length !== 2) return null;
  return {
    root,
    face,
    back,
    shade: [shade[0], shade[1]],
    glint: [glint[0], glint[1]],
    edges,
    last: { transform: "", shade: "", glint: "", edge: "", visible: false, side: -1 },
  };
}

export function sizeView(v: CardView, W: number, L: number): void {
  v.root.style.width = `${W}px`;
  v.root.style.height = `${L}px`;
  v.edges[0].style.top = "0px";
  v.edges[1].style.top = `${L}px`;
}

/** Copies the art onto a card's two canvases (a fresh, unburnt card). */
export function dress(v: CardView, faceArt: HTMLCanvasElement, backArt: HTMLCanvasElement, W: number, L: number): void {
  for (const [dst, src] of [
    [v.face, faceArt],
    [v.back, backArt],
  ] as const) {
    dst.width = src.width;
    dst.height = src.height;
    dst.style.width = `${W}px`;
    dst.style.height = `${L}px`;
    const ctx = dst.getContext("2d");
    ctx?.clearRect(0, 0, dst.width, dst.height);
    ctx?.drawImage(src, 0, 0);
  }
}

/**
 * Puts a pose on screen. `warm` is the fire's light (0..1), `flash` a burst of
 * light on the side that shows; `unlit` drops the overlays (while it burns they
 * would cover the holes).
 */
export function showPose(v: CardView, pose: Pose, W: number, L: number, warm = 0, unlit = false, flash = 0): void {
  if (!v.last.visible) {
    v.root.style.visibility = "visible";
    v.last.visible = true;
  }
  const edge = unlit ? "0" : "1";
  if (edge !== v.last.edge) {
    v.last.edge = edge;
    for (const e of v.edges) e.style.opacity = edge;
  }
  const transform = cssTransform(pose, W, L);
  if (transform !== v.last.transform) v.root.style.transform = v.last.transform = transform;
  const light = lightFor(rotation(pose));
  const side = light.face ? 0 : 1;
  if (side !== v.last.side) {
    v.shade[1 - side].style.opacity = "0";
    v.glint[1 - side].style.opacity = "0";
    v.last.side = side;
    v.last.shade = v.last.glint = "";
  }
  const shade = unlit ? "0" : Math.max(0, light.shade - warm * 0.25 - flash * 0.3).toFixed(2);
  if (shade !== v.last.shade) v.shade[side].style.opacity = v.last.shade = shade;
  const glint = unlit ? "0" : Math.min(1, light.glint + warm * 0.35 + flash * 0.75).toFixed(2);
  if (glint !== v.last.glint) v.glint[side].style.opacity = v.last.glint = glint;
}

export function hideView(v: CardView): void {
  if (!v.last.visible) return;
  v.root.style.visibility = "hidden";
  v.last.visible = false;
}
