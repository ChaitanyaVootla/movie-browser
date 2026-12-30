/** Where everything is: the way of the chain through the letters, the stake in the still's grass, and what is left alone. Pure. */
import { clamp, lerp, smoothstep, type Rect } from "../kit";
import type { LetterBox, LogoLetters } from "./letters";
import { BAR, BOW, PITCH, STAKE } from "./meshes";
import type { IronChainParams } from "./params";
import { atDepth, crestY, crestZ, groundY, onScreen, type V, type View } from "./view";

/** Measured on the page, layer px. */
export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  /** Where the logo's image is drawn. */
  logo: Rect;
  still: [number, number, number, number];
  /** The words under the title end here (right, top). */
  words: [number, number];
}

/** What holds the far end: a stake right of the title; a stake on the hill above it (phones); or something out of sight above the picture. */
export type Hold = "stake" | "hill" | "sky";

export interface LetterRest {
  box: LetterBox;
  /** Layer px. */
  rect: Rect;
  /** Its turn on the chain's way, 0 = where the chain leaves the title; -1 = a small letter, not bound. */
  order: number;
}
export interface Path {
  points: V[];
  /** Way to each point. */
  at: number[];
  length: number;
}
export interface Layout {
  view: View;
  /** Outer length of a link, px at z = 0; everything else scales with it. */
  link: number;
  shackle: number;
  stake: number;
  /** 1 = the chain leaves the title to the right, -1 to the left. */
  side: 1 | -1;
  hold: Hold;
  /** From the shackle's pin to where it leaves the last letter (and one straight bit beyond). */
  path: Path;
  /** Place of node i on the path; nodes past the last of these hang free. */
  stops: number[];
  /** Links between the title and the stake. */
  free: number;
  /** Middle of the stake's eye, its foot, the way the eye faces. */
  eye: V;
  foot: V;
  stakeUp: V;
  stakeFace: V;
  /** Where the last link hangs in the eye. */
  ring: V;
  letters: LetterRest[];
  /** Loose iron stays right of this (it must not lie on the words) wherever it is lower than `text`. */
  wall: number;
  text: number;
  /** Where broken iron comes down, x, and how much further right near to us; `low`: in the corner beside the words, below the men's feet. */
  yard: { from: number; to: number; more: number; low: boolean };
  /** How near to us loose iron may come to rest, z. */
  near: number;
  /** The title's tall letters: top, height. */
  band: [number, number];
}

/** The men of this still, and the muzzle of the left one's pistol: shares of the picture. */
export const MEN: [number, number] = [0.625, 0.832];
export const MUZZLE: [number, number] = [0.643, 0.503];
/** Chain between title and stake, against the straight way: this is the sag. */
export const SAG = 1.038;

export function pathAt(path: Path, s: number): V {
  const { points, at } = path;
  const n = points.length;
  let i = 1;
  if (s > 0) {
    let [lo, hi] = [1, n - 1];
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (at[m] < s) lo = m + 1;
      else hi = m;
    }
    i = lo;
  }
  const [a, b] = [points[i - 1], points[i]];
  const t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) };
}

export function makePath(points: V[]): Path {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y, points[i].z - points[i - 1].z));
  return { points, at, length: at[at.length - 1] };
}

/** The first stroke of a letter met from one side in a band of rows, logo px. */
export function firstStroke(l: Pick<LogoLetters, "who" | "w" | "h">, id: number, y0: number, y1: number, from: 1 | -1): [number, number] | null {
  let [a, b, rows] = [0, 0, 0];
  for (let y = Math.max(0, Math.round(y0)); y < Math.min(l.h, Math.round(y1)); y++) {
    let x = from > 0 ? 0 : l.w - 1;
    while (x >= 0 && x < l.w && l.who[y * l.w + x] !== id) x += from;
    if (x < 0 || x >= l.w) continue;
    const start = x;
    while (x >= 0 && x < l.w && l.who[y * l.w + x] === id) x += from;
    a += start;
    b += x;
    rows++;
  }
  return rows ? [a / rows, b / rows] : null;
}

export function chainLayout(hero: Hero, p: IronChainParams, logo: LogoLetters | null): Layout | null {
  const { still, logo: ink } = hero;
  const sx = ink.width / (logo?.w ?? 1);
  const sy = ink.height / (logo?.h ?? 1);
  const letters: LetterRest[] = (logo?.boxes ?? []).map((box) => ({
    box,
    rect: { left: ink.left + box.x0 * sx, top: ink.top + box.y0 * sy, width: (box.x1 - box.x0) * sx, height: (box.y1 - box.y0) * sy },
    order: -1,
  }));
  const tall = letters.filter((l) => l.box.tall).sort((a, b) => a.rect.left - b.rect.left);
  const top = tall.length ? Math.min(...tall.map((l) => l.rect.top)) : ink.top;
  const bandH = tall.length ? Math.max(...tall.map((l) => l.rect.top + l.rect.height)) - top : ink.height;
  const left = tall[0]?.rect.left ?? ink.left;
  const right = tall.length ? tall[tall.length - 1].rect.left + tall[tall.length - 1].rect.width : ink.left + ink.width;
  const [px, , pw, ph] = still;
  const menLeft = px + MEN[0] * pw;
  // Beside the men where a stake clears them and the words; where the picture is above the title (phones), on its hill; else from above.
  const crest = still[1] + p.horizon * ph;
  const size = clamp(bandH * 0.385 * p.size, 24, 84);
  // Its ring leans half a hand to the right of its foot.
  const [lo, hi] = [Math.max(right + size * 0.8, crest > hero.words[1] + 8 ? hero.words[0] + size * 0.55 : 0), menLeft - size * 0.8];
  const hold: Hold = crest < top ? "hill" : hi >= lo ? "stake" : "sky";
  const side: 1 | -1 = hold === "stake" ? 1 : -1;
  const view: View = {
    width: hero.width,
    height: hero.height,
    eye: [side > 0 ? (right + menLeft) / 2 : hero.width / 2, still[1] + (p.horizon - 0.12) * ph, 2.4 * ph],
    still,
    crest: p.horizon,
    men: [MEN[0], MEN[1]],
    sky: [px + 0.72 * pw, still[1] + 0.3 * ph, -0.5 * ph],
    title: side > 0 ? [right - bandH * 0.3, right + bandH * 0.9] : [-2, -1],
  };
  let link = hold === "hill" ? clamp(bandH * 0.4 * p.size, 24, 60) : size;
  const back = crestZ(view);

  // The stake.
  const ground = groundY(view, back);
  const seenX = side > 0 ? clamp(Math.min(right + (menLeft - right) * 0.66, right + 480), lo, hi) : Math.max(link * 1.5, left * 0.5);
  const stake = link * (side > 0 ? 1.2 : 1.1);
  const lean = 0.13 * side;
  const stakeUp: V = { x: Math.sin(lean), y: -Math.cos(lean), z: 0 };
  const foot = { ...atDepth(view, seenX, crestY(view), back), y: ground + stake * 0.06 };
  let eye: V = { x: foot.x + stakeUp.x * STAKE.eye * stake, y: foot.y + stakeUp.y * STAKE.eye * stake, z: back };
  const turn = 0.72 * side;
  const stakeFace: V = { x: Math.sin(turn), y: 0, z: Math.cos(turn) };

  // The way through the letters: in front of one, behind the next, from the shackle to the letter it leaves from.
  const way = side > 0 ? tall.slice() : tall.slice().reverse();
  way.forEach((l, i) => (l.order = way.length - 1 - i));
  const [from, to] = side > 0 ? [0.4, 0.46] : [0.6, 0.34];
  const [xa, xb] = side > 0 ? [left, right] : [right, left];
  const height = (x: number) => top + bandH * lerp(from, to, clamp((x - xa) / (xb - xa), 0, 1));
  const first = way[0];
  const stroke = first && logo ? firstStroke(logo, first.box.who, (height(xa) - ink.top) / sy - logo.h * 0.05, (height(xa) - ink.top) / sy + logo.h * 0.05, side) : null;
  const strokeX = stroke ? stroke.map((x) => ink.left + x * sx) : [xa, xa + side * link * 0.7];
  const shackle = Math.max(link * 1.12, (Math.abs(strokeX[1] - strokeX[0]) + link * 0.26) / BOW.length);
  const start = strokeX[0] - side * link * 0.1;
  const deep = link * 0.33;
  const depth = (x: number) => {
    let z = deep;
    for (const l of way) {
      const [a, b] = [l.rect.left, l.rect.left + l.rect.width];
      const last = l.order === 0;
      if ((x < a && !(last && side < 0)) || (x > b && !(last && side > 0))) continue;
      const sign = l.order % 2 ? -1 : 1;
      const edge = last ? Math.abs(x - (side > 0 ? a : b)) : Math.min(x - a, b - x);
      z = sign * deep * smoothstep(-link * 0.12, link * 0.3, edge);
      if (l.order % 2 === 0) z = Math.max(z, 0);
      break;
    }
    return z;
  };
  const points: V[] = [];
  // From above: over the last letter's face and up across its top.
  const sky = hold === "sky" ? (way[way.length - 1]?.rect ?? { left, top, width: link, height: bandH }) : null;
  const reach = sky ? start - (sky.left + sky.width * 0.8) : Math.abs(xb - start) + link * 0.1;
  for (let d = 0; d <= reach; d += 2) {
    const x = start + side * d;
    points.push({ x, y: height(x), z: d < shackle * BOW.length ? 0 : depth(x) });
  }
  // Ease the kinks a letter's edge leaves.
  for (let k = 0; k < 10; k++) for (let i = 1; i < points.length - 1; i++) points[i].z = (points[i - 1].z + 2 * points[i].z + points[i + 1].z) / 4;
  if (sky) {
    const a = points[points.length - 1];
    const up = { x: sky.left + sky.width * 0.42, y: top - link * 0.3 };
    for (let k = 1; k <= 40; k++) {
      const [t, u] = [k / 40, 1 - k / 40];
      points.push({ x: a.x * u * u + 2 * up.x * u * t + up.x * t * t, y: a.y * u * u + 2 * a.y * u * t + up.y * t * t, z: lerp(a.z, deep, smoothstep(0, 0.5, t)) });
    }
  }
  const end = points[points.length - 1];
  if (sky) eye = { x: Math.max(link * 0.6, end.x - Math.max(0, end.y) * 0.1), y: -1.4 * link, z: deep };
  const toRing = Math.hypot(eye.x - end.x, eye.y - end.y, eye.z - end.z) || 1;
  const beyond = Math.max(link * 2, 10);
  points.push({ x: end.x + ((eye.x - end.x) / toRing) * beyond, y: end.y + ((eye.y - end.y) / toRing) * beyond + (sky ? 0 : link * 0.25), z: end.z + ((eye.z - end.z) / toRing) * beyond });
  const path = makePath(points);
  const edge = path.at[points.length - 2];

  // Which way the chain pulls in the eye, inside the eye's plane.
  const pull = { x: end.x - eye.x, y: end.y - eye.y, z: end.z - eye.z };
  const off = pull.x * stakeFace.x + pull.y * stakeFace.y + pull.z * stakeFace.z;
  const flat = { x: pull.x - stakeFace.x * off, y: pull.y - stakeFace.y * off, z: pull.z - stakeFace.z * off };
  const fl = Math.hypot(flat.x, flat.y, flat.z) || 1;
  const hook = (STAKE.ring - STAKE.bar) * stake;
  const ring: V = sky ? eye : { x: eye.x + (flat.x / fl) * hook, y: eye.y + (flat.y / fl) * hook, z: eye.z + (flat.z / fl) * hook };

  // Whole links only: their size gives way a little so that the sag comes out as meant.
  let stops: number[] = [];
  let free = 1;
  for (let k = 0; k < 4; k++) {
    const pitch = link * PITCH;
    const bow = shackle * (BOW.length - 0.02);
    const woven = Math.max(1, Math.ceil((edge - bow) / pitch));
    stops = [0, ...Array.from({ length: woven + 1 }, (_, i) => bow + i * pitch)];
    const last = pathAt(path, stops[stops.length - 1]);
    const span = Math.hypot(ring.x - last.x, ring.y - last.y, ring.z - last.z);
    free = Math.max(2, Math.round((span * SAG) / pitch));
    if (k < 3) link *= clamp((span * SAG) / (free * pitch), 0.94, 1.06);
  }
  // On the crest left of the men; with no room there, in the corner beside the words.
  const low = hold === "sky" || (hold === "stake" && menLeft - hero.words[0] < link * 5.1);
  const wall = hold === "hill" ? 0 : hero.words[0] + link * (low ? 1 : 0.6);
  const yard = hold === "hill" ? { from: link * 1.4, to: menLeft - link * 1.6, more: 0, low } : low ? { from: wall - link, to: lerp(wall, hero.width, 0.55), more: 0, low } : { from: wall + link * 0.8, to: menLeft - link * 1.3, more: (hero.width - link * 0.7 - menLeft) * 0.62, low };
  // On phones the words are below the picture: loose iron stays up in its grass.
  const room = hold === "hill" ? 0.42 : 0.95;
  return {
    view,
    link,
    shackle,
    stake,
    side,
    hold,
    path,
    stops,
    free,
    eye,
    foot,
    stakeUp,
    stakeFace,
    ring,
    letters,
    wall,
    text: hold === "hill" ? Infinity : hero.words[1],
    yard,
    near: back + room * ph,
    band: [top, bandH],
  };
}

/** The chain's box at rest (layer px), for the review tools. */
export function restBox(l: Layout): Rect {
  const a = pathAt(l.path, 0);
  const e = onScreen(l.view, l.eye);
  const pad = l.link * 0.5;
  const [x0, x1] = [Math.min(a.x, e.x) - pad, Math.max(a.x, e.x) + pad];
  const [y0, y1] = l.hold === "sky" ? [0, l.band[0] + l.band[1]] : [Math.min(a.y, e.y) - pad, Math.max(a.y, crestY(l.view)) + pad * 0.3];
  return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
}
/** Clear space round a bar, px. */
export const barOf = (l: Layout): number => (l.link * BAR) / 2;
