import type { MultiPolygon, Polygon, Position } from "geojson";

/*
 * SPIKE: fast orthographic drawing for the year-in-review globe.
 *
 * d3-geo's geoPath runs every vertex through a spherical rotate, clip and
 * resample pipeline with about ten trig calls each. Measured on this map
 * (44k vertices) that was 17 to 24 ms per frame on a desktop, before the canvas
 * did any work. Here every vertex is stored once as a unit vector, and a frame
 * is one 3x3 matrix product per vertex. It is the same projection as
 * `geoOrthographic().rotate([lambda, phi, 0])`; globe-raster.test.ts checks it
 * against d3 point by point and pixel by pixel. d3 still does the inverse
 * projection and the hit tests.
 *
 * Limb handling: a ring that crosses the horizon is closed along the limb. Far
 * side vertices are pushed out to the limb at their own bearing, which sweeps
 * the right arc as long as the ring does not contain the point opposite the
 * viewer. No country is partly visible while it does (that needs a landmass
 * more than 90 degrees across from an inside point), and rings entirely on the
 * far side are skipped.
 */

export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
}

/** Rings or lines as unit vectors, with a bounding cap per part for culling. */
export interface PackedShape {
  /** x, y, z per vertex. */
  xyz: Float64Array;
  /** First vertex of each part, plus one final entry (the vertex count). */
  starts: Uint32Array;
  /** Per part: cap centre x, y, z and the sine of its angular radius. */
  caps: Float64Array;
}

export interface GlobeView {
  /** Rows: depth (toward the viewer), screen x, screen y (up). */
  m: Float64Array;
  cx: number;
  cy: number;
  r: number;
}

const RAD = Math.PI / 180;
const CAP_SLACK = 1e-6;
/** Largest step along the limb, in radians, when closing a ring behind the horizon. */
const LIMB_STEP = 0.07;

export function createView(): GlobeView {
  return { m: new Float64Array(9), cx: 0, cy: 0, r: 1 };
}

/** Same convention as d3: `rotate([lambda, phi, 0])` puts (-lambda, -phi) at the centre. */
export function setView(
  view: GlobeView,
  lambda: number,
  phi: number,
  cx: number,
  cy: number,
  r: number
): void {
  const cl = Math.cos(lambda * RAD);
  const sl = Math.sin(lambda * RAD);
  const cp = Math.cos(phi * RAD);
  const sp = Math.sin(phi * RAD);
  const m = view.m;
  m[0] = cl * cp;
  m[1] = -sl * cp;
  m[2] = -sp;
  m[3] = sl;
  m[4] = cl;
  m[5] = 0;
  m[6] = cl * sp;
  m[7] = -sl * sp;
  m[8] = cp;
  view.cx = cx;
  view.cy = cy;
  view.r = r;
}

/** Screen position of a [lon, lat] point, or null when it is on the far side. */
export function projectPoint(view: GlobeView, lon: number, lat: number): [number, number] | null {
  const cosLat = Math.cos(lat * RAD);
  const x = cosLat * Math.cos(lon * RAD);
  const y = cosLat * Math.sin(lon * RAD);
  const z = Math.sin(lat * RAD);
  const m = view.m;
  if (m[0] * x + m[1] * y + m[2] * z <= 0) return null;
  return [
    view.cx + view.r * (m[3] * x + m[4] * y + m[5] * z),
    view.cy - view.r * (m[6] * x + m[7] * y + m[8] * z),
  ];
}

function pack(parts: Position[][]): PackedShape {
  const usable = parts.filter((part) => part.length >= 2);
  const total = usable.reduce((sum, part) => sum + part.length, 0);
  const xyz = new Float64Array(total * 3);
  const starts = new Uint32Array(usable.length + 1);
  const caps = new Float64Array(usable.length * 4);

  let vertex = 0;
  usable.forEach((part, index) => {
    starts[index] = vertex;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    const first = vertex;
    for (const position of part) {
      const lon = (position[0] ?? 0) * RAD;
      const lat = (position[1] ?? 0) * RAD;
      const cosLat = Math.cos(lat);
      const x = cosLat * Math.cos(lon);
      const y = cosLat * Math.sin(lon);
      const z = Math.sin(lat);
      xyz[vertex * 3] = x;
      xyz[vertex * 3 + 1] = y;
      xyz[vertex * 3 + 2] = z;
      sx += x;
      sy += y;
      sz += z;
      vertex += 1;
    }
    // Cap: the mean direction, and the widest angle from it to any vertex.
    const length = Math.hypot(sx, sy, sz);
    let sinReach = 1; // "no usable cap": never culled, never fast-pathed
    if (length > 1e-9) {
      sx /= length;
      sy /= length;
      sz /= length;
      let minDot = 1;
      for (let i = first; i < vertex; i++) {
        const dot = xyz[i * 3] * sx + xyz[i * 3 + 1] * sy + xyz[i * 3 + 2] * sz;
        if (dot < minDot) minDot = dot;
      }
      if (minDot > 0) sinReach = Math.sqrt(Math.max(0, 1 - minDot * minDot));
    }
    caps[index * 4] = sx;
    caps[index * 4 + 1] = sy;
    caps[index * 4 + 2] = sz;
    caps[index * 4 + 3] = sinReach;
  });
  starts[usable.length] = vertex;
  return { xyz, starts, caps };
}

/** Every ring (outer and holes) of the given polygons, for an even-odd fill. */
export function packPolygons(geometries: (Polygon | MultiPolygon)[]): PackedShape {
  const rings: Position[][] = [];
  for (const geometry of geometries) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    for (const polygon of polygons) rings.push(...polygon);
  }
  return pack(rings);
}

export function packLines(lines: Position[][]): PackedShape {
  return pack(lines);
}

let scratch = new Float64Array(3 * 2048);

function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * Trace closed rings for `fill("evenodd")`. Returns how many rings were drawn.
 * The caller owns beginPath() and fill().
 */
export function traceFill(shape: PackedShape, view: GlobeView, sink: PathSink): number {
  const { xyz, starts, caps } = shape;
  const { m, cx, cy, r } = view;
  let drawn = 0;

  for (let part = 0; part + 1 < starts.length; part++) {
    const from = starts[part];
    const to = starts[part + 1];
    const cap = part * 4;
    const capDepth = m[0] * caps[cap] + m[1] * caps[cap + 1] + m[2] * caps[cap + 2];
    const sinReach = caps[cap + 3];
    if (capDepth <= -sinReach - CAP_SLACK) continue; // wholly on the far side

    if (capDepth >= sinReach + CAP_SLACK) {
      // Wholly on the near side: no clipping to think about.
      for (let i = from; i < to; i++) {
        const x = xyz[i * 3];
        const y = xyz[i * 3 + 1];
        const z = xyz[i * 3 + 2];
        const px = cx + r * (m[3] * x + m[4] * y + m[5] * z);
        const py = cy - r * (m[6] * x + m[7] * y + m[8] * z);
        if (i === from) sink.moveTo(px, py);
        else sink.lineTo(px, py);
      }
      sink.closePath();
      drawn += 1;
      continue;
    }

    // Straddles the limb (or might): project into scratch as [X, Y, depth].
    const count = to - from;
    if (scratch.length < count * 3) scratch = new Float64Array(count * 3 * 2);
    let anyVisible = false;
    for (let i = 0; i < count; i++) {
      const v = (from + i) * 3;
      const x = xyz[v];
      const y = xyz[v + 1];
      const z = xyz[v + 2];
      const depth = m[0] * x + m[1] * y + m[2] * z;
      scratch[i * 3] = m[3] * x + m[4] * y + m[5] * z;
      scratch[i * 3 + 1] = m[6] * x + m[7] * y + m[8] * z;
      scratch[i * 3 + 2] = depth;
      if (depth > 0) anyVisible = true;
    }
    if (!anyVisible) continue;

    let started = false;
    /** Bearing of the last point if it was put on the limb, else NaN. */
    let limbAngle = Number.NaN;
    const emit = (ux: number, uy: number) => {
      const px = cx + r * ux;
      const py = cy - r * uy;
      if (started) sink.lineTo(px, py);
      else sink.moveTo(px, py);
      started = true;
    };
    const limbTo = (angle: number) => {
      if (Number.isNaN(limbAngle)) {
        emit(Math.cos(angle), Math.sin(angle));
      } else {
        // Walk the limb the short way; a chord would cut across the disc.
        const delta = wrapAngle(angle - limbAngle);
        const steps = Math.max(1, Math.ceil(Math.abs(delta) / LIMB_STEP));
        for (let k = 1; k <= steps; k++) {
          const a = limbAngle + (delta * k) / steps;
          emit(Math.cos(a), Math.sin(a));
        }
      }
      limbAngle = angle;
    };

    // A ring repeats its first vertex at the end, so stop one short.
    const last = count - 1;
    for (let i = 0; i < last; i++) {
      const ux = scratch[i * 3];
      const uy = scratch[i * 3 + 1];
      const depth = scratch[i * 3 + 2];
      if (depth > 0) {
        emit(ux, uy);
        limbAngle = Number.NaN;
      } else {
        limbTo(Math.atan2(uy, ux));
      }

      const nx = scratch[(i + 1) * 3];
      const ny = scratch[(i + 1) * 3 + 1];
      const nextDepth = scratch[(i + 1) * 3 + 2];
      if (depth > 0 !== nextDepth > 0) {
        // Where the edge meets the horizon, along its chord.
        const t = depth / (depth - nextDepth);
        const angle = Math.atan2(uy + t * (ny - uy), ux + t * (nx - ux));
        if (depth > 0) {
          emit(Math.cos(angle), Math.sin(angle));
          limbAngle = angle;
        } else {
          limbTo(angle);
          limbAngle = Number.NaN;
        }
      }
    }
    // Ended behind the horizon: finish the arc back to where the ring began.
    if (!Number.isNaN(limbAngle) && scratch[2] <= 0) {
      limbTo(Math.atan2(scratch[1], scratch[0]));
    }
    sink.closePath();
    drawn += 1;
  }
  return drawn;
}

/**
 * Trace the near-side portion of lines (or ring outlines) for `stroke()`.
 * The caller owns beginPath() and stroke().
 */
export function traceStroke(shape: PackedShape, view: GlobeView, sink: PathSink): void {
  const { xyz, starts, caps } = shape;
  const { m, cx, cy, r } = view;

  for (let part = 0; part + 1 < starts.length; part++) {
    const from = starts[part];
    const to = starts[part + 1];
    const cap = part * 4;
    const capDepth = m[0] * caps[cap] + m[1] * caps[cap + 1] + m[2] * caps[cap + 2];
    const sinReach = caps[cap + 3];
    if (capDepth <= -sinReach - CAP_SLACK) continue;

    let penDown = false;
    let prevX = 0;
    let prevY = 0;
    let prevDepth = 0;
    for (let i = from; i < to; i++) {
      const x = xyz[i * 3];
      const y = xyz[i * 3 + 1];
      const z = xyz[i * 3 + 2];
      const depth = m[0] * x + m[1] * y + m[2] * z;
      const ux = m[3] * x + m[4] * y + m[5] * z;
      const uy = m[6] * x + m[7] * y + m[8] * z;

      if (i > from && depth > 0 !== prevDepth > 0) {
        const t = prevDepth / (prevDepth - depth);
        const hx = prevX + t * (ux - prevX);
        const hy = prevY + t * (uy - prevY);
        const scale = 1 / Math.max(1e-9, Math.hypot(hx, hy));
        const px = cx + r * hx * scale;
        const py = cy - r * hy * scale;
        if (penDown) sink.lineTo(px, py);
        else sink.moveTo(px, py);
        penDown = depth > 0;
      }
      if (depth > 0) {
        const px = cx + r * ux;
        const py = cy - r * uy;
        if (penDown) sink.lineTo(px, py);
        else sink.moveTo(px, py);
        penDown = true;
      } else {
        penDown = false;
      }
      prevX = ux;
      prevY = uy;
      prevDepth = depth;
    }
  }
}
