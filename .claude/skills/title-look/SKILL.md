---
name: title-look
description: Give a movie or series title its designed hero on this site (backdrop, logo, palette, and at most one living element — a catalog atmosphere or a hand-made interactive prop built on the shared prop kit), verify it, and ship it to beta. Use when asked to "give <title> a look/hero/prop", to build a new title prop, or to add titles to the title-looks set.
---

# Title look: from a title to a shipped hero

Docs: `D = .superpowers/sdd/2026-12-07-title-looks/`. Rules: `.claude/rules/title-looks.md`
(read it first). Do the steps in order; each ends in a check.

## 0. Preflight

- `powershell -NoProfile -Command "(Get-ItemProperty 'HKCU:\Software\Valve\Steam').RunningAppID"`:
  non-zero = a game is running. Do only reading/editing; no browser, no builds. Report BLOCKED.
- Dev server `mb-dev` at http://localhost:3009 (dev DB). Never use the production database.
  Shared: do not restart it unless broken; on a connection error wait 60 s and retry.

## 1. Direct it (the art director)

1. Follow `D/recipe.md` Step 0 (the identity in five lines). If "the object" is none, this is
   an atmosphere-or-nothing title: do not invent a prop.
2. Candidates: `node D/tools/images.mjs movie:<id>` writes labelled contact sheets of backdrops
   and logos; Read the sheets.
3. Write the title's section in a `D/direction-<batch>.md` in the format of
   `D/direction-unique.md` (one section per title: backdrop + focal, logo, palette, the prop's
   look / where / motion / reaction / phone, "Must be true in a still", "Must be true in motion",
   references). The two "must be true" lists are what the build is judged against.

## 2. The spec

1. Add or edit the title's look in `src/lib/title-looks/specs/batch-*.ts` (recipe Steps 1-4, 6):
   pinned `tmdbPath`s, focal, palette, layers. With a prop: `layers.skin = { id, params }` and
   no catalog air or light.
2. `npx tsx D/tools/render.mjs movie:<id> --out D/renders/<batch>` (desk + phone, rest + scroll,
   prints `lookCost` against the cap of 30). Judge the 1x desktop frame with recipe Step 7.

## 3. The prop (only if the direction has one)

Read `D/unique-build-brief.md` (the build brief) and `D/prop-brief.md` (the rules). Then:

1. Wire it: id in `SKIN_IDS` + `SKINS_IN_PROGRESS` + the title's `SKINS` entry (`skins.ts`), a
   provisional weight in `src/lib/title-looks/cost.ts`, a case in `title-skin.tsx`.
2. Build in `src/components/features/title-theme/<id>/` ON THE KIT
   (`title-theme/kit/`, API at the top of `kit/index.ts`). Copy the shape of `feather/`
   (canvas sprite + physics) or `compass/` (painted parts + spring): `lazy-<id>.tsx` (literal
   `next/dynamic`, `ssr: false`), `<id>-layer.tsx`, `run-<id>.ts` (createPropLoop,
   watchHeroLayout, listenPassive, trackPointer, propDpr), pure `params.ts` (`parseNumbers`
   spec), pure `layout.ts` over `kit/hero-dom`, physics/drawing, tests. Expose a dev-only
   `window.__<id>` (`frames`, `workMs`, `scene()`, shoot hooks) and `?<id>=off` / `?<id>Seed=N`.
3. Your own time goes into what the kit does not do: the object, its drawing, its motion and
   its one reaction.

## 4. Verify

- `npx vitest run src/components/features/title-theme src/lib/title-looks src/lib/title-theme`,
  `npx tsc --noEmit -p .`, `npx eslint <your files>`.
- Renders at 1440x900 and 390x844: rest, each reaction, mid-scroll, reduced motion, plus an
  8-10 s MP4, into `D/renders/props/<id>/` (Edge on the GPU with real client hints: reuse
  `D/tools/feather-lib.mjs`). Tick every "must be true" item yourself at 1x.
- Cost: the prop's own frame work at 4x CPU throttle against `?<id>=off` (pattern:
  `D/tools/feather-cost.mjs`); set the measured weight in `cost.ts`; scroll p95 no worse.
- Report to `D/prop-<id>-report.md` (design, each "must be true", cost, what is weak).
  Close every browser you opened.

## 5. Ship to beta

Remove the id from `SKINS_IN_PROGRESS`, then:

```
bash D/tools/ship-beta.sh -m "feat(title-looks): <title> <id>" \
  src/components/features/title-theme/kit src/components/features/title-theme/<id> \
  src/lib/title-theme/skins.ts src/lib/title-looks/cost.ts src/lib/title-looks/specs/<batch>.ts \
  src/components/features/title-theme/title-skin.tsx
```

It copies into the `C:/dev/mb-beta` worktree, runs tsc, vitest and eslint there, then commits and
pushes `beta`. Include `kit` whenever the prop imports it. Shared files (`skins.ts`, `cost.ts`,
`title-skin.tsx`) are copied whole: check their `git diff` first for other agents' unfinished entries. Commit to the main working tree only when
the user asks.
