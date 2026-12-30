/** The Niffler between his two worlds: in the case he is measured from its rim, outside from the ground under him. Pure. */
import { onBox, type CaseFrame } from "./case-pose";
import { HALF, RIM } from "./case-shape";
import { CARRIAGE, type Niffler } from "./niffler";
import { add, headed, mul, sub, type V3 } from "./vec";

const pelvis = (n: Niffler, way: number): V3 => add(n.at, mul(headed(way, [n.now.f.x, n.now.y.x, n.now.s.x]), n.size));
const put = (n: Niffler, v: V3) => (["f", "y", "s"] as const).forEach((k, i) => (n.now[k].x = v[i]));

/** From the rim to the open: his body stays where it is, only what it is measured from changes. */
export function leaveCase(n: Niffler): void {
  const p = pelvis(n, n.yaw);
  const { f, y } = CARRIAGE.run;
  put(n, [f, y, 0]);
  n.at = sub(p, mul(headed(n.yaw + n.now.yaw.x, [f, y, 0]), n.size));
  n.place = "ground";
}
export function enterCase(n: Niffler, box: CaseFrame): void {
  const p = pelvis(n, n.yaw + n.now.yaw.x);
  n.leap = null;
  n.place = "case";
  n.rimX = -0.8;
  n.at = onBox(box, [n.rimX, RIM, HALF.z]);
  put(n, mul(headed(-n.yaw, sub(p, n.at)), 1 / n.size));
}
/** A leap from one ground to another. */
export function bridge(n: Niffler, to: V3, size: number, takes: number, high: number): void {
  n.leap = { from: [...n.at], to, t: 0, takes, high, sizes: [n.size, size] };
  n.v = 0;
  for (const h of n.hands) h.goal = { on: "floor" };
}
