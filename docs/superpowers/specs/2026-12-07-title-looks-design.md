# Title looks: authored, frozen per-title looks for a control set

Status: design, awaiting the owner's sign-off (Dec 7 2026).
Builds on: `2026-12-07-title-theming-design.md` (colors, effect layers, skins).

## Intent

Today every title page gets its look from an algorithm (colors from the art,
effects from genres and AI mood). That is good enough for the long tail, but
the titles people actually visit deserve a look that was **chosen**: the right
backdrop and logo, the right colors, effects tuned to the film, and for the
best ("the cream") custom props. Once chosen, a look is **frozen**: it does
not drift when TMDB swaps an image or the algorithm changes, so the page
stays clear and consistent, and the look stays editable.

Authoring is done by Claude with agents, not the owner by hand: research the
title's visual identity, pick images, tune layers, render, critique, freeze.
The owner reviews on the beta and sends notes.

## Goals

- A **look spec** per title: palette, effect layers with granular settings,
  pinned backdrop and logo, optional skin with settings. Anything not set
  stays "auto" (falls back to the algorithm per field).
- A **control set of 50-100 titles**, each with an authored, frozen spec,
  reviewed by the owner on the beta.
- Effects take **settings** (strength, density, speed, scale, color source,
  zone, wind, seed) so specs can tune them, with today's tuning as defaults.
- A pinned backdrop and logo show from the **first paint**, with no flash of
  the default image.
- A repeatable **authoring pipeline** (agents) so the set can grow later.

## Non-goals (this round)

- Editing by admins in the browser with live save, and users pinning their
  own looks. The spec format and resolver are built so storage can move to
  the database later (see Approaches), but no editor writes to prod.
- Copying pinned images to our CDN. Phase 1 serves pinned images from TMDB
  (CORS-enabled, already used everywhere). CDN freeze is phase 2.
- The long tail. It keeps the algorithm.

## Anti-goals (failure even if it "works")

- A look that hurts legibility of the title, badges or buttons.
- A look that costs the page its smoothness (the frame-time governor must
  rarely have to step in on a mid-range laptop).
- Looks that feel like a template applied 100 times: every authored look must
  be specific to its film, or deliberately minimal.
- Studio logos, fonts or art copied from the film's marketing beyond what
  TMDB serves for the title.

## Approaches

| | How | Trade-off |
|---|---|---|
| **A. Code first (chosen)** | Specs are typed TS/JSON files in the repo (`src/lib/title-looks/specs/*.ts`), looked up by `mediaType:id` | Fastest; every change reviewable in git; synchronous lookup means pinned images render at first paint; ships with each beta deploy; no prod schema change. Editing needs a deploy. |
| B. Database from the start | `title_looks` table, admin API, cache purge on save | Needed for in-browser editing and user pins, but adds a schema change on the shared prod DB, admin auth and purge plumbing before the format has settled. |
| C. Hybrid | Code specs now, DB overrides later on top | This is A's migration path, not a separate option now. |

Chosen: **A**, because authoring is done by Claude in code, and the control
set is small. The resolver takes a spec from a source interface, so B can
replace the source later without touching effects or pages.

## The look spec

```ts
interface TitleLook {
  key: `${"movie" | "series"}:${number}`;
  version: number;              // bump on every frozen change
  frozenAt: string;             // ISO date
  tier: "cream" | "top";        // cream may carry a skin with props
  notes: string;                // why this look: the film's visual identity in a line or two
  images?: {
    backdrop?: { tmdbPath: string; focal?: { x: number; y: number } };  // focal 0-1, drives crop
    logo?: { tmdbPath: string; scale?: number };                        // scale 0.6-1.4
  };
  palette?: Partial<{ accent: Lch; secondary: Lch; base: Lch }>;        // dark theme; light derives
  layers?: {
    air?: LayerSpec<Atmosphere>[];   // 0-2
    light?: LayerSpec<Light> | null;
    film?: LayerSpec<Texture> | null;
    skin?: { id: SkinId; params?: Record<string, number | string> } | null;
  };
}

interface LayerSpec<K> {
  kind: K;
  intensity?: number;   // 0-1.5, 1 = today's tuning
  density?: number;     // 0-2, particle count multiplier
  speed?: number;       // 0.25-2
  scale?: number;       // 0.5-2, sprite/feature size
  color?: "accent" | "secondary" | "white" | "warm" | "cool";
  zone?: "stage" | "full" | "picture";
  wind?: number;        // degrees, for air kinds that drift
  seed?: number;        // deterministic randomness: same scene every visit
}
```

Validated with zod at module load in dev and by a unit test over every spec
(ranges, known kinds, no more than 2 air layers, cost budget).

**Resolution per field:** frozen spec value, else the algorithm (today's
palette and `pickCombo`), else nothing. A spec may also say `layers.light:
null` to force "no light" (null is an explicit choice, undefined is auto).

**Frozen means complete (call):** every control-set spec sets every field
explicitly (images, palette, air, light, film, skin; `null` for "none"), so
nothing in it drifts when TMDB or the algorithm changes. "Auto" is for the
long tail only. The schema has a strict variant for control-set specs and the
unit test enforces it.

**Cost budget:** each kind has a cost weight. A spec's total must stay under
a cap; the test fails otherwise. The frame-time governor stays as the
runtime safety net. **Reference device (call):** there is no mid-range
laptop to test on, so weights and the cap are measured on the beta with the
owner's desktop GPU and Chrome DevTools-style throttling: CPU 4x slower
(CDP `Emulation.setCPUThrottlingRate`), 1440x900 at device scale 2. A look
passes if, under that throttle, idle main-thread time stays under ~15% and
the scroll test's p95 frame stays under 20ms. The owner's phone on the beta
is the real-device check.

## What changes in the code

1. `src/lib/title-looks/`: types, zod schema, the spec registry (one file per
   title or per small group), `getTitleLook(mediaType, id)` (sync), the
   resolver that merges a spec with the algorithm, cost weights.
2. Pages: the hero shells take an optional pinned backdrop/logo from the
   sync lookup (so first paint is right); `TitleTheme`/`TitleStage` take the
   resolved look instead of calling `pickCombo` directly.
   **Where pinned images apply (call):** the detail hero, the discussions-page
   hero (it shares a view-transition morph with the detail hero, so the two
   must match), and every effect input (palette, the light engine's hotspot,
   rain-on-glass refraction, the Dune sand logo). Cards, hover previews,
   OG/share images and the `.md` images keep today's CDN/TMDB images until
   the CDN freeze in phase 2, which updates the CDN files themselves.
3. Effect engines accept `LayerSpec` settings (particles, light, film, water,
   skins). Defaults equal today's tuning, so unauthored titles look the same.
4. Palette: an authored palette skips art analysis entirely for that title
   (no render-path image fetch). Auto palettes still use today's cached path;
   moving them to hydration is a separate item before prod.
5. Lab: a "Control set" view: every authored title as a live hero card with
   its spec, version and notes, Fits/No + a notes box per title, and a copy-out
   of the verdicts. Links to each detail page.

## Authoring pipeline (per title, agents)

1. **Identity brief**: the film's colors, motifs, iconic imagery, era and
   mood, from TMDB images, our AI insights and general knowledge; 3-5 lines.
2. **Images**: rank the title's TMDB backdrops (text-free, high-res, with
   empty space on the left for the title, a face or subject on the right) and
   logos (prefer the English, cleanest, legible on dark); pick one of each.
3. **Look**: palette from the identity (not only pixels), 1-2 air layers, a
   light, a film, settings; cream titles get a skin (existing or new props).
4. **Render**: desktop and phone, rest and mid-scroll, on the real GPU, and
   a measured cost.
5. **Critique**: a separate agent scores fit, legibility, restraint and
   cost against a rubric; up to two revision rounds.
6. **Freeze**: write the spec with `notes`, bump `version`, ship to beta.

Agents run in batches (about 10 titles per agent, a few agents in parallel,
disjoint spec files) so nothing collides.

## The control set (50-100)

Selection: our most visited title pages (ClickHouse page views, humans only,
last 90 days) merged with TMDB popularity and all-time greats, then balanced
for visual variety (genres, eras, animation, series). Claude proposes the
list; the owner can add or remove titles before authoring starts. The 24
titles already curated in `pick.ts` and the 4 cream skins are in it.

Cream tier (custom props) in this round: Interstellar, Stranger Things, Dune,
Dune: Part Two, plus up to 4 more with NEW hand-made props (call: Claude
proposes Squid Game, Barbie, Spider-Verse and Avatar: The Way of Water; the
owner can swap any during review). New props are built after the control-set
specs are frozen, so they never block the set; each is its own agent task.

## Rollout

- Everything on the beta until the owner signs off the control set. The beta
  exists since Dec 7 2026: `beta.themoviebrowser.com`, password-gated,
  Cloudflare-proxied, noindex; a second PM2 app (`next-beta`, port 3003) on the
  prod box with the same database, deployed by pushing the `beta` branch
  (`.github/workflows/deploy-title-beta.yml`, on that branch only). The
  title-theming work is already committed there.
- Before prod: palettes for auto titles move to hydration (no render-path
  art fetch), a perf pass on a mid-range phone, the light theme, DESIGN.md
  updated with the title-look recipe, then merge into `next`.

## Phase 2 (later, not designed here)

- CDN freeze: on freeze, copy pinned images to S3 under versioned keys and
  generate derived files once (logo mask, depth map, palette).
- New base effects that settings make worthwhile: depth parallax from a depth
  map, heat haze, light leaks, cloud shadows, sparks, steam, mist, HUD scan,
  logo entrances.
- Studio: an admin panel on the title page with sliders, presets, freeze and
  history; storage moves to the database (approach B) at that point.
- User pins: applied client-side after load (title pages are cached and
  shared, so they can carry no viewer data).

## Left to the builder

- File layout inside `src/lib/title-looks/` and how specs are grouped.
- The exact cost weights (measured) and the cap.
- How each engine maps the generic settings onto its own parameters.
- Rubric wording for the critique agent.

## Calls made during the design (for the owner to check)

- Code-first storage (approach A); the DB comes with the Studio in phase 2.
- Control-set specs are complete (no "auto" fields).
- Pinned images apply to the detail and discussions heroes and all effect
  inputs; other surfaces wait for the CDN freeze.
- Cost is measured with 4x CPU throttling at 1440x900 @2x on the beta.
- Four new cream props proposed: Squid Game, Barbie, Spider-Verse, Avatar 2.
