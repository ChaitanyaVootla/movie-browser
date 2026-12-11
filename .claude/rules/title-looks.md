---
paths:
  - "src/lib/title-looks/**"
  - "src/lib/title-theme/**"
  - "src/lib/title-fx/**"
  - "src/components/features/title-theme/**"
  - "src/components/features/title-fx/**"
---

# Title looks: the designed hero of a title (spec, skins, props, the kit)

Built Dec 2026 (branch work, shipped to `beta` first). A **title look** is the authored
hero of one movie or series page: which TMDB backdrop and logo, the palette, one hero element
(a hand-made prop, the film's atmosphere, or both together: weather and props combine), and
its cost. To give a
new title its hero, run the project skill **`.claude/skills/title-look/SKILL.md`**; the
working docs live in `.superpowers/sdd/2026-12-07-title-looks/` (`recipe.md` is the law).

## The pieces

| What | Where |
|---|---|
| Look spec per title (`LookKey` = `movie:<id>`): images (`tmdbPath`, focal), palette, `layers` (air / light / texture / `skin` + `params`), `notes` | `src/lib/title-looks/specs/batch-*.ts`, types in `types.ts`, `getTitleLook` in `registry.ts`, `resolveLook` in `resolve.ts` |
| Cost: a weight per atmosphere / light / texture / skin, `lookCost(look)` must stay `<= COST_CAP` (30). Props weigh 4 to 11 (feather 4, compass 4, black hole 17 is the exception) | `src/lib/title-looks/cost.ts` |
| Skin registry: `SKIN_IDS`, one `SKINS` entry per title with its `slot` (`"overlay"` over the whole hero, `"behind-title"` inside the text layer under the logo), optional palette | `src/lib/title-theme/skins.ts` |
| `SKINS_IN_PROGRESS`: ids registered but still being built (render nothing; the review page lists them as "in progress"). Remove the id when the prop ships | `skins.ts` |
| Skin switch: `<Lazy… params={params} />` per id | `src/components/features/title-theme/title-skin.tsx` |
| One folder per prop | `src/components/features/title-theme/<id>/` |
| The shared prop kit | `src/components/features/title-theme/kit/` (API at the top of `kit/index.ts`) |
| Catalog effects (air, light, texture, water) and the frame-time governor | `src/lib/title-fx/**`, `src/components/features/title-fx/**` (`fx-governor.tsx`) |

## Presets: assemble an atmosphere instead of hand-tuning it (Dec 10 2026)

`src/lib/title-looks/presets.ts`: 20 named, tuned recipes (`rain`, `storm`, `snow`,
`film-grain`, `desert-wind` = the tumbleweed skin with params, `string-lights` =
christmas-lights with `count`/`colors`, ...). A spec writes `layers: { preset, quality }`
or `layers: { presets: [{ id, ...knobs }] }`. `expandLook` turns them into plain layers
(in `getTitleLook` and in `resolveLook`, idempotent), so the renderer and `lookCost` see
nothing new. Rules: raw slots win; with any preset an unfilled slot is NONE (not the
algorithm's pick); knobs are absolute `LayerSettings` units; seed defaults to the title
id. A preset skin carries its own `slot` (`layers.skin.slot`, honoured by `skinTraits`
and `TitleSkinSlot`), so it sits right on a title the registry does not know. Gallery:
`/design/title-fx` → Presets. Tests: `presets.test.ts` (3 converted titles pinned equal).

## How a prop plugs in

1. Id in `SKIN_IDS`, the title's `SKINS` entry (slot), the title's spec `layers.skin`
   (+ `params`), a weight in `COST`, a case in `title-skin.tsx`.
2. `<id>/lazy-<id>.tsx`: a literal `dynamic(() => import("./<id>-layer"), { ssr: false,
   loading: () => null })` (copy `feather/lazy-feather.tsx`). Keep it literal: Next's
   compiler must see the import, so it is NOT a kit helper. Nothing of the prop is in the
   server HTML or in another route's JS.
3. `<id>-layer.tsx`: refs, `parse<Id>Params(params)` (destructure to primitives so the
   effect is keyed on values), `heroOf(layer)`, `prefersReducedMotion()`, `devQuery()`
   switches (`?<id>=off` = the cost baseline, `?<id>Seed=N` = replay), then `run<Id>(parts)`.
4. `run-<id>.ts`: state, `measure()` (reads layout), `apply()` (writes transforms),
   input handlers, built on the kit: `createPropLoop`, `watchHeroLayout`, `listenPassive`,
   `trackPointer`, `propDpr`. Expose a dev-only `window.__<id>` with `frames`, `workMs`,
   `scene()` and shoot hooks; the cost and compare scripts read it.
5. Pure, unit-tested modules for everything else: `params.ts` (kit `parseNumbers` spec),
   `layout.ts` (the pure scene function + a thin `measure…Scene` over kit `hero-dom`),
   physics / motion, drawing.

## The kit (`title-theme/kit/`) — use it, do not re-implement it

`params` (spec -> defaults + clamped parser), `rng` (mulberry32 `createRng`, the exact
sequence older props were tuned with), `geometry` (`imagePoint` picture share -> screen for
fill/cover/contain, `containLeft`, keep-out tests), `hero-dom` (logo box, backdrop + face
keep-out, title column, real controls, navbar 64 / phone 768, governor level, layout
watcher), `loop` (rAF with off-screen + hidden-tab pause, governor 2 = 30 fps / 3 = stop,
reduced motion = never runs, sleep/wake), `input` (velocity tracker, tap detection,
passive window listeners, scroll fade), `canvas` (`propDpr`, capped `sizeCanvas`,
`styleWriter`), `logo-pixels` (CORS copy of the logo with the retry, alpha, letter tops,
perch points). `feather/` and `compass/` are the reference props on it; the older props
still carry their own copies of this plumbing (migrate one only with the before/after
proof below).

**Shipping a prop that imports the kit ships the kit too** (`ship-beta.sh … src/components/features/title-theme/kit <prop>`);
the script's tsc on the beta tree fails otherwise.

## Hard rules (every prop; the owner sent props back for each)

- **Beside the logo, worn and gritty** (owner, Dec 11 2026). Object props sit beside the
  wordmark (right of it on the baseline, or on a letter), not floating up in the picture; and
  they are never cartoony or clean: grime, pitting, chips, uneven forms, the film's mood in the
  material. Reactions use the object's own gesture, never a generic one (a shield is not a coin).
  Details and the send-back list are in the `title-look` skill, section 1.
- **No film grain, anywhere** (owner, Dec 10 2026: "looks weird on all titles"). `resolveLook`
  drops a `grain` texture from both the automatic pick and authored specs (`withoutGrain`,
  tested in `title-looks.test.ts`). Specs and the `film-grain` preset still name it; they
  are inert. Do not add grain back to a look.

- **Never blocks the page.** Layer `pointer-events: none`; listeners passive on `window`;
  no `preventDefault`; a click on a control stays the control's (`isInteractiveTarget`);
  on a phone never hijack scrolling (touch + scroll stand in for the pointer).
- **Reduced motion = one composed still** (the loop never runs; the prop composes its best frame).
- **Governor** (`data-fx-quality` on the title's `<article>`, else `<html>`): level 2 = cheaper
  (30 fps, repaint at 1x), level 3 = stop (the prop stays, still). It never steps back up.
- **Pause off screen and in hidden tabs; sleep at rest** (no rAF while nothing moves; a timer or input wakes it).
- **Our own drawing only.** No studio art, logos, fonts, inscriptions; only what TMDB serves for the title.
- **Never over faces or text for more than a moment.** Beside the logo / in the seam; measure the
  logo, title column, buttons and the face (`faceX/faceY/faceR` params) and keep out.
- **Plainly visible at 1x**: main body at least ~11% of the hero height on desktop (about 60px),
  45px on a phone, judged in the 1x render at page scale. Smooth motion with rests; worn and
  real, not shiny CG; one reaction to pointer, one bigger click/tap event, a scroll response.
- **Weather and props combine** (owner, Dec 11 2026). Keep or add the film's own air and light
  with a prop when its world has them (Stranger Things: lights + fog + thunder; Breaking Bad:
  tumbleweed + desert wind; Game of Thrones: raven + snow). Drop them only when they hide the
  prop, sit over faces or text, or break the cost cap. Prop cost weight 4 to 11; scroll p95 no
  worse than the page without the prop.

## Measured traps (from `prop-*-report.md`)

- **Reading `window.scrollY` (or any layout) per frame forces a layout** on this page:
  soot-sprites went 11% -> 5% of main thread by caching it from the scroll listener. Measure
  only on resize / streaming (`watchHeroLayout`); hot paths use cached numbers.
- **`filter: drop-shadow()` on a moving or 3D-turning element hurts scroll**: joker-card's scroll
  p95 was 89.5 ms with it vs 72 ms without. Never animate `filter` or `box-shadow` (repaints every
  frame). Paint shadows into the sprite once; move sprites with `transform` / `opacity` only, and
  write a style only when its value changed (`styleWriter`).
- **Paint once, transform per frame.** Repaint a canvas only when its size or pixel ratio changes
  (feather, compass), or only its dirty rectangle (joker-card's burn: `putImageData` on the moving
  line, not the whole card).
- **TMDB logos need the CORS copy** to read pixels (`loadReadableCopy`); the on-screen `<img>` taints
  a canvas, and a cached non-CORS response can taint the first copy (hence the retry with a distinct
  URL). Always work without it (text titles, tainted copies).
- **Hero content streams in after first paint**: measure again at 700 / 2000 / 4500 ms and on the
  backdrop image's load (`watchHeroLayout`), or the prop lands on the old layout.
- **`render.mjs` waits up to 30 s for `[data-title-fx]`**, which a prop-only look does not have
  (it logs `canvases=0` and the still lands at a random phase). A render during a hot reload also
  shows `canvases=0`: render again. Seed the prop (`?<id>Seed=N`) for comparable stills.
- **Headless Chromium is 429'd by the proxy and runs on SwiftShader**: render with the tools'
  Edge-on-GPU launcher and real client hints (`tools/feather-lib.mjs`).
- **A still at a random phase can be the weakest frame** (time-turner edge-on): shoot hooks on
  `window.__<id>` that jump to a state make reviews honest.

## Process traps (Dec 2026, cost real time)

- **The dev DB has no AI tagline; prod and beta do.** A two-line tagline (plus badges) sits right
  under the logo in prod, so a prop placed "under the letters" in a dev render can land on text in
  prod (Frozen's frost, Batman Begins' hanging bats, Dec 2026). Render with a tagline injected
  (`tools/phone-b-shoot.mjs` does it) and measure it as text, as `frost/layout.ts` does. After a
  ship, check the page on prod at 390px (`tools/prod-phone.mjs`).

- **Two `ship-beta.sh` runs at once collide in git**: wait for one to print its commit.
- **Broad `sed` on shared files breaks them**: removing `"web", ` from `SKINS_IN_PROGRESS`
  also clipped `{ id: "web", slot: … }`. Use exact-match replacements on `skins.ts`, `cost.ts`,
  `title-skin.tsx`; the ship script's tsc catches it, but only after the edit.
- **The dev server outgrows its PM2 cap**: `max_memory_restart` watches the `next` launcher,
  not `start-server.js` (10-15 GB under several agents). Watch the child's RSS and restart.
- **Usage limits stop every agent mid-task** above ~5 concurrent agents; resume with
  `SendMessage`, never re-dispatch (the work so far is on disk).
- **A stalled agent's half-done work may already compile**: check the folder and finish the last
  step yourself (the mixtape link was wired but pointed at a placeholder URL).
- **Specs shared by several agents** (batch files) are edited only by the controller, or each
  agent re-reads the file right before editing its own entry.

## Verify and ship

- `npx vitest run src/components/features/title-theme src/lib/title-looks src/lib/title-theme`,
  `npx tsc --noEmit -p .`, eslint on your files.
- Before any browser work: `(Get-ItemProperty 'HKCU:\Software\Valve\Steam').RunningAppID` must be 0.
  The dev server `mb-dev` (http://localhost:3009, dev DB) is shared: never restart it unless broken;
  on a connection error wait 60 s and retry. Close every browser you open.
- Renders 1440x900 + 390x844 at rest, each reaction, mid-scroll, reduced motion; a short MP4; own
  frame work at 4x CPU throttle (the `tools/<id>-cost.mjs` pattern, against `?<id>=off`).
- Refactoring a live prop: prove no change with `tools/kit-compare.mjs capture <dir>` before and after,
  then `compare` (scene JSON identical, image diffs within the noise of two baseline runs).
- Ship to beta: `bash .superpowers/sdd/2026-12-07-title-looks/tools/ship-beta.sh -m "<msg>" <paths>`
  (copies into the `C:/dev/mb-beta` worktree, runs tsc + vitest + eslint there, commits, pushes `beta`).

See also: `.claude/rules/performance.md` (client bundle, measurement), `.claude/rules/pwa-mobile.md`
(one stateful element, never duplicated across responsive blocks), `DESIGN.md`.
