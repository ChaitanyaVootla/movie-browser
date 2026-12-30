# A hero surface from one material

For props where the hero is covered by a material (clay, frost, velvet, ink, sand) that hands can mark.
You write the GLSL `vec4 material(Surface s)` and a few handlers; loading, measuring, light, hand, clicks, schedule,
loose bits, sleep, reduced motion, lost context and phones are done. No WebGL2, another still or an unreadable logo = the page as it is.

## A whole prop (three files)

`lazy-frost.tsx`: copy `../../compass/lazy-compass.tsx`. `frost-layer.tsx`: `export default function FrostLayer() { return <SurfaceLayer spec={FROST} />; }`
Mount it in the hero section, not "behind-title": the layer has to cover the whole hero. `frost.ts`:

```ts
import type { SurfaceSpec } from "../kit/surface";

const MATERIAL = `
vec4 material(Surface s){
  vec4 big=relief(s.p,520.),fine=relief(s.p+91.,130.);
  float wiped=smoothstep(-1.,-6.,s.press+big.x*2.);
  float ice=smoothstep(.0,1.1,.75+.8*big.x+.25*fine.x-uThaw*1.7)*(1.-wiped)*smoothstep(4.,70.,s.people+big.x*30.);
  vec3 n=normalOf(big.yz*8.+fine.yz*1.5+s.slope*.5);
  vec3 c=still(s.p,26.)*.5+lit(vec3(.075,.1,.135),n,.12);
  return vec4(c*mix(.4,1.,smoothstep(0.,70.,s.text)),ice*.85);
}`;

export const FROST: SurfaceSpec = {
  id: "frost", picture: "hND7xAaxxBgaIspp9iMsaEXOSTz", letters: "page", heal: 9, rim: 0.2, alone: [1, 12, 28],
  people: [[0.64, 0.84], [0.64, 0.66], [0.72, 0.27], [0.785, 0.3], [0.86, 0.72], [0.82, 0.85]],
  material: MATERIAL, uniforms: { uThaw: "float" },
  play: ({ scene: s, field, bits, time, rng }) => {
    let thaw = 0;
    const drops = (x: number, y: number, n: number, wide: number) =>
      bits.throw({ kind: "drop", n, x, y, wide, size: [1.5, 4], speed: 40, angle: Math.PI / 2, spread: 0.6, color: [0.7, 0.8, 0.9] });
    return {
      stroke: ({ from, to, speed }) => field.stroke(from.x, from.y, to.x, to.y, 26 - 10 * Math.min(1, speed / 2000), 10),
      click: (go, x, y) => {
        if (go === 1) time.over(0.5, (k) => field.press(x, y, 12 + 34 * k, 10));
        else if (go === 2) for (let i = 0; i < 5; i++) time.after(i * 0.12, () => drops(x + (i - 2) * 26, y, 5, 8));
        else {
          time.over(1.4, (k) => (thaw = k));
          time.over(5, (k) => (thaw = 1 - k), 3);
          drops(s.width * 0.3, s.ink.top, 40, 260);
        }
      },
      alone: () => drops(s.width * (0.1 + 0.4 * rng()), 90, 3, 6),
      values: () => ({ uThaw: thaw }),
    };
  },
};
```

A fuller one (a wall with an edge, cut letters, cracks, a hole): `.superpowers/sdd/2026-12-24-top100-props/scratch/surface/clay.ts`,
and `look.mjs` beside it renders a spec on a captured hero without registering it (`SPEC=./clay#CLAY node look.mjs movie:98 desk|phone|events|rest`).

## What you get

- `Surface s`: `p`, `ink`, `text`, `people` (all distances in css px, the first two layers' negative inside), `press` + `slope` + `fresh` + `stroke` (the hand).
- Functions: `relief(p, size)` (height, slope, plates), `still(p, blur)`, `logoAt(p)`, `inkAt(p)`, `fieldAt(p)`, `lit(color, normal, gloss)`, `normalOf(slope)`, `inside(distance)`, `noise`, `hash`.
- Uniforms: `uTime uSun uLight uHand uInk uSize uPhone uView uStillAt`, and your own from `uniforms` + `values()`.
- `Stage`: `scene` (layout), `field`, `bits`, `time.after/over`, `rng`, `now()`, `toLetters(x, y)`, `toPeople(x, y)`.
- `letters: "mine"` = your material draws them and the page's logo goes away; `"page"` = the logo stays above. `over: true` = the surface lies over the title and the texts.
- `area(scene)`: the part you can reach. Give one when it is less than about two thirds of the hero: it is the cheapest saving there is.
- `step(dt)`: only for movement of your own that `time` cannot do; return false as soon as it rests.
- Review: `?seed=7` replays a run; `window.__prop.force` has `calm`, `alone`, `click1..3`; `window.__prop.stats.frames` must stand still at rest.

## Traps

Shader
- One output per fragment shader; two do not link on Windows. Begin every loop with `ZERO`, or it is unrolled and compiles for seconds.
- `relief()` and `logoAt()` choose their sharpness by neighbours: call them before any `if`, never inside one.
- `material` works in linear light: a colour picked from the screen is `pow(c, 2.2)`. `bits` take screen colours.
- `dFdy` runs upwards, `s.p.y` downwards. Use `s.slope` and `inkAt` differences where you can.
- An array uniform needs all its numbers in `values()`, every time.
- Always floats in constructors (`vec3(0.,0.,-1.)`), no early `return` in helpers, and no names like `cast`, `long` or the kit's own uniforms: Windows refuses them and the page falls back to the plain logo without a word.
- `inkAt` is noisy with small logos: average 4 to 8 taps, or read `uLogo` with `textureLod`. `s.ink` is only right near the letters; `exp()` of a large positive one is NaN.
- Everything about the letters (cut, bevel, rim) goes by `uInk.z`: 2 px off a 600 px title is nothing, off a 310 px one it is the letter.

Hero
- `people` are shares of the whole still, not of what the page shows. Look at 820 too: there the title may stand on them, so end the material before them there instead of cutting their outline out of it.
- On a phone the picture is on top and the text below it: an edge at the right becomes an edge at the top.
- The texts lie on your material: darken it with `s.text` over 60 px or more, a narrow shadow looks like dirt.
- Never touch the page's own elements from a prop; the runner hides the logo and gives it back.

Movement
- Marks narrower than about 8 px (half width) are finer than the field's grid. Razor cuts, cracks and rays belong into uniforms.
- Test the hand with 2 events, not only with 60, and once from a rating link to empty ground.
- Do not count frames: the surface sleeps. Use `time`, `now()` and the `dt` of `step`.
- The third click has to change what is there, not only be a bigger second one, and it has to go back by itself.
- Bits that all start in one frame look like a stamp: throw twice, 0.1 s apart, with different `wide`. Dust needs 12 or more puffs whose sizes differ by 3 or more times.
- Plates and noise at one size make teeth along an edge. Mix two sizes with a ratio of 2.5 or more.
- `spec` is a constant of its module; made while rendering it would start the prop anew each time.
- A new hero size starts a new `play`: keep nothing outside of it.
- `alone: [first, least, most]` counts from the START of a movement: with 6 s of movement take 21 or more, so that 15 s are really still.

## Not in the kit (every builder worked round these; add them when the next wave starts)

- `Play` has no pointer position while hovering and no "stroke ended": take 0.15 s without `stroke` as let go.
- `time.over(..., delay)` cannot be cancelled; `bits.floor` wants `() => Infinity` for "none"; `bits` has no flat pieces.
- No value for how much of the still the page shows, and no way to move it aside at 820 px (`cave-drip/step-aside.ts` does it).
- No textures, meshes or bake passes of your own (`green-sill`, `xray-plate`, `glow-forest` carry their own small GL stage).
