/** What stands in front in the pinned still, traced by hand in shares of the picture: the universe opens behind it, and it never bends. */
type Outline = readonly (readonly [number, number])[];

/** The sofa, the five friends on and behind it, their laptops and the armchair, as one shape. */
export const GROUP: Outline = [
  [0.112, 1], [0.106, 0.95], [0.0736, 0.797], [0.0694, 0.7625], [0.0764, 0.7326], [0.0876, 0.698], [0.1058, 0.668], [0.1268, 0.654], [0.1604, 0.655],
  [0.161, 0.5484], [0.1632, 0.5186], [0.1744, 0.4947], [0.1968, 0.4862], [0.236, 0.4837], [0.2752, 0.4862],
  // Howard
  [0.271, 0.4738], [0.2634, 0.434], [0.2654, 0.409], [0.2738, 0.385], [0.2892, 0.37], [0.306, 0.368], [0.3228, 0.3767], [0.3335, 0.394], [0.3368, 0.414], [0.3326, 0.434], [0.3354, 0.4588], [0.3312, 0.4787], [0.3318, 0.4987],
  [0.3494, 0.486], [0.39, 0.4837], [0.4068, 0.4797],
  // Sheldon, and the laptop held behind him
  [0.4166, 0.481], [0.4096, 0.4538], [0.411, 0.434], [0.404, 0.384], [0.4152, 0.383], [0.4184, 0.364], [0.43, 0.349], [0.444, 0.3424], [0.4568, 0.347],
  // Leonard
  [0.4525, 0.33], [0.4547, 0.311], [0.46, 0.2806], [0.4643, 0.2427], [0.4707, 0.22], [0.4824, 0.2067], [0.4899, 0.1953], [0.4973, 0.18], [0.5048, 0.1688], [0.5016, 0.1479], [0.4963, 0.1403], [0.4941, 0.1213],
  [0.4909, 0.0872], [0.4899, 0.0683], [0.4952, 0.0512], [0.508, 0.0436], [0.5272, 0.0425], [0.54, 0.0531], [0.546, 0.072], [0.5453, 0.0986], [0.5453, 0.1327], [0.5432, 0.1498], [0.5613, 0.1782], [0.5677, 0.1858], [0.5848, 0.2105],
  [0.5933, 0.2351], [0.5965, 0.2655], [0.598, 0.3034], [0.597, 0.366],
  // Penny, a cushion
  [0.604, 0.3584], [0.6189, 0.3519], [0.636, 0.3584], [0.6509, 0.3792], [0.6594, 0.4096], [0.6626, 0.44], [0.6616, 0.4664], [0.6765, 0.4683], [0.6893, 0.4835], [0.692, 0.493],
  // Raj
  [0.6964, 0.4358], [0.7008, 0.389], [0.7052, 0.342], [0.7155, 0.321], [0.7243, 0.3055], [0.7477, 0.2846], [0.7595, 0.2716], [0.7624, 0.2664], [0.7521, 0.2325], [0.7507, 0.2064], [0.7345, 0.1908], [0.7375, 0.1814], [0.7492, 0.171], [0.7521, 0.1465],
  [0.7624, 0.1334], [0.7756, 0.1293], [0.7947, 0.1386], [0.8064, 0.1621], [0.8093, 0.1934], [0.8088, 0.2168], [0.802, 0.2351], [0.8005, 0.269], [0.8152, 0.2898], [0.8475, 0.3107], [0.8533, 0.3315], [0.8598, 0.3733], [0.8645, 0.4567],
  [0.8645, 0.5088], [0.8504, 0.5453], [0.8489, 0.5714], [0.8563, 0.6053], [0.8533, 0.613], [0.846, 0.6392], [0.912, 0.6298], [1, 0.6246], [1, 1],
];
/** The telescope before the shelves: tube, head, column, legs. */
export const TELESCOPE: readonly Outline[] = [
  [[0, 0.318], [0.04, 0.2996], [0.0512, 0.2846], [0.1016, 0.2548], [0.1464, 0.2324], [0.1422, 0.22], [0.1716, 0.2], [0.1814, 0.205], [0.1856, 0.2249], [0.1772, 0.2398], [0.1604, 0.2473], [0.1072, 0.2821], [0.054, 0.312], [0.04, 0.3195], [0, 0.345]],
  [[0.068, 0.3045], [0.0974, 0.3045], [0.1002, 0.337], [0.061, 0.337]],
  [[0.0778, 0.337], [0.0932, 0.337], [0.1058, 0.668], [0.0946, 0.68]],
  [[0.061, 0.337], [0.0666, 0.337], [0.009, 0.685], [0, 0.685]],
  [[0.096, 0.337], [0.1016, 0.337], [0.1604, 0.653], [0.1543, 0.655]],
];
/** The faces: centre and radius (share of the picture's width). Light on them stays soft and nothing crosses them. */
export const FACES: readonly (readonly [number, number, number])[] = [
  [0.306, 0.436, 0.036],
  [0.444, 0.424, 0.036],
  [0.52, 0.108, 0.033],
  [0.624, 0.438, 0.036],
  [0.776, 0.212, 0.036],
];

function trace(ctx: CanvasRenderingContext2D, outline: Outline): void {
  ctx.beginPath();
  for (const [u, v] of outline) ctx.lineTo(u * ctx.canvas.width, v * ctx.canvas.height);
  ctx.closePath();
}
/**
 * The room without the friends, so that the wall can bend behind them: they are cut out, and the hole is filled from
 * ever smaller copies of what is left round it. Only the first few px beside them are ever seen.
 */
export function paintPlate(still: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(still, 0, 0, width, height);
  ctx.globalCompositeOperation = "destination-out";
  trace(ctx, GROUP);
  ctx.lineWidth = width / 130;
  ctx.fill();
  ctx.stroke();
  const small = document.createElement("canvas");
  const s = small.getContext("2d");
  if (!s) return canvas;
  ctx.globalCompositeOperation = "destination-over";
  for (let k = 24; k <= 800; k *= 1.8) {
    small.width = Math.max(2, Math.round(width / k));
    small.height = Math.max(2, Math.round(height / k));
    s.imageSmoothingQuality = "high";
    s.drawImage(canvas, 0, 0, small.width, small.height);
    ctx.drawImage(small, 0, 0, width, height);
  }
  return canvas;
}

/** Red = the group, green = the telescope. */
export function paintFront(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  const fill = (outline: Outline, style: string) => {
    trace(ctx, outline);
    ctx.fillStyle = style;
    ctx.fill();
  };
  fill(GROUP, "#f00");
  for (const part of TELESCOPE) fill(part, "#0f0");
  return canvas;
}
