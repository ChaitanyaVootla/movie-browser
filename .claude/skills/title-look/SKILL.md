---
name: title-look
description: Give a movie or series title its designed hero on this site (backdrop, logo, palette, one hero element — a hand-made interactive prop built on the shared prop kit and/or atmosphere presets the film earns), verify it, and ship it to beta. Use when asked to "give <title> a look/hero/prop", to build or polish a title prop, or to add titles to the title-looks set. Also covers how to run the work with agents (which model for which role), the owner's taste, and the traps learned on the first ~45 titles.
---

# Title look: from a title to a shipped hero

Docs: `D = .superpowers/sdd/2026-12-07-title-looks/`. Rules: `.claude/rules/title-looks.md`
(read it first: the spec, skins, kit, presets, cost cap 30, hard rules). Do the steps in order.

## 0. Preflight

- `powershell -NoProfile -Command "(Get-ItemProperty 'HKCU:\Software\Valve\Steam').RunningAppID"`:
  non-zero = a game is running: reading/editing only, no browser, no builds.
- Dev stack: Docker Desktop → `docker start movie-browser-dev-pg` → PM2 `mb-dev` on :3009 (dev
  DB; never the production database). It dies on reboots/limit pauses: check
  `curl localhost:3009/api/md?p=/privacy` first. The Next dev server grows to 10-15 GB under
  several agents and PM2's `max_memory_restart` cannot see it (it watches the launcher, not
  `start-server.js`): watch it (scratch `devwatch.ps1` pattern) and `npx pm2 restart mb-dev` past ~8 GB.

## 1. The owner's taste (apply before anything is built)

**First read "What the owner rates high" in the rule file** (134 rated titles, Dec 26 2026): picture first, relevance in
one second, integrated instead of pasted beside, best at rest. It wins where the older points below differ.

- One **hero element** per title, **specific to the film** (an object or phenomenon that IS the
  film), or atmosphere the still already shows, or nothing. Never generic embers/stars/bokeh.
- **Weather and props combine** (owner, Dec 11 2026: "why can't we have weather with props,
  don't have such rules, we should embrace that"). Stranger Things = string lights + fog +
  thunder; Breaking Bad = tumbleweed + desert wind and dust; Game of Thrones = raven + snow.
  Add the film's own weather when the world has it; skip it only when it fights the prop
  (hides it, or sits over faces/text) or the cost cap of 30 says no.
- **Never the same thing twice**: the still must not contain a painted copy of the prop.
- **Big enough at 1x**: a single object ≥ 20% of hero height; read every judgement at 1x.
- **Real, worn, not shiny CG**; study references first (photos, film stills, replicas).
- **Never cartoony, never clean** (owner, Dec 11 2026; the commonest send-back). Grime in the
  recesses, pitting, chips, uneven forms and dull highlights; the film's mood decides the
  material (Alien: wet, mottled, crude; Raiders: aged, pitted cast gold; the raven: ragged and
  ominous, not round and friendly). If a still of the prop could be clip art, it is wrong.
- **Beside the logo by default** (owner, Dec 11 2026). An object prop sits right of the wordmark
  on its baseline, level with it, or on a letter (perched, hooked, standing), so the title and
  the prop read as one unit. Do not float it up in the picture (the Alien egg and the rose were
  sent back for that). Exceptions need a reason: hanging from the top (paint can, ceiling bats),
  a creature that flies, a world-filling effect. Keep clear of the tagline under the logo (prod
  has it, dev does not: render with one injected).
- **Motion must suit the object.** A reaction that reads as the wrong object is a fail (the
  shield ringing down like a coin). Prefer the film's own gesture (Cap's throw and return, the
  idol swap).
- **Smooth motion with rests** (jellyfish pulse, not snaps); one fun reaction (pointer,
  click, scroll); things that live ON the logo (perch, stand, roll on letter tops) delight.
- **Text stays legible**: props sit beside the logo, never on faces or under text; atmosphere
  that carries past the picture is much lighter over the dark title area (≈15%).
- Liked: balloons ("perfect"), black hole + lensed stars, totem beside the logo, perching
  woodsprites, wheat continuing the still, sling ring with worlds inside, real 3D Mjolnir.

## 2. Direct it

1. Identity (recipe `D/recipe.md` Step 0). No object = atmosphere-or-nothing title.
2. `node D/tools/images.mjs movie:<id>` → contact sheets of backdrops + logos; Read them.
   Text-free 16:9, subject right of centre, dark quiet left; logo crisp on dark.
3. Write the title's section in `D/direction-<batch>.md` (format of `D/direction-unique.md`):
   pins, palette, the living element, **references with links**, and two lists — "must be
   true in a still" and "must be true in motion" — which the build is judged against.

## 3. The spec

`src/lib/title-looks/specs/batch-*.ts`: pinned `tmdbPath`s, focal, palette, and either
- **presets** for atmosphere (`src/lib/title-looks/presets.ts`: rain, drizzle, storm, thunder,
  fog-low, mist, snow, blizzard, stars, dust-motes, embers, petals, leaves, confetti, smoke,
  film-grain, vignette, projector, desert-wind, string-lights) with knobs (intensity, density,
  speed, wind, color, band, tint) — assemble, do not hand-tune raw layers; or
- `layers.skin = { id, params }` for a prop, plus the film's own weather/light presets where the
  world has them (they combine; the cost cap of 30 is the only limit).
Render: `npx tsx D/tools/render.mjs movie:<id> --out D/renders/<batch>` (prints `lookCost`).

## 4. The prop (only if directed)

Wire: id in `SKIN_IDS` + `SKINS_IN_PROGRESS` + the `SKINS` entry, a weight in `cost.ts`, a case
in `title-skin.tsx`, a placeholder lazy file. **Edit shared files with exact-match replacements,
never a broad `sed`** (a `s/"web", //` once clipped the registry entry too). Build in
`src/components/features/title-theme/<id>/` on the kit (`title-theme/kit/index.ts`:
a material over the dark side starts from `kit/surface/` (README there); an object starts from runProp + besideLogo + litFragment/createGlProp, reference `locket/`, `gold-coin/`; underneath: createPropLoop, watchHeroLayout, listenPassive, trackPointer, propDpr, logo-pixels for letter
tops/perch points). Shapes to copy: `compass/` (parts + spring), `dominoes/`, `oak-carving/`, `tiny-sun/` (surface),
`one-ring/`/`mjolnir/`/`time-turner/` (WebGL2 lit 3D), `web/`, `memory-orbs/`, `wheat/`.
Reuse other props' pure helpers read-only (e.g. joker-card's burn/fx).

Fast loop without Docker or Next: `.superpowers/sdd/2026-12-24-top100-props/harness/` (serve on :4110, `shoot.mjs`,
`arrive.mjs` (time until it shows), `ends.mjs` (lower edge), `lab.mjs` (compile time of one shader), `seq.mjs` (frames of a finale), `big.mjs` (hero at a real window size, use 1920x940), `wide.mjs` (all titles on a wide page), `real.mjs` + `same.mjs` + `why.mjs` (the production build: always before a release), `judge.sh`, `accept.mjs`; see the rule file), the owner's ratings at `/review`, and the
builder rules `wave3.md` (three titles per builder; the newest and best of the briefs).

## 5. Verify, then ship

- vitest (folder + `src/lib/title-looks src/lib/title-theme`), `tsc`, eslint; renders at
  1440x900 + 390x844 (rest, each reaction, mid-scroll, reduced motion) + an 8-10 s MP4; tick
  every "must be true" at 1x; measure own frame work at 4x (dev numbers are rough).
- The controller looks at one still before shipping (Read the PNG). If something is off, send
  a short numbered fix list back to the same agent.
- Remove the id from `SKINS_IN_PROGRESS`, set the weight, then
  `bash D/tools/ship-beta.sh [--prod] -m "<message>" <paths…>` (copies to `C:/dev/mb-beta`, strips
  CR, runs tsc/vitest/eslint, commits, pushes `beta`; with `--prod` it skips `beta` and
  fast-forwards `next`, i.e. deploys prod). Since Dec 10 2026 the owner wants polish straight to
  prod (`--prod`); use the beta only to preview new feature work. It copies but never deletes:
  it mirrors deletions inside a shipped folder (since Dec 11 2026), but a deleted single file or folder outside the shipped paths still needs `git rm` in `C:/dev/mb-beta`. Include `kit` when the prop imports it.
  **Never run two ships at once** (git collides): wait for one to print its commit.

## 6. Running it with agents (efficiency)

- **Roles and models**: Fable = art director (picks titles, stills, props; researches
  references; writes direction with checkable lists) and critic (judges a build at 1x and in
  frames; verdict SHIP or a numbered fix list). Opus = prop builders (one prop per agent, its
  own folder) and engine/kit work. Sonnet = spec passes (pins/palette/presets from a direction
  doc, render, apply fallbacks). The controller wires shared files, reviews one still, ships.
- **Briefs as files**: shared rules live in `D/prop-brief.md`, `D/unique-build-brief.md`,
  `D/recipe.md`; a dispatch is a few lines pointing at them plus the title's section.
- **Concurrency 3-5 agents.** Seven or more burned the 5-hour usage limit within hours and
  stalled everything mid-task. Small polish rounds go back to the agent that built the prop
  (it keeps context); new props get fresh agents.
- **After a usage-limit pause**: restart the dev stack, then resume each agent with a one-line
  `SendMessage` ("continue from where you stopped"); do not start new ones.
- **Critique is optional per prop**: use the Fable critic for a new kind of prop or when the
  owner flagged quality; skip it for polish rounds whose renders clearly match the ask.
- **Disjoint files**: every agent owns one folder; only the controller edits `skins.ts`,
  `cost.ts`, `title-skin.tsx` and specs shared by several agents.
- Agents cannot delete outside their scope (permission denied): leave clean-up to the user.
- Log every dispatch, verdict and ship in `D/progress.md` (the ledger survives compaction).
