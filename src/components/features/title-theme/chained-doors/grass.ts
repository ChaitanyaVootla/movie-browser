/** Dry grass over the foot of the frame, in the still's own light: the doors stand in the field, not on it. Painted once. */
import { between, createRng } from "../kit";

export const GRASS_SEED = 1402;
/** The canvas starts `lead` px left of the frame; `floor` is the ground line in it. */
export function paintGrass(ctx: CanvasRenderingContext2D, lead: number, body: number, floor: number, unit: number): void {
  const rng = createRng(GRASS_SEED);
  ctx.lineCap = "round";
  const width = body + lead * 2;
  for (let i = 0; i < width * 1.5; i++) {
    // Tufts: thick at the posts, thin before the leaves that swing over it.
    const post = rng() < 0.55 ? (rng() < 0.5 ? 0 : body) : between(rng, -lead * 0.6, body + lead * 0.6);
    const x = lead + post + (rng() + rng() - 1) * unit * 0.3;
    const near = Math.exp(-((Math.min(Math.abs(x - lead), Math.abs(x - lead - body)) / (unit * 0.22)) ** 2));
    const tall = unit * between(rng, 0.03, 0.07 + 0.13 * near);
    const root = floor + between(rng, 0, unit * 0.07);
    const lean = tall * between(rng, -0.45, 0.6);
    // The dark field on the left, the lit one on the right.
    const light = Math.max(0, Math.min(1, (x / width - 0.12) * 1.1)) * between(rng, 0.35, 1);
    ctx.strokeStyle = `rgb(${Math.round(14 + 84 * light)} ${Math.round(14 + 78 * light)} ${Math.round(6 + 44 * light)})`;
    ctx.globalAlpha = between(rng, 0.55, 0.95);
    ctx.lineWidth = between(rng, 0.5, 1.15);
    ctx.beginPath();
    ctx.moveTo(x, root);
    ctx.quadraticCurveTo(x + lean * 0.25, root - tall * 0.6, x + lean, root - tall);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
