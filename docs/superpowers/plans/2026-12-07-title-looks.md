# Title Looks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Authored, frozen per-title looks (palette, effect layers with settings, pinned backdrop and logo, optional skin) for a control set of 50-100 titles, resolved over the existing algorithm and reviewed on the beta.

**Architecture:** A typed spec registry in code (`src/lib/title-looks/`), looked up synchronously by `movie|series:id`. A resolver merges a frozen spec with today's algorithm output (palette, `pickCombo`, skins) into one `ResolvedLook` that the page components consume. Effect engines take per-layer settings with today's tuning as the default, so unauthored titles are unchanged.

**Tech Stack:** Next.js 16 App Router (RSC + ISR), React 19, TypeScript strict, zod, vitest, canvas 2D / WebGL2 engines already in `src/lib/title-fx/**`.

**Spec:** `docs/superpowers/specs/2026-12-07-title-looks-design.md` (builds on `docs/superpowers/specs/2026-12-07-title-theming-design.md`).

## Global Constraints

- Control-set specs are complete: every field set (images, palette, air, light, film, skin); `null` means "none"; "auto" exists only for titles without a spec.
- Setting ranges: intensity 0-1.5 (1 = today's tuning), density 0-2, speed 0.25-2, scale 0.5-2, wind in degrees, seed an integer; at most 2 air layers; logo scale 0.6-1.4; focal x/y 0-1.
- Pinned images apply to the detail hero, the discussions-page hero, and every effect input (palette, light hotspot, rain-on-glass refraction, Dune sand logo). Cards, previews, OG/share images and `.md` keep today's images.
- Cost: measured on the beta with CPU throttled 4x (`Emulation.setCPUThrottlingRate`), 1440x900 at device scale 2; a look passes at idle main-thread under ~15% and scroll p95 frame under 20ms.
- ISR invariant: title pages carry no viewer data; no `auth()`/`headers()` in the render tree. Specs are title data only.
- Repo rules: no `any`, `catch (error: unknown)`, files under 800 lines, DESIGN.md primitives, reduced motion respected, `src/components/ui/` untouched.
- Work happens in `C:\dev\movie-browser`; the integrator copies finished files into the `beta` worktree (`C:\dev\mb-beta`) and pushes `beta` to deploy. Implementers do not commit or push.

## Review Focus

1. A pinned TMDB image path that 404s or is later removed by TMDB: the hero must fall back to today's CDN/TMDB backdrop and logo, never show a broken image (test in Task 3).
2. A spec for a series with the movie key (or the reverse): lookup is by the exact `movie:<id>` / `series:<id>` key; a mismatched key must simply not apply (test in Task 1).
3. A spec whose authored palette sets only dark-theme values: light theme must derive a readable accent (L about 0.5) rather than reuse the dark one (test in Task 1).
4. Settings at the range edges (intensity 0, density 0, speed 0.25): engines must render nothing or near-nothing without errors or division by zero (test in Task 4's engine tests).
5. The discussions page for a spec'd title: its hero must show the same pinned backdrop/logo as the detail page so the view-transition morph does not jump (test in Task 3).

---

### Task 1: Look spec model, schema, registry and resolver

**Files:**
- Create: `src/lib/title-looks/types.ts`, `src/lib/title-looks/schema.ts`, `src/lib/title-looks/registry.ts`, `src/lib/title-looks/resolve.ts`, `src/lib/title-looks/specs/index.ts`
- Test: `src/lib/title-looks/title-looks.test.ts`

**Interfaces:**
- Consumes: `TitlePalette` (`src/lib/title-theme/palette.ts`), `Lch` (`color.ts`), `FxCombo`, `Atmosphere`, `Light`, `Texture` (`src/lib/title-fx/catalog.ts`), `SkinId`, `TitleSkinDef`, `getTitleSkin` (`src/lib/title-theme/skins.ts`).
- Produces:
  - `type LookKey = \`${"movie" | "series"}:${number}\``
  - `interface LayerSettings { intensity?: number; density?: number; speed?: number; scale?: number; color?: "accent" | "secondary" | "white" | "warm" | "cool"; zone?: "stage" | "full" | "picture"; wind?: number; seed?: number }`
  - `interface LayerSpec<K> extends LayerSettings { kind: K }`
  - `interface TitleLook` exactly as in the spec (key, version, frozenAt, tier, notes, images, palette, layers).
  - `interface FxSettings { air?: [LayerSettings | undefined, LayerSettings | undefined]; light?: LayerSettings; film?: LayerSettings }`
  - `interface ResolvedLook { palette: TitlePalette | null; combo: FxCombo; settings: FxSettings; skin: { id: SkinId; params: Record<string, number | string> } | null; images: { backdropSrc: string | null; logoSrc: string | null; focal: { x: number; y: number } | null }; authored: boolean }`
  - `getTitleLook(mediaType: "movie" | "series", id: number): TitleLook | null` (sync)
  - `resolveLook(args: { look: TitleLook | null; auto: { palette: TitlePalette | null; combo: FxCombo; skin: TitleSkinDef | null } }): ResolvedLook`
  - `paletteFromLook(p: NonNullable<TitleLook["palette"]>): TitlePalette` (light accent derived at L 0.5, same hue, chroma capped 0.2; `source: "skin"` extended to also allow `"authored"`)
  - `titleLookSchema` (zod) and `strictTitleLookSchema` (control set: every field present, nulls allowed)

- [ ] **Step 1: Write the failing tests** in `title-looks.test.ts`:
  - `getTitleLook("movie", 157336)` returns the Interstellar spec; `getTitleLook("series", 157336)` returns `null` (Review Focus 2).
  - `resolveLook` with a spec that sets `layers.light: null` yields `combo.light === null` even when `auto.combo.light` is `"god-rays"`; with no spec it returns the auto combo unchanged and `authored: false`.
  - `paletteFromLook({ accent: { l: 0.7, c: 0.2, h: 25 }, ... }).accentLight.l` is 0.5 and its hue is 25 (Review Focus 3).
  - Every registered spec passes `strictTitleLookSchema`; a spec with 3 air layers, `intensity: 1.6` or `density: -0.1` fails.
  - Pinned images resolve to `https://image.tmdb.org/t/p/w1280<backdropPath>` and `.../w500<logoPath>`.
- [ ] **Step 2: Run** `npx vitest run src/lib/title-looks` → FAIL (modules missing).
- [ ] **Step 3: Implement** the types, schemas (zod, ranges from Global Constraints), registry (`specs/index.ts` exports `SPECS: TitleLook[]`, registry builds a `Map<LookKey, TitleLook>` once), resolver and `paletteFromLook`. Seed `specs/index.ts` with ONE complete spec, Interstellar (movie 157336), translating today's hand-set palette (`skins.ts`), its curated combo (`pick.ts` `CURATED`) and its black-hole skin, `tier: "cream"`.
- [ ] **Step 4: Run** `npx vitest run src/lib/title-looks` → PASS; `npx tsc --noEmit -p .` → no errors.

### Task 2: Pages consume the resolved look

**Files:**
- Modify: `src/components/features/title-theme/title-theme.tsx` (`resolveTitleLook` → uses `getTitleLook` + `resolveLook`; an authored palette skips `getTitlePalette` entirely)
- Modify: `src/components/features/title-fx/title-fx.tsx`, `title-fx-stage.tsx` (accept `settings?: FxSettings` and pass each layer its `LayerSettings`)
- Modify: `src/components/features/title-theme/title-skin.tsx` (`TitleSkinSlot` reads the skin from the resolved look first, then `getTitleSkin`)
- Test: `src/lib/title-looks/title-looks.test.ts` (add) and a render check

**Interfaces:**
- Consumes: Task 1's `getTitleLook`, `resolveLook`, `ResolvedLook`, `FxSettings`.
- Produces: `TitleFx({ combo, settings, backdropSrc, debug })`, `TitleFxStage({ combo, settings, backdropSrc, style })`; layer props `LazyAtmosphere({ kind, zone, settings?: LayerSettings })`, `LightLayer({ kind, backdropSrc, settings? })`, `TextureLayer({ kind, settings? })`, `LazyCaustics({ backdropSrc, settings? })`, `LazyRainGlass({ backdropSrc, settings? })` (props accepted and passed through; engines honour them in Task 4).

- [ ] **Step 1: Failing test:** `resolveLook` output for Interstellar has `authored: true`, its palette accent equals the spec's, and `settings.air[0]` equals the spec's first air layer settings.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the wiring. `zone` from a layer's settings overrides `ATMOSPHERE_ZONE`.
- [ ] **Step 4: Run** tests and `npx tsc --noEmit -p .` → PASS; load `http://localhost:3009/movie/157336/interstellar` and `/movie/693134/dune-part-two` (Chrome headers, see `.claude/rules/performance.md`) and confirm both render with no console errors and the same look as before.

### Task 3: Pinned backdrop and logo

**Files:**
- Modify: `src/components/features/media/hero-logo-shell.tsx` (add `exactSrc?: string | null`, same semantics as `HeroBackdropShell.exactSrc`: primary source, CDN skipped, `tmdbLogoPath` remains the error fallback)
- Modify: `src/app/movie/[...params]/page.tsx`, `src/app/series/[...params]/page.tsx` (sync `getTitleLook` → `exactSrc` on `HeroBackdropShell` and `HeroLogoShell`; `object-position` from `focal`)
- Modify: `src/app/movie/[...params]/discussions-page.tsx`, `src/app/series/[...params]/discussions-page.tsx` (same pinned images on their hero)
- Modify: `src/components/features/title-theme/title-theme.tsx` (effect `backdropSrc` = pinned backdrop when present)
- Test: `src/components/features/media/hero-image-fallback.test.tsx` (extend)

**Interfaces:**
- Consumes: Task 1's `getTitleLook`, `ResolvedLook.images`.
- Produces: `HeroLogoShell` prop `exactSrc`; `HeroBackdropShell` prop `focal?: { x: number; y: number } | null` (applied as `object-position` on both imgs).

- [ ] **Step 1: Failing tests:** `HeroLogoShell` with `exactSrc` renders that src; when that img errors (fire `error`, and the `complete && naturalWidth === 0` path via `useMissedImageError`) it falls back to the TMDB logo path, then the text (Review Focus 1). `HeroBackdropShell` with `focal={{x:0.3,y:0.2}}` sets `object-position: 30% 20%`.
- [ ] **Step 2: Run** `npx vitest run src/components/features/media/hero-image-fallback.test.tsx` → FAIL.
- [ ] **Step 3: Implement.** Pinned image URLs: backdrop `https://image.tmdb.org/t/p/w1280<path>`, logo `https://image.tmdb.org/t/p/w500<path>`. Add a pinned backdrop/logo to the Interstellar spec to exercise it.
- [ ] **Step 4: Run** tests → PASS; load Interstellar detail and `/movie/157336/interstellar/discussions`: both heroes show the pinned images (Review Focus 5), first paint included (no swap after load).

### Task 4: Engines honour layer settings (parallel: 4a, 4b, 4c, 4d)

Each sub-task maps the generic settings onto its own engine; `undefined` = today's tuning; edge values render nothing or near-nothing without errors (Review Focus 4). Each adds one test file of pure mapping functions.

- **4a Air** (`src/lib/title-fx/particles/**`, `atmosphere-canvas.tsx`, `lazy-atmosphere.tsx`): intensity → alpha, density → count multiplier, speed → velocity and fps-independent time scale, scale → sprite size, color → sprite tint source, wind → drift angle, seed → deterministic PRNG for spawns (replace `Math.random` in spawns with a seeded generator when `seed` is set). Test `particles/settings.test.ts`: `applySettings(spec, { density: 0 })` yields 0 particles; `{ seed: 7 }` produces identical spawn positions across two runs.
- **4b Light** (`src/lib/title-fx/light/**`, `components/features/title-fx/light/**`): intensity, speed, scale, color, seed. Test `light/settings.test.ts`: intensity 0 draws nothing (no `drawImage` calls on a recording context).
- **4c Film** (`src/lib/title-fx/texture/**`, `components/features/title-fx/texture/**`): intensity scales each filter's strength and overlay opacity; speed scales flicker/band rates. Test `texture/settings.test.ts`: intensity 0 produces an identity filter (no-op) string.
- **4d Water and skins** (`src/lib/title-fx/water/**`, `components/features/title-fx/water/**`, `components/features/title-theme/{black-hole,dune}/**`): water intensity/speed; black hole `params.tilt`, `params.diskInner/diskOuter`; Dune `params.grainCap`. Test `water/settings.test.ts` for the uniform mapping.

Steps per sub-task: write the failing mapping test → run (FAIL) → implement → run (PASS) → `npx tsc --noEmit -p .` clean → load two affected title pages and confirm no visual change at default settings.

### Task 5: Cost weights and the budget test

**Files:**
- Create: `src/lib/title-looks/cost.ts` (`COST: Record<Atmosphere | Light | Texture | SkinId, number>`, `lookCost(look: ResolvedLook): number`, `COST_CAP`)
- Create: `scripts/measure-title-fx-cost.mjs` (Playwright + Edge on the real GPU against the beta with `httpCredentials`, CPU throttle 4x, 1440x900 @2, per-kind idle TaskDuration and scroll p95; writes a JSON table)
- Test: `src/lib/title-looks/title-looks.test.ts` (add)

- [ ] **Step 1: Failing test:** every spec in `SPECS` has `lookCost(resolveLook(...)) <= COST_CAP`; a synthetic look with sand + rain + police + vhs exceeds the cap.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Run the script** against the beta, put the measured weights in `cost.ts`, and set `COST_CAP` so the throttled budget (idle under ~15%, scroll p95 under 20ms) holds; note the measurement date in the file header.
- [ ] **Step 4: Run** tests → PASS.

### Task 6: Lab "Control set" view

**Files:**
- Modify: `src/app/design/title-fx/page.tsx`, `src/app/design/title-fx/lab.tsx` (split into `lab-control-set.tsx` if lab.tsx would pass 600 lines)

**Interfaces:**
- Consumes: `SPECS`, `resolveLook`, `lookCost`.
- Produces: a first section "Control set": one live hero card per spec (pinned images, palette vars, stage + front layers, skin where cheap enough to show in a grid; otherwise its CSS fallback), showing title, tier, version, frozenAt, notes, cost, a link to the detail page, Fits/No and a notes textarea per title, and "Copy verdicts" (JSON: key, version, verdict, notes).

- [ ] **Step 1:** Implement; **Step 2:** `npx tsc --noEmit -p .` and `npx eslint src/app/design/title-fx` clean; **Step 3:** load `http://localhost:3009/design/title-fx`, confirm the section renders every spec and the detail links resolve.

### Task 7: The control set list (top 100 by votes) and its review page

Owner direction (Dec 7 2026): pick the top 100 by most votes; flag which deserve full custom treatment (like the Middle-earth Spotlight; e.g. Game of Thrones); keep the list on a throwaway page with links; use the beta.

**Files:**
- Create: `scripts/fetch-control-set.ts` (TMDB `/discover/movie` and `/discover/tv` with `sort_by=vote_count.desc`, `include_adult=false`, `TMDB_API_KEY` from `.env.local`; writes `src/lib/title-looks/control-set.ts`)
- Create: `src/lib/title-looks/control-set.ts` (generated, committed): `CONTROL_SET: ControlSetEntry[]` where `interface ControlSetEntry { key: \`${"movie" | "series"}:${number}\`; rank: number; title: string; year: number | null; votes: number; voteAverage: number; posterPath: string | null; tier: "cream" | "top"; customCandidate: boolean; why: string }`
- Create: `src/app/design/title-fx/top/page.tsx` (route `/design/title-fx/top`, noindex, static from `CONTROL_SET`)
- Test: `src/lib/title-looks/control-set.test.ts`

Selection: the top 75 movies and top 25 series by TMDB vote count (100 total). Titles already curated in `src/lib/title-fx/pick.ts` `CURATED` that fall outside it are listed separately as "also in the control set". `tier: "cream"` for titles with an existing skin (Interstellar 157336, Stranger Things series 66732, Dune 438631, Dune: Part Two 693134); `customCandidate: true` with a one-line `why` for franchise flagships and visually iconic titles that merit hand-made props (editorial judgment: e.g. The Lord of the Rings, Game of Thrones, Harry Potter, The Matrix, Star Wars, Avatar, Squid Game, Barbie, Spider-Verse).

- [ ] **Step 1: Failing test** `control-set.test.ts`: 100 main entries, unique keys, ranks 1..100, 75 movies and 25 series, every cream entry is one of the four skinned titles, every `customCandidate` has a non-empty `why`.
- [ ] **Step 2: Run** → FAIL. **Step 3:** write and run the script; hand-set `customCandidate`/`why` in the script's editorial table. **Step 4:** tests PASS; `tsc` and `eslint` clean.
- [ ] **Step 5:** the page shows: rank, poster thumbnail, title (link to the detail page via `getMediaPath`, new tab), year, votes, average, tier, a "custom candidate" badge with its reason, and whether a frozen look exists yet (from Task 1's registry when present; until then "not authored"). Sort and filter chips: All / Movies / Series / Custom candidates. Linked from `/design/title-fx`.

### Task 8: Authoring batches (content)

Not code tasks: run after Tasks 1-7 land on the beta. Batches of about 10 titles per agent, disjoint spec files (`src/lib/title-looks/specs/<batch>.ts`), each title through the spec's six-step pipeline (identity brief, images, look, render, critique, freeze), verified by `strictTitleLookSchema` and the cost test. The integrator ships each finished batch to the beta and opens the lab's Control set for the owner.

### Task 9: Ship and verify

- [ ] After each task: integrator copies files into `C:\dev\mb-beta`, commits on `beta`, pushes, waits for the deploy, then checks Interstellar, Dune: Part Two, Wednesday and the lab on the beta (status 200, no page errors, scroll p95 at 144Hz unchanged).
