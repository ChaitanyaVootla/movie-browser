/** Our own people for the tube: flat shapes on a floor at y = 100, about 90 high. */
type Ctx = CanvasRenderingContext2D;

const HIM = {
  head: "M24 12 C23 6 28 3 33 4 C38 4 40 8 39 13 C40 14 41 15 39 16 C39 20 36 22 33 22 L33 26 L27 26 L27 21 C24 19 23 16 24 12Z",
  body: "M27 24 L33 24 C38 25 42 26 43 30 L43 56 C43 60 41 61 40 61 L20 61 C18 61 17 59 17 56 L18 31 C19 26 23 25 27 24Z",
  legs: "M20 58 L40 58 L41 74 L42 94 C46 95 49 96 49 99 L37 99 L34 76 L31 66 L25 80 L19 99 L7 99 C7 96 10 95 13 94 L18 78Z",
  flares: "M20 58 L40 58 L42 76 L50 99 L33 99 L32 80 L30 68 L26 80 L19 99 L3 99 L16 76Z",
  hip: "M19 30 C13 34 8 41 9 46 C10 51 15 54 21 55 L23 51 C18 49 15 47 15 45 C16 42 20 39 24 37Z",
};
const HER = {
  head: "M60 20 C59 13 64 9 69 10 C75 10 78 15 77 21 C78 24 81 25 79 27 C76 28 74 27 73 27 L72 31 L67 31 L67 28 C63 28 59 27 58 25 C60 24 60 22 60 20Z",
  long: "M60 19 C59 12 64 9 69 10 C76 10 79 15 79 23 C80 31 82 38 80 44 C76 46 74 40 74 33 L72 31 L67 31 L67 28 C62 27 60 23 60 19Z",
  body: "M65 30 L74 30 C78 31 79 33 78 37 C77 42 74 45 74 50 L64 50 C64 45 61 42 61 37 C60 33 61 31 65 30Z",
  legs: "M65 70 L69 70 L69 90 L71 96 L75 99 L66 99 L65 92Z M72 70 L76 70 L77 88 L81 94 L86 97 L78 99 L74 92Z",
  flares: "M63 48 L75 48 C78 58 79 66 80 74 L88 99 L73 99 L70 74 L67 99 L52 99 L61 72Z",
};

/** The two of them: he turns her under his arm. `t` seconds; seventies clothes with `flared`. */
export function couple(c: Ctx, t: number, flared: boolean): void {
  const beat = Math.sin(t * 2.6);
  const swing = Math.sin(t * 1.3);
  const hand = { x: 50 + swing * 2, y: 5 + beat * 0.8 };
  c.save();
  // He rocks from foot to foot.
  c.translate(0, 100);
  c.transform(1, 0, -0.035 * swing, 1 - 0.008 * Math.abs(beat), 0, 0);
  c.translate(0, -100);
  for (const d of [HIM.head, HIM.body, flared ? HIM.flares : HIM.legs, HIM.hip]) c.fill(new Path2D(d));
  limb(c, [39, 30, 47, 21, hand.x, hand.y], 6.4, 3.4);
  c.restore();
  // She turns: narrow, wide, narrow; the skirt goes out with the speed.
  const turn = 0.8 + 0.2 * Math.cos(t * 2.6);
  c.save();
  c.translate(69, 0);
  c.transform(turn, 0, 0.05 * swing, 1, -3 * swing, 0);
  c.translate(-69, 0);
  for (const d of [flared ? HER.long : HER.head, HER.body, flared ? HER.flares : HER.legs]) c.fill(new Path2D(d));
  if (!flared) {
    const out = 24 + 5 * beat;
    const up = 75 - 3.5 * beat;
    c.beginPath();
    c.moveTo(64, 48);
    c.bezierCurveTo(61, 55, 69 - out * 0.8, up - 8, 69 - out, up);
    for (let i = 0; i < 6; i++) {
      const x = 69 - out + ((i + 1) * out * 2) / 6;
      c.quadraticCurveTo(x - out / 6, up + 5 + (i % 2) * 2, x, up + (i === 5 ? 0 : 1.5));
    }
    c.bezierCurveTo(69 + out * 0.8, up - 8, 77, 55, 74, 48);
    c.fill();
  }
  limb(c, [76, 33, 86, 38, 95, 34 - beat * 2], 4.6, 2.6);
  c.restore();
  limb(c, [63 - 2 * swing, 34, 56, 20, hand.x, hand.y], 4.6, 2.8);
}

/** An arm: shoulder, elbow, hand; thick to thin. */
function limb(c: Ctx, p: [number, number, number, number, number, number], from: number, to: number): void {
  c.lineCap = "round";
  c.strokeStyle = c.fillStyle;
  for (let i = 0; i < 10; i++) {
    const q = (k: number) => {
      const u = 1 - k;
      return [u * u * p[0] + 2 * u * k * p[2] + k * k * p[4], u * u * p[1] + 2 * u * k * p[3] + k * k * p[5]] as const;
    };
    c.beginPath();
    c.moveTo(...q(i / 10));
    c.lineTo(...q((i + 1) / 10));
    c.lineWidth = from + (to - from) * (i / 9);
    c.stroke();
  }
}

/** Seen from behind, hand in hand, looking at the evening. */
export function pair(c: Ctx, t: number): void {
  const lean = Math.sin(t * 0.8) * 1.4;
  c.fill(new Path2D("M27 24 C26 16 31 13 36 14 C41 14 43 18 42 24 C42 28 39 31 36 32 L37 35 C44 36 48 39 48 46 L48 68 L45 70 L45 100 L36 100 L35 76 L33 100 L24 100 L24 70 L21 68 L21 46 C21 39 26 36 32 35 L32 31 C29 30 27 28 27 24Z"));
  c.save();
  c.translate(66, 100);
  c.transform(1, 0, lean * 0.012, 1, 0, 0);
  c.translate(-66, -100);
  c.fill(new Path2D("M58 32 C56 23 61 20 66 20 C72 20 76 24 75 32 C75 38 77 41 75 44 L71 45 C76 47 78 50 77 55 L75 64 L82 86 L72 87 L72 100 L67 100 L66 88 L64 100 L59 100 L59 87 L50 85 L58 64 L56 54 C55 50 58 47 62 45 L58 44 C56 41 58 37 58 32Z"));
  c.restore();
  limb(c, [47, 44, 51, 56, 53, 66], 5.6, 3.8);
  limb(c, [57, 51, 54, 58, 53, 66], 4.4, 3.4);
}
