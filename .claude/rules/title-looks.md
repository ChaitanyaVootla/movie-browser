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
   loading: () => null })` (copy `compass/lazy-compass.tsx`). Keep it literal: Next's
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
perch points). `compass/` is a reference prop on it; the older props
still carry their own copies of this plumbing (migrate one only with the before/after
proof below).

**New object props start from `runProp` + `besideLogo` + `litFragment`/`createGlProp`**; small references:
`locket/`, `gold-coin/`. `physics` has springs, pendulum and rope.

**New surface props (a material over the dark side: ice, paint, wood, smoke, light) start from
`kit/surface/`** (its README is the API). You write one GLSL `material(Surface s)` and a few handlers,
about 100-300 lines instead of 2,000. Good ones to read: `dominoes`, `tiny-sun`, `wet-oil`.
A soft body, cloth or spring as a real mesh with its own shadow: `kit/mesh/` (`stair-spring`, `big-sail`, `windsor-knot`).

**A canvas that reaches the hero's last row calls `endWithHero(canvas, heroHeight, gap)`** (`kit/canvas.ts`): the same
soft edge as the page's picture. `kit/surface`, `kit/mesh`, `corn-rows/run-own.ts` and `ring-mail/host.ts` call it already.
Without it our ground ends in a hard line beside a picture that fades out (owner, Dec 27 2026; 14 older props had it).
Check with `harness/ends.mjs`: the step to the page below, 14 or less.

**Shipping a prop that imports the kit ships the kit too** (`ship-beta.sh … src/components/features/title-theme/kit <prop>`);
the script's tsc on the beta tree fails otherwise.

## What the owner rates high (all of the top 250 rated F to S, Dec 24-30 2026: 23 S, 222 A, 5 B)

These decide more than the material's quality. Newer than, and winning over, "beside the logo" below.
- **S = the thing everybody remembers**, real, 3D, at home in the picture: tumbleweed, balloons, origami bird,
  rose vine, copper pan, black hole. The Bs are neat materials ("why this?"), a thing pasted on a dark panel, or
  something only suggested (trees as bars, a figure as a flat cut-out: "low fidelity", "cartoony"). What cannot
  have form, light and texture goes far out of focus until it reads as a photograph.
- **The picture first.** Pick the still that carries the film's aura, then grow the prop out of THAT still
  (Arcane's braid becomes the paint, Westworld's sky stands behind the paper). Never a weaker still
  because the prop fits it: "you're using the image the prop is linked to and it lost the aura".
- **Relevance in one second.** "What's the relevance of this magnet thingy?" is a C. A fan must see why it
  is there without a caption; the film's object, place, weather or gesture, never a neat material.
- **Integrate or fail.** A thing pasted beside or over a poster is a B however well it is lit (the first
  Avengers cube, the Batman v Superman steel plate). It shares light, weather, ground and edges with the
  still, or it IS the title (letters as blocks, gum, vinyl, planks), or it continues the still.
- **The first four seconds, at 480 px, at rest.** The rest state is the most beautiful one. S so far: roses
  growing through the title, brass wheels turning the letters, wheat that continues the still.
- **People play when it is obvious and 3D**: a fast swipe leaves a big mark, every click counts, the third
  click changes everything and goes back by itself. No repeated pattern: outline, movement, light and
  finale differ from the neighbours'.
- **Our own design**: no film's ships, creatures, gadgets or emblems and no re-enacted scenes, unless the
  owner asks for one (the sabers and the Avengers cube were asked for). People in the still are never
  covered or redrawn.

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
  One movement of its own within 2 s of opening, then **at least 15 s of zero frames** between two
  (`alone: [0.4, 21, 32]`: the pause counts from the START of the movement, so 16 leaves only 10).
- **At most 2 bright flashes a second**, also with ten fast clicks (`harness/flash.mjs`), links in the rating
  row stay clickable (`links.mjs`), opening freeze under ~600 ms (`opening.mjs`; one run can be an outlier,
  take three before believing a bad one).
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
- **A ray-marched shader can freeze the page for 27 s** (Dec 24 2026, Windows/ANGLE): D3D inlines and
  unrolls every loop, so `linkProgram` took 26.5 s and blocked the main thread. Two fixes, both in the
  kit: every loop starts from `ZERO` (`min(int(uTime),0)`, not a constant, so it cannot be unrolled), and
  the link runs off the main thread (`KHR_parallel_shader_compile`, poll, then fade in). Now 0.4-2 s on a
  quiet PC. Keep `map` lean and put detail in `material`.
- **A slow compile is an empty page, and the owner rates the empty page** (Dunkirk: 5 s, a C). `harness/arrive.mjs`
  measures the cold time until every shader is ready; aim for under 900 ms, over 1.5 s goes back. Compare within one
  run on a quiet PC: Spider-Man 2 read 3.3 s while six builders worked and 0.4 s after.
  **The cause is copies, not length**: Direct3D's compiler inlines every function at every call. A 12k-character
  shader took 0.27 s, a 14k one 6 s because `water()` was called at four places and called `fingers()` -> `bent()`
  inside loops. Collect the arguments and call the heavy function ONCE in a loop from `ZERO`, split independent
  parts into small programs, bake noise into a texture. `harness/dump.mjs` + `lab.mjs` time a single shader.
  (`discard` to skip optimisation, `textureLod`, shorter loops: measured, no effect.)
  Since 27 Dec 2026 the kit's `litFragment` calls `map` at ONE place (options `ground`, `keep`, `keepLast`; `litSurface`
  for a prop with its own ray); a kit test counts the calls. Titles over 1.5 s fell from 62 to 13 of 250.
- **Look at 1920x940, not only 1440x900.** That is a full-HD browser window, and there the still begins right of the
  middle: a prop whose own background ends beside the title leaves a dark seam at `still.left` (Cars, Hateful Eight).
  Carry the background on to `still.left` + 5 to 25 % of its width, and fold a mirrored still there and back before it
  reaches a person or car, or they come twice. `harness/big.mjs <out> 1920x940 <keys>`; `wide.mjs` sweeps all titles.
- **The review gallery is not the app: test a production build before a release** (30 Dec 2026, three faults that no
  unit test, typecheck or gallery page showed). `scratch/release/env.cjs build|start` (dev DB, no paid keys), then
  `harness/real.mjs <base> <out> 3` (every title: canvas, console and CSP errors, picture), `harness/same.mjs`
  (logo box, still, focal point, palette: app against gallery), `harness/why.mjs <url>`, and `node --check` over every
  `.next/static/chunks/*.js`.
  - The production minifier takes `const o = { a: 0, b: 0 }` whose only writes are `[o.a, o.b] = [...]` for constant and
    inlines the start values into the assignment: a SyntaxError in that prop's chunk (Arrow). Assign one by one.
  - Never `JSON.stringify` a scene that holds a DOM element: in the app it carries React's circular fiber (Euphoria).
    `kit/run-prop.ts` drops elements from its key.
  - A pinned logo's `scale` moves only the size LIMITS (phones, tall logos); `stretch: true` also sets the width to
    500 px x scale (five looks). The gallery never applied the width, so 95 titles would have gone live up to 40 % larger
    than they were judged.
- **Our cloth, water or ground joined to the still's own** (Man of Steel, sent back as "detached"): the folds must run
  on along the still's fold directions, start as dark and as soft as its own, and the still's part must move with the
  same wave (draw it in our layer, nothing at the fixed point, more and more outwards).
- **Time under the hand needs a top speed.** A blast scrubbed back and forth by a drag flashed four times a second;
  `rewind-blast/time.ts` caps it (`FASTEST`) and a test shakes it.
- **Long simulations in tests need their own limit** (`it(name, fn, 30_000)`): they pass alone in 2 s and fail at the
  5 s default when the whole suite runs in parallel.
- **Judge jagged edges at 5x zoom, device pixel ratio 1**: every drawn line is a distance over 1.6 device px, thin tips fade.
- **Cost numbers taken while other agents render are useless**: Thor's hammer read 6.7-22% under load
  and 2.7% on a quiet PC. Judge budgets (about 6% active, 1% idle at 4x throttle) in a quiet sweep at the end.
- **`filter: drop-shadow()` on a moving or 3D-turning element hurts scroll**: joker-card's scroll
  p95 was 89.5 ms with it vs 72 ms without. Never animate `filter` or `box-shadow` (repaints every
  frame). Paint shadows into the sprite once; move sprites with `transform` / `opacity` only, and
  write a style only when its value changed (`styleWriter`).
- **Paint once, transform per frame.** Repaint a canvas only when its size or pixel ratio changes
  (compass), or only its dirty rectangle (joker-card's burn: `putImageData` on the moving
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

- **GLSL that only fails on Windows**: ints in constructors (`vec3(0,0,-1)` -> "ambiguous function call" or a
  lost context: write `0.`), reserved words as names (`cast`, `long`), a uniform named like one of the kit's
  (`uRoom`), helpers written out several times (slow compile: loop from `ZERO`), an early `return` in a
  helper (X4000). The page silently falls back to the plain logo, so "no prop" = read the shader log.
- **At 820 px the title stands on the person** in most stills, and the page fades the still out (left on
  desktop, bottom on phones). End the material before the person there; paint your own ground under the fade.
- **A second sky, sun or ground beside the still's own shows a seam.** Match brightness and hue at the
  seam and blend over 150 px or more (Westworld's torn-off paper, Cobra Kai's two suns).
- **The shade behind the texts is one large soft area.** Patches round single pills, or a bright finale that
  leaves a dark box round the tagline, read as a fault (Eternal Sunshine).

## Process traps (Dec 2026, cost real time)

- **The dev DB has no AI tagline; prod and beta do.** A two-line tagline (plus badges) sits right
  under the logo in prod, so a prop placed "under the letters" in a dev render can land on text in
  prod (Frozen's frost, Batman Begins' hanging bats, Dec 2026). Render with a tagline injected
  (`tools/phone-b-shoot.mjs` does it) and measure it as text, as `frost/layout.ts` does. After a
  ship, check the page on prod at 390px (`tools/prod-phone.mjs`).

- **Two `ship-beta.sh` runs at once collide in git**: wait for one to print its commit.
- **Props without Docker, Next or a DB**: `.superpowers/sdd/2026-12-24-top100-props/harness/` (local-only)
  serves the captured production hero HTML of the top 100 with the working-tree prop injected on
  http://localhost:4110 (`node …/harness/serve.mjs`, arrow keys flip through all; `/review` = the owner's F-to-S rating page with a
  desktop/mobile switch, saved to `ratings.json`; read it before redoing anything). `shoot.mjs <key>` =
  desktop + phone sheets, overlaps, cost; `compile.mjs <key>` = shader time; `review.mjs a b c d` = one
  sheet for the reviewer; `accept.mjs id=weight` takes the id out of `SKINS_IN_PROGRESS`. It has the
  real tagline, which the dev DB lacks. Builder rules: `brief.md` beside it.
- **Builders drift to generic stand-ins** ("a door for Monsters, Inc.", a beetle instead of Wednesday's
  hand). Say in the brief that a fan must recognise the film's own object in one second (our own drawing,
  no marks), and check the still for a painted copy of the prop first (Coco's still had two guitars).
- **Fast way (last 66 titles in one day)**: one Opus builder takes THREE titles of related material one after
  the other on `kit/surface` (250-360k tokens, 45-60 min a row, one fix round 40-80k), 4 to 6 rows at a time;
  the builder never measures. The controller looks at the 480 px sheets, sends back at most one numbered
  list, and runs `harness/judge.sh <out> <type/id> x3` (try, touch, rest, links, flash, opening; ~10 min)
  in one or two queues (`judgeq.sh`). About a third of the titles needed that one fix round.
- **A prop reworked under the same id must lose its old rating** or the owner cannot find it: `accept.mjs`
  does it (`redone.txt`).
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
