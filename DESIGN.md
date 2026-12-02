---
version: alpha
name: The Movie Browser
description: >-
  Cinematic, OLED-dark movie & TV discovery platform. Pure-black canvas, imagery-first
  layouts, a single warm accent, and quiet typography that defers to posters and backdrops.
colors:
  background: oklch(0 0 0)
  surface: oklch(0.08 0 0)
  card: oklch(0.12 0 0)
  popover: oklch(0.12 0 0)
  on-surface: oklch(0.95 0 0)
  muted: oklch(0.15 0 0)
  on-muted: oklch(0.65 0 0)
  primary: oklch(0.95 0 0)
  on-primary: oklch(0 0 0)
  brand: oklch(0.59 0.235 22)
  on-brand: oklch(0.99 0 0)
  sig: color-mix(in oklab, var(--brand) 78%, grey)
  border: oklch(1 0 0 / 10%)
  error: oklch(0.6 0.22 25)
  success: oklch(0.72 0.17 152)
  viz-1: oklch(0.622 0.161 255.1)
  viz-2: oklch(0.622 0.173 40.1)
  viz-3: oklch(0.621 0.128 163.1)
  viz-4: oklch(0.67 0.143 73.2)
  viz-5: oklch(0.622 0.171 0.8)
  viz-6: oklch(0.529 0.18 142.5)
typography:
  headline-display:
    fontFamily: Montserrat
    fontSize: 3rem
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Montserrat
    fontSize: 1.875rem
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.025em
  headline-md:
    fontFamily: Montserrat
    fontSize: 1.25rem
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.025em
  headline-sm:
    fontFamily: Montserrat
    fontSize: 1.125rem
    fontWeight: 600
    lineHeight: 1.4
  body-md:
    fontFamily: Montserrat
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Montserrat
    fontSize: 0.75rem
    fontWeight: 500
    lineHeight: 1.4
  label-md:
    fontFamily: Montserrat
    fontSize: 0.875rem
    fontWeight: 600
    lineHeight: 1
  label-overline:
    fontFamily: Montserrat
    fontSize: 0.875rem
    fontWeight: 600
    lineHeight: 1
    letterSpacing: 0.05em
  tagline:
    fontFamily: Montserrat
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.625
rounded:
  none: 0px
  thumb-xs: 2px
  sm: 6px
  md: 8px
  lg: 10px
  xl: 14px
  full: 9999px
spacing:
  xs: 0.25rem
  sm: 0.5rem
  md: 1rem
  lg: 1.5rem
  xl: 2.5rem
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
  button-brand:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
  chip:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.on-muted}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.full}"
    height: 26px
  sticky-bar:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.none}"
---

# The Movie Browser

## Overview

The Movie Browser is a cinematic discovery surface: the artwork is the interface. The
default theme is pure-black OLED dark; chrome stays nearly invisible so posters,
backdrops, and title logos carry the visual weight. Typography is quiet and compact
(Montserrat), color is monochrome except for one warm brand accent, and motion is
subtle (fades and gentle scale, never bounces). The audience is movie/TV enthusiasts
browsing on phones and TVs-adjacent desktop screens — the design must feel equally
native at 390px and 1440px.

Theming is 3-tier (mode / `.style-*` background / `.accent-*` brand). The token values
above are the **default dark theme**; never hardcode them — always go through the CSS
variables in `src/app/globals.css` (`bg-background`, `text-foreground`, `bg-card`,
`text-muted-foreground`, `bg-brand`, `border-border`, …) so every style/accent variant
keeps working. See `.claude/rules/theming.md`.

## Colors

The palette is intentionally monochrome. {colors.background} is the page canvas;
{colors.surface} is for grouped regions (sidebars, wells); {colors.card} is for
elevated cards and popovers. Text is {colors.on-surface} for primary content and
{colors.on-muted} for metadata. {colors.brand} (**Scarlet** — a deep cinematic red,
OKLch hue ~22; locked 2026-06-16) is reserved for: accents on interactive emphasis
(active states, the AI assistant, the tagline rule), ratings flair, and brand moments
— never for large fills. Foreground over a brand fill is white ({colors.on-brand}).
Borders are white at 10% alpha, not gray fills.

The brand is now a **red**, so it MUST NOT double as the danger colour: destructive
actions (delete, block, report, remove) use {colors.error} / `text-destructive`, never
`text-brand`. See Social signals → Caveats and the State semantics paragraph below.

Rules:

- Use semantic Tailwind classes (`text-foreground`, `text-muted-foreground`,
  `bg-card`, `border-border`) — never raw `text-white`, `bg-black`, `text-zinc-*`.
- Exception: content rendered **on top of imagery** (hero backdrops, poster overlays,
  trailer modals) may use `text-white` / `bg-black/60` because imagery is not themed.
- All color definitions live in OKLch in `globals.css`.

State semantics (`{colors.error}` red / `{colors.success}` green) are the only
non-monochrome, non-brand colors, and they exist solely for **go/stop feedback**:
form validation, availability checks, destructive confirmation. They are
**accent-independent** — defined once in the base light/dark blocks and NEVER
overridden per `.accent-*`, so "available" always reads green and "error" always
reads red regardless of the user's chosen accent (the brand accent itself can be
red/green/blue, so it must never carry success/error meaning). Use `text-success`
/ `text-destructive`; never repurpose `text-brand` for a positive/negative state.
Success is a calm, slightly-desaturated green (not neon) so it sits quietly in the
OLED canvas. Do not use either for decoration or large fills.

### Data viz palette ({colors.viz-1}…{colors.viz-6})

Charts are the one place the monochrome canvas has to carry several colors at once,
so they get their own palette — six fixed hues (blue, orange, aqua, yellow, magenta,
green), each with a **light step and a dark step** in `globals.css`. The dark column
is the same six hues re-stepped for the dark surface, not an automatic flip.

Rules:

- **Categorical series use `--viz-1…6` in slot order, never cycled.** A 7th series
  folds into a neutral "Other" slice (`--muted-foreground`) — never a generated hue.
  Single-series charts also use `--viz-1`, so one accent-independent palette covers
  every admin chart.
- **The palette is accent-independent**, exactly like {colors.error}/{colors.success},
  and for a concrete reason: an `.accent-*` class rewrites `--chart-1…5` into five
  shades of one hue, which flattens a pie or multi-line chart into indistinguishable
  bands, and those values are tuned for dark (up to L 0.92 for golden), so on a light
  card they are all but invisible. `--chart-*` remains only for accent-tinted
  decorative single-series fills outside admin.
- **Never hardcode a chart color.** Read the token (`useChartColors()` in
  `admin/analytics-charts.tsx` resolves the computed values and re-reads them on
  theme change). Axis ticks, legends and tooltip text wear text tokens
  (`--muted-foreground`, `--popover-foreground`), never a series color.
- **Identity is never color-alone**: ≥ 2 series always ships a legend, and light
  slots 3/4/5 fall under 3:1 against a white card, so a chart using them needs a
  legend or direct value labels (both pies carry a labelled legend with percentages).
- **No dual-axis charts** for new work — two measures at different scales become two
  charts. (The Lambda invocations-vs-duration chart predates this rule.)
- The palette is machine-checkable: lightness band, chroma floor, protan/deutan
  separation, normal-vision separation and contrast-vs-surface all pass in both modes
  for all six slots on the adjacent-pair list. Re-validate before changing a value.

## Typography

Montserrat everywhere (`--font-sans`); Geist Mono only for keyboard hints and code.
The scale is deliberately compact — one step smaller than typical marketing sites —
because text competes with artwork.

| Role | Token | Tailwind recipe |
|------|-------|-----------------|
| Hero/person name (no logo available) | {typography.headline-display} | `text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight` |
| Page title (h1) | {typography.headline-lg} | `text-2xl md:text-3xl font-bold tracking-tight` |
| Section heading (h2: carousels, page sections) | {typography.headline-md} | `text-xl font-semibold tracking-tight` |
| Card/modal title (h3) | {typography.headline-sm} | `text-lg font-semibold` |
| Overline section label (e.g. OVERVIEW) | {typography.label-overline} | `text-sm font-semibold uppercase tracking-wider text-muted-foreground` |
| Body copy | {typography.body-md} | `text-sm text-foreground` (long-form: `leading-relaxed`) |
| Metadata/captions | {typography.body-sm} | `text-xs font-medium text-muted-foreground` |
| Buttons/labels | {typography.label-md} | shadcn defaults (`text-sm font-medium`) |
| Hero tagline (AI one-liner) | {typography.tagline} | `text-xs md:text-sm text-white/90 italic font-medium leading-relaxed line-clamp-2 max-w-xl border-l-2 border-brand/50 pl-3` |

Rules:

- Every section heading in the app uses the **same** h2 recipe. No `text-lg` or
  `text-2xl` section headings.
- Display sizes (`text-4xl`+) must always carry smaller `sm:`-first variants so they
  scale down on ≤400px phones.
- The hero tagline is capped at **2 lines** (`line-clamp-2`) and carries its own
  width cap (`max-w-xl` ≈ the hero logo block, 500–600px) so it can never run across
  the right-side backdrop art, regardless of what its parent column does.
- The hero tagline uses explicit `text-white/90`, not `text-foreground`: the hero
  base is **always dark — even in light mode** (`--hero-base` ≈ oklch 0.15, see
  `globals.css`), so theme tokens go near-black over the backdrop. This is the
  standard "content over imagery" exception (see Colors).

## Layout

Mobile has **no top navbar** — navigation is the bottom nav (`h-14` + safe-area
padding). Desktop (`md:`+) has a fixed top navbar of exactly **64px** (`h-16`,
z-50). Every offset in the app derives from these two facts:

| Concern | Recipe |
|---------|--------|
| Page top offset (non-hero pages) | `pt-[calc(env(safe-area-inset-top,0px)+1rem)] md:pt-20` (mobile: safe-area + breathing room — the inset is 0 on Android standalone but equals the status bar on iOS standalone, where content draws under it; desktop: 64px navbar + 16px) |
| Sticky in-page bars (filters, toolbars) | mobile `top-0`, desktop `md:top-16` — flush under the navbar, with `z-40 bg-background/95 backdrop-blur-sm border-b` |
| Fixed full-height panels (desktop sidebars) | `top-16 h-[calc(100dvh-4rem)]` |
| Page horizontal padding | `px-4 md:px-8 lg:px-12` (browse-style split layouts may use `px-4 md:px-6 lg:px-8` inside the content pane) |
| Vertical rhythm between page sections | `space-y-8 md:space-y-10`; heading→content gap `space-y-4` |
| Carousel/grid gaps | `gap-4` (dense poster grids: `gap-3`) |
| Bottom padding | global `main` already reserves bottom-nav space; pages add `pb-12` max |

Hero pages (movie/series/person) are the exception: the backdrop intentionally slides
under the transparent navbar, content is bottom-anchored inside `.hero-container`,
and the content column uses `.hero-content-width` (`clamp`-based, see `globals.css`).
Nothing inside the hero may force the column taller than the hero: cap every text
block (`line-clamp-*`) and keep the stack order logo → tagline → badges → ratings →
watch options.

Sparse titles with **no backdrop art at all** (CDN and TMDB both missing) get a
compact hero instead of an empty void: `HeroBackdropShell` marks itself
`data-backdrop-state="failed"`, `.hero-container:has(...)` in `globals.css` collapses
the fixed clamp height to `auto`, and the content flows at natural height (`md:pt-20`
to clear the navbar; mobile `pt-[calc(env(safe-area-inset-top,0px)+2.5rem)]` — the
inset covers the iOS standalone status bar). The with-backdrop layout is unchanged.

Viewport rules: use `dvh`/`svh`, never `vh`, for anything full-height (mobile Safari).
Respect `env(safe-area-inset-*)` on fixed/sticky top and bottom elements. Touch
targets ≥ 40px on mobile.

### System bars (installed PWA, "native edge-to-edge")

Platform facts (researched Jun 2026): an Android standalone PWA **cannot** draw
under the top status bar — Chrome's edge-to-edge (135+) extends the viewport only
into the **bottom** gesture bar; the status bar is an opaque strip painted with
`theme-color`. iOS standalone (`black-translucent`) **does** draw content under the
status bar (`safe-area-inset-top` = its height there; 0 on Android). The native
look is therefore an illusion built from three pieces, all mandatory:

1. **`.hero-top-scrim`** (`globals.css`) on every mobile hero image: a gradient
   that is **solid `--hero-base` at y=0** and fades down over ~4rem (+ the top
   inset). Solid-at-top is the load-bearing part — on Android the opaque status
   bar sits directly above the image, and any alpha < 1 at the seam reads as a
   hard edge. On iOS the same scrim keeps the clock legible over the bleed.
2. **Status bar color = what's under it**: `ThemeColorSync` paints `theme-color`
   with the hero's `--hero-base` while a `[data-hero-root]` element is under the
   status bar seam, and with the page background otherwise (re-evaluated on
   scroll). Without this, light mode shows a light bar above a dark hero.
3. **Bottom bleed**: `viewportFit: "cover"` + the translucent blurred bottom nav
   extending through `env(safe-area-inset-bottom)`; content scrolls under it.

Don't try `display: fullscreen` for "more native" — it hides the clock/battery
entirely, which native media apps don't do.

## Elevation & Depth

Depth comes from **lightness steps, not shadows**: background (L 0) → surface
(L 0.08) → card (L 0.12) → muted (L 0.15). Shadows are reserved for true overlays:
`shadow-sm` on cards is acceptable, `shadow-lg` for popovers/dropdowns, `shadow-2xl`
plus the `.ai-container-shadow` glow only for the AI assistant. Sticky bars get
separation from `backdrop-blur` + `border-b`, not shadows. Hero imagery blends into
the canvas with the `--hero-base-rgb` gradients (left-edge on desktop, bottom-up on
mobile) — `--hero-base` must always equal `--background`.

## Shapes

Base radius is 10px (`--radius: 0.625rem`). Cards and modals use {rounded.xl}
(`rounded-xl`); buttons, inputs, and menu items use {rounded.md} (`rounded-md`);
poster/backdrop images use `rounded-lg`; pills, chips, badges, and avatars are
{rounded.full}. Never introduce arbitrary radii (`rounded-[Npx]`) outside the scale.
The one sub-scale radius is {rounded.thumb-xs} (`rounded-[2px]`) for the 14×21 poster
thumb inside a rec card's anchor tag — at that size `rounded-md` turns it into a pill.

## Social signals

The visual vocabulary for personal state, "you vs community", and social proof —
identical on every surface a title appears (cards, carousels, detail, profile).
Finalized 2026-06-16 (`docs/superpowers/specs/2026-06-16-social-signals-consolidation-design.md`).

**One accent, theme-led — no palette.** All personal signals ride a single dulled
accent tone, {colors.sig} (`--sig` = `color-mix(in oklab, var(--brand) 78%, grey)`),
plus neutral/over-imagery white. There is **no multi-hue palette** (we rejected the
Letterboxd green/orange/blue — it fights a single-accent cinematic brand). States are
told apart by **glyph + shape + fill**, never by hue, so they re-tint automatically
when the accent changes.

**Personal-state glyphs** (`--sig`-toned, small):

| State | Glyph |
|-------|-------|
| Watched | grayscale poster + eye/check tick |
| Loved | filled heart in `--sig` |
| Rated | star whose fill is **`%`-filled** in `--sig` (the partial fill encodes the value, e.g. 70% = 3.5★) |
| Watchlisted | bookmark |

**"You" vs "community" must never look the same.** Your rating = a filled `--sig`
star (`%`-filled to your value); the community average = **neutral** (white/muted),
never `--sig`. The two are visually distinct at a glance on the same surface.

**Poster card slots** (`MovieCard`):

- **Top-right** — community vote chip (`vote_average`). Neutral. Unchanged.
- **Bottom-left (inverted-corner scoop)** — the **personal cluster** (`%`-star + heart
  / watched tick / bookmark). When the viewer has state it **supersedes** the
  quality/media badge (Trending/New…); with no viewer state it falls back to that
  badge. This kills the old BL/BR split — the bottom-right user-status badge folds in.
- **Bottom edge** — a **3px hairline progress bar** in `--sig` for in-progress series.
  The bottom-left chip **lifts 3px** so it never overlaps or notches the bar.
- **Whole poster** — grayscale when watched (watched is conveyed by grayscale; the
  chip carries rating/heart).

**Wide card** — the title sits **below** the card (no in-card title), and the same
`--sig` hairline progress bar sits on the bottom edge. *Planned, not built:* a
**footer line of social proof** on the image (`💬 discussing · 👥 friends`). There is
no friends signal yet, and the discussion count renders below the card
(`DiscussionCountBadge`).

**Community data viz** — the rating-distribution **histogram bars use true `--brand`**
(the full-saturation Scarlet), NOT the dulled `--sig`. Only the small personal glyphs
(your star/heart, progress bar) use `--sig`. This keeps the community signal vivid and
the personal signal quiet.

**Counts** — locale-aware via `Intl.NumberFormat` compact notation (renders lakhs /
crore as well as K / M); **never hardcode `K`/`M`**. Apply a **threshold ≥ 5** before
rendering any count (don't show "1 review" / "2 watching") — sub-threshold social
proof reads as negative. Mirrors the existing discussion-badge rule.

**Caveats:**

- **`--brand` is red — destructive actions must not use it.** Delete / block / report /
  remove use {colors.error} / `text-destructive` (or distinct iconography + labels),
  never `--brand`. Audit destructive UI wherever the accent lands.
- Personal/viewer state (your rating, progress, "friends here") **hydrates
  client-side** — it must never bake into ISR-cacheable HTML (see
  `.claude/rules/social-features.md` § HARD INVARIANTS, edge-cache). Global counts are
  cacheable; personal signals are client islands.

## Hover preview & title actions

Cards are **display-only**. Every action on a title lives in ONE shared row,
`TitleActions`, which is rendered in three places with the same order and glyphs.
Spec: `docs/superpowers/specs/2026-10-09-card-hover-preview-overhaul-design.md`.

**Cards** (`MovieCard` poster 2:3, `WideMovieCard` 16:9, both on `movie/card-core.tsx`):
art, the community vote chip (top-right), the bottom-left scoop (personal cluster,
otherwise the quality badge), the `--sig` progress hairline, `CardPendingOverlay`, and
grayscale when watched. No buttons, no hover scale on the card (the scroller's
`overflow-x:auto` clips the y-axis, and the preview now grows out of the card). The
inner image zoom stays because it is clipped by the art. The keyboard focus ring is
drawn **inset** on the art (`ring-inset`), so a scroller can never clip it. Identical on
home, browse, person, library and similar rows.

**The row** — `[leading] · Watched · Watchlist ▾ · Rate · Log · [trailing]`:

| Action | Idle → active glyph | Active fill |
|--------|---------------------|-------------|
| Watched (movie) | `Eye` → `Check` (the "eye/check tick") | brand tint |
| Watched (series) | `ListChecks` + `%` → `Check` when complete; links to the detail page (a series is a watch *position*) | brand tint once tracked |
| Watchlist | `Plus` → `Check`, plus a caret that opens the list picker | brand tint |
| Rate | `Star` → %-filled `PartialStar` + 1–10 score (+ heart) | brand tint |
| Log | `NotebookPen` (movie: "Log to diary", a WATCH; series: "Add a diary note", NOTE-only, because a series-level WATCH derives COMPLETED) | — |

- **hero** variant: the detail action bar, over imagery, with white-alpha recipes.
  Trailer leads, Share trails, and `SeenCluster` supplies the progressive Rate + Diary.
- **compact** variant: the hover preview and the mobile quick-info drawer. These are
  40px round buttons on the themed popover surface using semantic tokens
  (`title-actions/styles.ts`): idle `border-border bg-muted/50`, active
  `border-brand/60 bg-brand/15 text-brand`.
- Behaviour is shared, never per surface:
  - Unmarking a movie with **more than one diary entry asks first** (it deletes them all).
  - Every write goes through `useUserLibrary`, which gates on auth and toasts on
    failure. Analytics fire only after a successful write.
  - Signed-out clicks open the sign-in dialog.

**Hover preview** (desktop fine pointer + keyboard). Do not width-detect touch.
- Trigger:
  - It opens after a 500ms rest on a card. A press in the card cancels it until the
    pointer leaves.
  - Keyboard: a 700ms focus-visible peek. ArrowDown opens it and moves focus inside;
    Esc closes it and returns focus to the card without re-peeking. Shift+Tab on its
    first control closes it and returns to the card; Tab past its last control closes
    it and moves to the next control after the card (it never strands focus at the
    end of `<body>`, where it is portalled).
- Geometry:
  - Width is `clamp(300px, 1.6 × card width, 400px)`, centered on the card.
  - Top sits 8px above the card top, and the preview grows downward. It flips up
    (bottom-anchored to the card) on the **measured** height, and clears the 64px
    navbar + 8.
  - On a viewport too short for it, it pins and the body scrolls inside.
- Surface: `bg-popover border border-border rounded-xl shadow-lg`, `z-50`. Popovers
  and dialogs opened from it portal later, so they stack above it.
- Motion: a ~260ms ease-out grow-out. The clip opens from the card's rect, and a ghost
  of the card's own artwork moves into the art region and fades out. Body rows rise in
  4px with a 40ms stagger. Rows that arrive after it opened (details loading late)
  fade in at once, with no stagger delay, while the panel's clip grows from its old
  box to the new one over 200ms (`growPanel`). The panel never shows its new height
  with the rows still invisible. `prefers-reduced-motion`: a 120ms fade only.
- Title: underlined on keyboard focus of the art link. Hover underlines only after the
  pointer has moved inside the preview, because the preview opens under the resting
  cursor and would otherwise always open underlined.
- Content order:
  - art (backdrop, title, vote chip, badges, progress hairline). This is the only link.
  - meta (year, runtime/seasons, two genres)
  - overview (`line-clamp-3`)
  - `TitleActions`
  - ratings
  - where to watch (logo links)
  - cast
- States:
  - Loading: art, title and actions render from the list item. A skeleton stands in
    for meta + overview ABOVE the actions, at their real heights, so the actions don't
    move when details land. Nothing is reserved below the actions: ratings, where to
    watch and cast are optional, and the panel grows to fit them.
  - Failure: "Couldn't load the details for this title." with **Retry** and
    **View details**. Never an endless skeleton.
- Dismissal:
  - It closes on pointer leave (200ms grace), page scroll, resize, route change and Esc.
  - Scrolling inside it does not close it.
  - Neither does an open popover or dialog launched from it (`usePreviewHold`).

**Mobile / touch**: a long-press (500ms, 10px slop) on any touch pointer, at any width,
opens the Vaul quick-info drawer with the same `PreviewBody` + `TitleActions`. A tap
still navigates. Back dismisses it (`useHistoryDismiss`). Its 40px close button sits
top-right over the art, so in the `drawer` variant the badges and vote chip drop to
`top-4` (the button's centre line) and the vote chip moves to `right-[3.75rem]`, to the
button's left. Never under it.

## Taste profile

The profile taste block (`src/components/features/profile/taste/`, taste v2 spec
2026-10-12 §4) renders the PUBLIC taste snapshot. One card carries the boldness;
Moods and People stay quiet widgets. Existing tokens only, plus the one size noted
below (`h-2` strand track).

- **Copy is numbers + neutral templates (Fable rule).** Axis endpoints are dimension
  labels ("Mainstream" / "Niche"), captions describe titles ("Favourites average the
  top 26% by popularity"), never the person. No archetypes, no "you are a…". All
  templates live in `taste/taste-copy.ts` (tested).
- **Every number is a door.** A poster, an axis end, a mood chip, a person's count:
  tapping it shows the titles behind it. One trigger primitive, `ExploreTrigger`:
  Popover (`w-96`, `max-h-[70dvh]` scroll) on desktop, Vaul Drawer +
  `useHistoryDismiss` on mobile; the body mounts only while open (`next/dynamic`
  bodies). One body recipe, `EvidenceGrid`: 3-column `aspect-[2/3] rounded-lg`
  posters, title under each (`text-xs font-medium text-muted-foreground`
  `line-clamp-1`), and the title's own number when there is one (`text-[11px]
  font-medium tabular-nums text-foreground`). Tappable text carries a dotted
  underline (`underline decoration-dotted underline-offset-4`) — no extra glyph.
  An end/number that has too little behind it renders the same label muted and
  inert (`aria-disabled`, `opacity-60`).
- **Taste card** (`taste.card`, full width, `WidgetCard` titled "Taste" with the
  `Dna` icon; trailing `{n} titles` in the metadata recipe). Desktop: cluster
  posters in a `md:w-[280px]` column on the left, strand + moods on the right;
  mobile stacks posters → strand → moods → buttons.
  - **Cluster posters**: medoid posters `aspect-[2/3] rounded-lg ring-1 ring-border`
    (hover `ring-2 ring-brand/60`). Posters always fill the 280px column on desktop:
    4 overlap at `md:w-[88px]` + `-ml-6`, 3 at `md:w-28` + `-ml-7` (earlier posters on
    top); 2 sit side by side (`md:w-[134px]`) so the column has no empty half. Mobile: a 2–4-column grid with
    the cluster label under each poster (`text-xs font-semibold line-clamp-2`);
    desktop shows the labels as one metadata line (`line-clamp-2`). Labels never
    truncate to one line. A poster is a button → **cluster explorer** (title = the
    label, "{n} titles like {medoid} · {share}% of this profile", ≤12 member
    posters, then "Also" + the cluster's other facets as muted chips; a facet that
    is one of the profile's moods opens that mood). Under 2 clusters the Four
    Favourites stand in, labelled "Four favourites".
  - **Axis strand**: one bipolar track per axis, `h-2 rounded-full bg-muted` (the
    strand track — one step up from the old `h-1.5` so the centre-out fill reads),
    1px centre tick (`h-3 w-px bg-border`), `bg-brand/40` fill from the centre to the
    value, owner marker `size-3.5 bg-brand ring-2 ring-card`. Endpoint labels
    `text-xs font-medium` (nearer end `text-foreground`, far end
    `text-muted-foreground`) are buttons (`min-h-10` mobile / `md:min-h-8`) → **axis
    titles sheet**: "{End} end of this profile", "{n} favourites toward {End}", the
    favourites at that end with each one's number (popularity rank, year, genre
    count, "Rated 9 · TMDB 7.1", mood words). Fewer than 3 examples → the end is
    inert: muted, no dotted underline, `title` + sr-only "Needs 3+ titles at this end". Caption beside the track on desktop (`md:grid-cols-[1fr_14rem]`,
    `line-clamp-2`), below it on mobile. Tracks are `role="meter"` with the caption
    as `aria-valuetext`. The marker itself is never a target.
  - **Top moods**: the three strongest lifted moods/themes as tinted chips (the Moods
    widget's chip, `MoodChip`).
  - **Actions** (`taste-card-actions.tsx`, client island): `Button variant=secondary
    size=sm`, full width stacked on mobile (`min-h-10`), right-aligned on `sm:`.
    **Compare with me** (hidden for the owner; guests → sign-in prompt) and
    **Share** (Web Share API, else copy the profile URL + "Link copied" toast; text =
    the three axis ends farthest from centre + the title count).
- **Compare overlay** (signed-in visitor): the VIEWER's PUBLIC axes as a second,
  hollow marker per track — `size-3.5 rounded-full border-2 border-foreground
  bg-card` (shape, not hue, distinguishes "you" — Social signals rule). It mounts at
  the centre tick and travels to its value once (`transition-[left] duration-300
  ease-out`, `motion-reduce:transition-none`). A legend line appears under the
  strand ("● Ada ○ You", `text-xs font-medium text-muted-foreground`) and captions
  switch to the difference template ("You sit 18 points closer to Niche" / "Same
  spot", `text-foreground`). The button becomes "Hide comparison". A viewer under
  the threshold gets an inline "Rate 10 titles to compare. Start" (opens the
  calibration deck); a viewer with a hidden taste profile gets the privacy hint. The
  cached HTML never carries any of it.
- **Moods & themes** (`taste.moods`, w6) — chips (`rounded-full`, `text-xs
  font-medium`, `min-h-10` mobile / `md:min-h-8`), dotted-underlined label + tabular
  count; the three strongest use the AI-tag tint (`bg-brand/15 text-brand`), the
  rest `bg-muted text-muted-foreground`. Neutral mid-scale values ("Medium
  intensity", "Mixed tone", "Steady pacing", "Emotionally balanced") never display.
- **People** (`taste.people`, w6; titled neutrally like its siblings — "Your
  people" read as the VISITOR's people on someone else's profile) — segmented toggle (`rounded-full bg-muted
  p-1`, active segment `bg-card`), rows `min-h-12`: portrait + name link to the
  person page; the right-aligned metric is a button that opens that person's titles.
  "Highest rated" shows the `text-brand` star + shrunk mean; on mobile the raw
  average and rated count are visible text under it ("4.8 · 3 rated"), not a tooltip.
- **Owner-only hint** below the grid (dashed `rounded-xl border` card) under the
  10-title threshold: "Build your taste profile — {n} of 10 titles counted",
  progress bar, and ONE primary button "Rate 10 titles now" that opens the
  calibration deck (Dialog desktop / Drawer mobile). Hidden-profile copy unchanged.
  Visitors see nothing.
- **Taste match** (signed-in non-owner only, the FIRST element under the hero): one
  `bg-card border rounded-xl` card. Left column (`md:w-72`): "Your taste match with
  {first name}" (`text-sm font-semibold`), the score as the one big element
  (`text-3xl sm:text-4xl font-bold tracking-tight tabular-nums`), one evidence line
  in the metadata recipe ("7 titles both rated · 6 shared loves · favourites 28%
  alike"), then ONE `h-2 rounded-full bg-muted` bar filled to the score and
  segmented by each component's weighted contribution (`bg-brand` / `bg-brand/60` /
  `bg-brand/25`, split by a 2px `border-card` hairline — /70 vs /40 read as one colour
  on the dark canvas; the parts sum to the headline, never three competing
  percentages), a legend of the three labels, and a "How it adds up" toggle that
  shows the honest component numbers. Right column: "You both loved" poster row and
  "You'd argue about" rows, then the action row (in the right column, not a
  full-width footer — the left column is the taller one, so a footer left the right
  half empty): Follow (card variant: `bg-brand` → following `bg-muted border`), the
  Cue pill "Find something for both of us", and "Compare on the strand" (scrolls to
  the Taste card and turns Compare on). A viewer who hid their own taste gets no card
  (the gate is symmetric with Compare).

## Recommendations (home)

Taste v2 (spec `docs/superpowers/specs/2026-10-12-taste-experience-v2-design.md` §3).
Signed-in only, client island under Up Next; guests see nothing. Order: For you →
seeded "More like" rows (under the row they came from) → ≤ 2 "Because you loved"
rows → Taste twins. Rhythm is the home `space-y-10`.

- **The one-why model.** A row heading names a SET of anchors; the small tag under a
  card names WHICH one. Nothing under a card may name a title that is not in its row's
  heading. The `MediaCard` `subtitle` prop is not used by rec rows.
- **For you** — `SectionHeading` + `Sparkles` brand icon; sub-line (metadata recipe)
  "Built from {N} titles you rated, hearted or logged" (`no_index`: "Based on your
  favourites"). Trailing: the Cue pill "Ask Cue" (`CueEntryButton variant="pill"`,
  passed through `MediaScroller headingAction`). Under it the **Tune bar** (below).
- **Because you loved A, B & C** — the heading icon slot holds the anchors' poster
  thumbs OVERLAPPED (`h-8 w-[22px] rounded-md ring-2 ring-background`, `-ml-2` after
  the first) so the plural reads before the text; with 3 anchors the mobile
  (`sm:hidden`) copy is "Because you loved A & 2 more", and 1–2 anchors read in full.
  Mobile clamps at 2 lines (`line-clamp-2 sm:line-clamp-1`) so the count is never the
  clamped part. The thumbs are one button → the row-level Why sheet.
- **More like {title}** — same heading with the seed's thumb; trailing `X` "Remove
  row" (`size-10 md:size-8` ghost icon button). Grows in with `grid-rows 0fr → 1fr`
  260ms + fade; max two at once.
- **Anchor tag** (under a card, `for-you/anchor-tag.tsx`) — a button: 14×21 poster
  thumb ({rounded.thumb-xs}, `bg-muted`) + title, `text-xs font-medium
  text-muted-foreground line-clamp-1`; facet labels use a `Tag` glyph, popular top-ups
  a `TrendingUp` glyph. Hit area `min-h-10` on mobile (`py-2 -my-2`). In because rows
  the tag renders only when the card's anchor is NOT the first heading anchor; seed rows
  never tag. Tap → Why sheet.
- **Not for me** — the documented exception to "cards are display-only": it acts on the
  RECOMMENDATION, not the title, and is rendered by the rec wrapper, never by the card.
  `size-7 rounded-full bg-black/60 text-white/90 hover:bg-black/80` (over imagery) in a
  40px hit area at the card's top-left; fine pointers reveal it on wrapper hover /
  focus-within (120ms opacity), touch shows it always. Dismiss collapses the card
  (WAAPI width/opacity 220ms ease-out; instant with reduced motion) and toasts "Removed
  from your picks · Undo" (8s).
- **Why sheet** — Popover `w-80` (md+) / Vaul Drawer (mobile, Back dismisses). Item:
  anchor row (36×54 thumb, title, "very close / close / near to this pick · 0.61" —
  bucket + the number, `tabular-nums`), "Also near" (≤ 2 small thumbs), "Shares" (≤ 2
  muted chips), then `More like this` (secondary) + `Not for me` (ghost,
  `text-destructive`), then the Cue link "Why would I like this?". Row: the ≤ 3 anchors,
  "and N more titles in this group", "Show all N" → 4-column member poster grid.
- **Tune bar** — the ONE tinted interactive surface on home: a horizontally scrolling
  chip row (`ScrollContainer gap-2`), chips `rounded-full bg-muted text-muted-foreground
  text-xs font-medium px-3 min-h-10 md:min-h-8`; **selected = `bg-brand/15 text-brand
  ring-1 ring-brand/40`**; a chip with zero survivors is disabled (`opacity-40`). Fixed
  chips (Movies, Series, Under 100 min, Lighter, Darker, Before 2000, 2020s) + the
  user's own (top-3 lifted genres, lifted non-English languages, top-2 lifted
  moods/themes) + "Surprise me" (`Shuffle`, spins 360° once, 400ms, motion-safe) +
  "Reset" (when a chip is on) + the Cue link "Steer with words". The row cross-fades
  (`opacity-60` while pending, skeleton cards only after 300ms).
- **Calibration deck** (cold start, replaces the old "Popular in your genres" row) —
  heading "Start your taste profile" + sub-line; a `bg-card border rounded-xl` panel:
  poster `aspect-[2/3]` (`w-[60vw] max-w-[240px]`), progress dots (`size-2`, brand =
  answered, `bg-foreground/15` = to go — `bg-muted` vanishes on `bg-card`) + "4 of 10",
  title (year) + ≤ 2 genres, three buttons (Not for me / Liked it secondary, Loved it
  primary; on mobile a `grid-cols-3` row with the icon over the label, `min-h-14`, so
  none wraps alone) and a "Haven't seen it" link. Buttons are the accessible path;
  swipe (60px) and arrow keys are enhancements — the panel is `tabIndex=-1` and takes
  focus back after an answer, so the keys keep working once a button disables. Exit: `translateX(±40px)`
  / down + fade 200ms; the next card scales `0.96 → 1`; reduced motion = fades only.
- **Taste twins** — `SectionHeading` + one metadata line, horizontal chips: `bg-card
  border rounded-xl p-3 min-h-12 w-[260px]`, `size-10` round avatar (initials
  fallback), name + "{NN}% taste match" (number in `text-foreground tabular-nums`), then
  up to two 28×42 shared-love poster thumbs (`rounded-md`) when the DTO carries them.
- Copy is numbers and titles only — never a sentence about the person (Fable rule).

## Feature pages

Feature pages are the long, designed pages about one universe or one year:
`/universe/{slug}` (Dune, Middle-earth, Avengers: Doomsday) and `/year/{year}`
(2026, 2025, 2024; each with seven lens pages and a year switcher in the dock). On
the site the section is called **Spotlight**: that is the word in the navbar, the
index URL (`/spotlight`) and every label a visitor reads. "Feature page" is the
internal name for one of these pages (`src/lib/features`), never shown, because on
a product site "Features" reads as product features.

They are listed in ONE registry, `src/lib/features/registry.ts`; the `/spotlight`
index, the home Spotlight section, the hero slide, the Spotlight banner on title and
person pages and the
sitemap all read it. `/spotlight` itself is a normal site page, not an immersive one.

### Immersive pages (`/universe/*`, `/year/*`, `/country/*`, `/language/*`)

These routes are the one place the site's quiet system steps back and a page gets its
own art direction. What they MAY do, and nothing else may:

- **Always dark.** The page wrapper carries the `dark` class and a black base in every
  theme, like a hero base. Light mode does not apply inside the wrapper.
- **Scoped per-page tokens.** A page may define its own colours as custom properties
  on its wrapper class, in its CSS module, with a page prefix. They are never global
  and never used outside that page. Current groups:

  | Page | Prefix | Tokens |
  |------|--------|--------|
  | Dune guide | `--u-` | `sand #e3c08d`, `spice #d98a1f`, `bone #f1e9da`, `umber #2a1a0e` |
  | Middle-earth | `--me-` | `gold #c8a24a` (+ `-hi #f7e7a6`, `-lo #6f5216`), `vellum #ece3cc`, `ember #ff6a2b`, `river #2f5568` |
  | Avengers: Doomsday | `--pd-` | `green #39b56a` (+ `-hi #a4f2c3`, `-lo #0d3b22`), `steel #c5ced1` |
  | Year in review | `--yr-` | `bulb #ffcf4a`, `paper #f3ecdf`, `celluloid #1b1510`, plus the dock's layout offsets |

  A new page adds a row here before it adds the tokens.

  **A country or a language in a year** (`/country/{slug}/{year}`,
  `/language/{slug}/{year}`, one template for both) adds NO tokens and no
  typeface: it wears the year review's (`--yr-`, `--font-year-display`) and is
  built from the year review's own pieces (the knockout numerals over stills,
  `YearNumerals`; then the shared kit below: `Intro`, `FigureLine`, `RankedTitles`,
  `GrossList`, `Bar`, the film strip). Its hero is
  the year in numerals, then the flag and "Indian films" (or the language's
  phrase) in the display face, uppercase, then the count as the figure with the
  sentence that says what it counts. It has no dock: a plain row in the flow
  (the way back to Spotlight on the left, the year switcher on the right, as
  40px pills) sits above the numerals, and the wrapper's `md:pt-14` clears the
  condensed navbar. A new section on these pages reuses a year review recipe;
  it does not invent one.
- **A per-page display typeface**, loaded with `next/font` and exposed as a scoped CSS
  variable (`--font-universe-display`, `--font-lore-display` / `--font-lore`,
  `--font-year-display`). Display type only: body copy stays Montserrat unless the
  page's concept needs a text face (Middle-earth uses EB Garamond). The Tengwar
  inscription font is self-hosted in `public/fonts/alcarin-tengwar/` (OFL).
- **The condensed navbar.** On desktop the navbar shrinks to two floating clusters
  (logo left; search and account right) at `h-14` with no bar behind them. It slides
  away while the reader scrolls down and returns on the way up. The nav links are
  hidden there; one small "Spotlight" text link beside the logo is the way back to
  the index. `nav-bar.tsx` decides this from the pathname (`isImmersive`). Mobile
  keeps the bottom nav.
- **Sizes and motion outside the site scale** (display numerals, pinned scroll scenes,
  scroll-driven animation), inside the page only.

What stays mandatory on an immersive page:

- Semantic tokens for everything that is not one of the page's scoped tokens (text,
  borders, cards, chips, focus rings). Hardcoded white/black only over imagery.
- Touch targets ≥ 40px. `dvh`/`svh`, never `vh`. `env(safe-area-inset-*)` on anything
  fixed or sticky, and clearance for the mobile bottom nav.
- A `prefers-reduced-motion` fallback for every animation, and a static fallback
  (`@supports`) for scroll-driven animation. The page must read correctly with all
  motion off.
- **Content in server HTML.** Every number, title and sentence is rendered on the
  server. Canvas, WebGL and scroll effects decorate that content; they never carry it.
- TMDB artwork as `<img>` / `next/image`, never a CSS `background-image` (the
  blocked-TMDB fallback can only reroute an image element).
- Links to titles and people use the site's own detail-page URLs.
- ISR rules: no `auth()`, `headers()`, `cookies()` or `searchParams` in the tree.

### Shared pieces (`components/features/spotlight/`)

The year review, its lens pages and the country and language pages are built from
one kit. Use it; do not copy its markup into a page.

- **The rule.** An explanation of how something is counted (the definition, the
  sample, the vote floor, the caveats) goes in an info note, never as a paragraph
  between two lists. A visible `lead` under a heading is ONE line and states a fact
  ("47 countries, ranked by their own cinema releases in 2026."). Every sentence
  stays in the server HTML either way.
- **`InfoNote`** (`info-note.tsx`): a small "i" button (40px target around a 16px
  glyph, `--muted-foreground`) and the note it opens, labelled "How this is counted".
  It is a native popover (`popover="auto"` + `popovertarget`), not the Radix one, so
  the note is in the server HTML, needs no client JavaScript and opens in the top
  layer above any clip or sticky scene. On phones (and without CSS anchor
  positioning) the note is a card along the bottom of the screen above the bottom
  nav, over a light scrim; from 640px it is anchored under the icon that opened it,
  at most 24rem wide, flipping when it would leave the screen. Escape or a click
  outside closes it. Its content is text and inline elements only.
- **`Intro`** (`intro.tsx`): a section's `SectionHeading` (h2, or h3 inside a hub
  chapter), the note's icon beside it (`children` is the note), and an optional
  `lead` line under it (`text-sm`, muted, `max-w-2xl`). No children, no icon.
- **`FigureLine`** (`figure-line.tsx`): a page's or a chapter's one big number, what
  it counts, and the note on how it was counted beside that unit. The figure's size
  and face come from the caller.
- **`LeadTitle`** (`lead-title.tsx`): the first title of a ranked list, large: its
  16:9 still (the poster when there is none), its rank in the display face, its name,
  the figure it is ranked by, and our AI one-liner when the title has one. The whole
  card is one link and reads complete without the one-liner. `RankedTitles`
  (`year-review/lens-parts.tsx`) is the lead card plus the poster grid of the rest,
  numbered from 2. The box office (year lens, hub chapter, country / language page)
  opens the same way: the #1 film as a `LeadTitle` captioned with its worldwide
  gross and its budget and return (its release date on a scope page), then
  `GrossList` from rank 2 (`start={2}`, `<ol start="2">`), each bar still a share of
  the #1 film's gross. Ranks 2 and 3 keep their one-liner line under the bar.
- **Where AI one-liners appear**: only on the large title cards of the pages
  themselves (lead cards, the first box office rows, the calendar frames, the lore
  page's story-order poster grid, where it is a `text-sm leading-snug
  text-muted-foreground line-clamp-3` line under the year), and never where a
  hand-written sentence is already on the card. Never on the home or `/spotlight`
  panels or the Spotlight banner.
- **`Bar`** (`bar.tsx`): a 10px track and a fill that is a share of it (clamped to 0
  to 1), growing in on scroll where supported. Decorative: the number it draws is
  always printed beside it.
- **Two kit tokens**, set by the page on its wrapper (`.page` in
  `year.module.css`): `--kit-accent`, the lead card's rank numeral (the year review
  sets `var(--yr-bulb)`; white without it, since it sits on the still), and
  `--kit-display`, the face of that numeral (`--font-year-display`; the inherited
  face without it). The bar fill is `--viz-1`, not a kit token.

### Cards and the home section (`/spotlight` and home)

Canonical implementation: `src/components/features/features/spotlight-preview.tsx`
(panels) and `src/app/spotlight/page.tsx` (the index).

- **`/spotlight` page**: `PageMain`; h1 "Spotlight" in the page title recipe with one intro
  sentence (`text-sm text-muted-foreground`, `max-w-2xl`); two `SectionHeading`
  groups: "Right now" (pages tied to a release or a year that has not passed, soonest
  first) and "Any time". Every page is the same rich panel as on the home page (the
  recipe below), never a plain card. Grid: one column on mobile, `md:grid-cols-2`,
  `gap-4 md:gap-6`; when a group has an odd number of panels the last one spans both
  columns from `md` (a full-width panel shows more cards). A year page's lenses are
  chips UNDER its panel (the panel is one link, so they cannot go inside), in a
  `flex flex-col gap-2` wrapper where the panel takes the spare height: each chip its
  own link (`prefetch={false}`), `rounded-full bg-muted text-muted-foreground text-xs
  font-medium px-3 min-h-10 md:min-h-8`. Universe panels have no chips. Then the two
  directories (by country, by language).
- **Home Spotlight section** (`spotlight-preview.tsx` + `spotlight-preview.module.css`)
  — ONE full-width section directly under the hero carousel, above everything else.
  It replaces the old "Features" scroll row: the home page has enough scrollers, and
  this section must not look like one.
  - **At most two panels**: the two pages `selectSpotlight` picks (timely pages
    first, one of each kind before a second of the same kind, ties broken by the
    registry's `spotlightRank`, then `id`). Side by side from `md`
    (`grid gap-4 md:grid-cols-2`), stacked on phones. No horizontal scrolling, no
    arrows, no heading row. The h2 "Spotlight" is `sr-only`; one quiet text link
    under the grid ("More in Spotlight", `text-sm text-muted-foreground`, 40px tall)
    goes to `/spotlight`.
  - **A panel previews the page itself.** It is a miniature of that page's own hero,
    in that page's visual language, not a card about the page:

    | Page | The miniature | Line of figures | Wide cards | Action |
    |------|---------------|-----------------|------------|--------|
    | Year in review | the year's numerals as knockout text over a 4 x 2 wall of stills, with the hairline outline twin | feature films, series, countries | top gross, best film, best series, busiest actor, a director, taking turns | "Open the {year} review" |
    | Prep (Avengers: Doomsday) | the wordmark as knockout text over the cast's faces under the green wash | days until the release, characters, played by more than one actor | two heroes (character, then the actor), then the title with the most heroes in it | "Build your catch-up list" |
    | Guide (Dune) | the two-layer night sky (`DuneSky`) as a 2.3:1 strip, with the wordmark buried between the layers | days until the next release, runtime of the films to watch first, films and series | the films to watch first, then the rest in story order, with the people in several of them | "See the watch order" |
    | Lore (Middle-earth) | "THE ONE RING" on one line with the flat CSS gold band for the O (never the WebGL ring), on the page's glow; the page's tagline is the headline | years, years on the riverbed, years in the films | the bearers in order (bearer, then the actor), with the films between them | "Follow the Ring" |

  - **One art height for every panel, capped.** The art block (the word and its
    image wall, or the drawn scene) is `clamp(6rem, 8cqw + 2.75rem, 9rem)` tall:
    6rem on a phone, about 6rem for two panels side by side on a 1450px
    desktop, never over 9rem. The art is as wide as its own shape makes it at that
    height and is left-aligned with the text under it; it does NOT stretch to the
    panel's right edge (a four-digit year at full width was about 300px tall and
    swallowed the panel, beside a wordmark a third of that). Height first, width
    second: only when the art would be wider than the panel (a long wordmark on a
    phone) is it scaled down to the panel's width. Two different words therefore
    read as a pair. The image wall is the word's own box: never wider or taller.
    How: the word is SVG text in a viewBox exactly as wide as the word, with one x
    position per glyph from measured advance widths (`spotlight-type.ts`), so its
    shape is known; the box is `width: min(100%, art height x shape)` with the
    shape as its `aspect-ratio`. The plate and its outline twin share the viewBox
    and the positions, so they cannot drift.
  - **No kind label.** The art says what the page is. "Year in review" / "Universe"
    stays in the panel's h3 as `sr-only` text.
  - **Shell**: `rounded-xl`, `border` at white 10%, black base, always dark (the
    panel carries `dark`, like the page). Padding `1.25rem`, `1.5rem` from `md`. No
    fixed height: it comes from the content, about 22rem on a 1450px desktop and
    about 24rem on a phone, and the grid stretches the two panels to the same
    height. Sizes come from the panel's width (`container-type: inline-size`),
    never from the viewport.
  - **Two blocks**: the art (holding the panel's one real heading, h3), then the
    body `1rem` under it. The body takes the panel's spare height and the cards
    sit on its floor, so two panels side by side end on the same line.
  - **Body**: headline (`text-base md:text-lg font-semibold tracking-tight`) with
    the action on its right; under them the line of figures; under that the wide
    cards. The action sits beside the headline when the PANEL is at least `36rem`
    wide (a container query, so it holds for a single full-width panel on a tablet
    too); on a narrower panel it goes last, under the cards.
  - **Line of figures**: ONE line of `text-sm` on `text-white/70` that wraps. Each
    figure is its number in the page's display face (`font-extrabold tabular-nums`,
    white) followed by its label. Where the page counts down to a release, "N days
    until {title}" comes first (the server renders the date sentence, the number
    arrives after hydration). The large stacked figures are gone: the cards carry
    the big numbers now, and stacked figures cost the panel a third of its height.
  - **Wide cards** (`SpotlightItems variant="panel"`, `spotlight-items.tsx`): the
    page's top films, series and people, up to twelve from the snapshot, as ONE row
    of 16:9 cards that always fills the panel's width. `grid-template-columns:
    repeat(auto-fit, minmax(clamp(8.75rem, 28cqw, 13rem), 1fr))`, one `auto` row,
    `grid-auto-rows: 0` and `overflow: hidden`: as many cards as fit, stretched to
    the edge, and the rest wrap into rows of zero height. Two on a phone, three in
    each of two panels on a desktop, up to six in a single wide panel. No
    breakpoints, no script, never half a card. Do not go back to a row of many small
    posters: at this size they read as a scroller, which this section must not be.
    - A film or series: its backdrop (`w300`, the poster if TMDB has none) edge to
      edge, a bottom scrim, the figure in the page's display face (`text-lg`,
      800) with its unit beside it in `text-xs`, and the title's name under it
      (`text-xs font-medium`, one line).
    - A person: their portrait at its own 2:3 on the left, full height, and two
      lines beside it on a tint of the page's accent (`color-mix` at 20% to 6% on
      black): the strong line (`text-base`, two lines at most), then the quiet one.
    - `rounded-lg`, a white 12% hairline, `0.625rem` between cards. Cards are not
      links: the panel is the one link.
  - **Action**: the hero-slide pill (`h-10 px-4 rounded-md bg-white/15 text-white
    text-sm font-medium`, `group-hover:bg-white/25`). It is a `span`: the WHOLE panel
    is one `<a>` (`prefetch={false}`), with a `ring-2 ring-ring ring-offset-2` focus
    ring on the panel.
  - **No live data.** Every image path and figure comes from the generated snapshot
    (`FEATURE_PREVIEWS` in `src/lib/features/links.generated.ts`). The page makes
    no call for this section, and the panels carry no AI one-liner (those belong on
    the pages' own large title cards).
  - **Images**: `next/image`, `unoptimized`, lazy (nothing here is the LCP), TMDB
    `w300` stills and backdrops and `w185` faces. If TMDB is blocked and the
    fallback also fails, the knockout shows the page's flat colour (bulb yellow,
    Doom green) instead.
  - **Fonts**: the page's display face, declared with `preload: false`
    (`spotlight-fonts.ts`) so only the faces of the rendered panels are fetched.
  - **Motion**: none. No canvas, no WebGL, no scroll effects, no entrance animation
    (the section is below the fold); the only client code is the countdown.
  - The art rules are copies of the pages' hero rules, re-drawn to fit a panel (see
    the header of the CSS module). When a page's hero changes, change its panel.
- **Hero slide** (`feature-hero-slide.tsx`) — a feature page as a slide in the home
  hero carousel, for registry entries with `hero: true` while they are timely.
  **No page has one today.** The 2026 review had a slide until 2 Dec 2026; it was
  turned off (`hero: false`) because the Spotlight section shows the same page as a
  panel directly under the hero, and the two said the same thing twice. Rule: never
  give a slide to a page that is one of the two Spotlight panels. The carousel still
  supports feature slides for a page that is not. When one is on: it is
  never slide 0 (that stays a title: the LCP image). Backdrop: the registry's exact
  TMDB path with the same placement and gradients as a title slide. Content, in the
  hero content column: kind as an overline (`text-xs font-semibold uppercase
  tracking-wider text-white/70`), title in the display recipe (`text-3xl sm:text-4xl
  lg:text-5xl font-bold tracking-tight text-white line-clamp-2`), blurb (`text-sm
  text-white/90 line-clamp-2 max-w-xl`), and one link: `h-10 px-4 rounded-md
  bg-white/15 hover:bg-white/25 text-white text-sm font-medium backdrop-blur-sm`.
- **Spotlight banner** (`feature-links.tsx`, movie / series / person pages) — the
  way back from a title or person to the Spotlight pages that refer to it. It
  renders only when one does. It replaced a small "Featured in" chip strip that sat
  about 1,900px down the page, under the cast and the collection, where nobody saw
  it. A backlink has to be seen, so it is a banner and it sits high.
  - **Where**: movie and series, directly above the Overview card (after the action
    bar and the community row, before Top Cast). Person: directly under the hero.
  - **Banner**: one link (`prefetch={false}`), a strip of the Spotlight page
    itself: always dark (it carries `dark`), `rounded-xl`, white 10% border, black
    base, in the page's own palette and display face (`spotlightTheme`), with a
    `ring-2 ring-ring ring-offset-2` focus ring. The registry's backdrop (a lazy
    `<img>`, `w780`, 55% opacity) sits behind the copy and fades into the black.
    - **Copy**: the eyebrow "In the spotlight" (`text-xs font-medium`, in the
      page's accent), the page's title set like its wordmark (the display face,
      capitals, `text-2xl`; `text-3xl` for Dune's hairline face), its one-line blurb
      (`text-sm text-white/75 line-clamp-2`), then the action.
    - **Poster tiles** (`SpotlightItems variant="banner"`): the same top items as
      the home panel, as small 3:4 tiles (posters and faces) with one line under
      each. The tile for the page you are on has a 2px ring in the page's accent
      and says "This film" or "This show" (a person keeps their line), so the
      banner shows where this title sits on the page it opens. It is moved to the
      front only when it would be past the fourth tile.
    - **Layout** answers to the banner's own width (container queries). Under
      `40rem`: copy, then a row of tiles that fills the width (five on a phone),
      with the backdrop fading downwards. From `40rem`: copy on the left (`16rem`,
      `20rem` from `56rem`) and fixed-size tiles (`3.5rem` to `4.25rem` wide)
      filling everything to its right, as many as fit, against the right edge, with
      the backdrop fading to the right. Same one-row grid as the panel's cards.
  - **Action**: the panel's pill (`h-10 px-4 rounded-md bg-white/15 text-white
    text-sm font-medium`, `group-hover:bg-white/25`) with an arrow. A `span`: the
    banner is the target. Its label comes from the page's kind and template, never
    per title: "Open the {year} review", "Open the {name} guide", "Build your
    {wordmark} catch-up list".
  - **One or two**: one banner is full width, about `9.75rem` tall on desktop and
    `17.5rem` on a phone. Two (a title in two pages) sit side by side from `md`
    (`grid gap-3 md:grid-cols-2`). Never more than two: a timely page first, then a
    universe before a year in review.
  - **Heading**: none on screen (the eyebrow says it); an `sr-only` h2 "In the
    spotlight" keeps the page outline. Sentence case, never a tracked-caps label.
- **Navigation** — "Spotlight" (the `Spotlight` icon) is a desktop navbar item, lit
  on `/spotlight`, `/universe/*` and `/year/*`. The mobile bottom bar has no free
  slot, so it is the first row of the mobile menu sheet, for signed-in and signed-out
  visitors.
- Copy: plain sentence case. No em dashes and no middle-dot separators.

## Components

- **Buttons** — shadcn `Button` only. Primary actions use the default (inverted
  white-on-black in dark mode); brand-colored buttons are reserved for the single
  most important action on a screen. Icon buttons on mobile need `size-10` minimum.
- **Chips/badges** — `Badge` with `rounded-full`; metadata chips use
  `bg-muted text-muted-foreground`; AI/standout tags may tint with `bg-brand/15
  text-brand`.
- **Cards** — `bg-card border rounded-xl`; poster cards are bare images with
  `rounded-lg` and overlay actions, not boxed cards.
- **Sticky filter/tool bars** — the `sticky-bar` recipe from Layout: full-bleed,
  `bg-background/95 backdrop-blur-sm border-b`, sits flush under the navbar on
  desktop and at `top-0` on mobile (with safe-area padding). Filters open in a
  `Drawer` on mobile, persistent sidebar on `md:`+.
- **Dialogs vs Drawers** — confirmation/forms use `Dialog` on desktop; on mobile
  EVERY slide-up surface is a **Vaul `Drawer`** (`isMobile ? <Drawer> : <Dialog>`),
  never a centered `Dialog` or a Radix `Sheet side="bottom"` — Vaul gives native
  drag-down-to-dismiss, scrim tap, and spring motion. Every mobile overlay MUST
  wire the hardware/gesture Back button to close (not navigate the page) via
  `useHistoryDismiss(open, onClose)` (`src/hooks/use-history-dismiss.ts`); see
  `.claude/rules/pwa-mobile.md` → "Mobile overlays".
- **Scrollers** — horizontal media rows use `media-scroller` with `gap-4`,
  `scrollbar-hide`, edge-fade, and arrow buttons hidden on touch devices.
- **Navigation pending** — card links in grids/carousels use `prefetch={false}`
  (the server cannot absorb viewport prefetch storms), so every internal card
  link must give instant click feedback instead: `CardPendingOverlay` (a
  `bg-black/50` dim over the image + a centered 28px spinner ring,
  `border-white/30` with a `border-t-brand` tip) rendered inside the card's
  `relative` image container, as a descendant of the `<Link>`. Text/button
  links use `InlinePendingSpinner` (16px, `currentColor`). Both fade in only
  after a **150ms delay** (`.nav-pending-in` in `globals.css`) so fast/cached
  navigations never flash a spinner. Hardcoded white/black is correct here —
  the overlay sits over imagery.
- **Navigating out of an overlay** (search palette, drawers) never closes first
  and pushes after: it calls `navigateFromOverlay(router, href)`
  (`@/hooks/use-history-dismiss`) inside `useTransition`, keeps the overlay open
  with a 2px indeterminate `bg-brand` bar along its top edge (`.search-nav-progress`,
  150ms-delayed via `.nav-pending-in`) while the destination renders, and closes
  when the transition ends. On mobile this replaces the overlay's synthetic
  history entry, so Back still returns to the origin page.
- **Pointer cursor** on every enabled clickable comes from one base rule in
  `globals.css` (Tailwind v4 preflight leaves buttons at `cursor: default`). Do
  not sprinkle `cursor-pointer`; a custom clickable needs a real `<button>` or a
  `role`.
- **Small visual targets get an invisible 40px hit area** instead of growing the
  visual (a `before:absolute before:-inset-*` pseudo on a `relative` control), as
  on watch-provider icons and rating badges.
- **Floating bottom-center zone is reserved for the AI assistant** (idle bubble at
  `bottom-6` desktop / `bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))]`
  mobile, z-50 — the mobile offset tracks the gesture-bar inset because the bottom
  nav grows by it under edge-to-edge). Transient overlays (install banner, toasts)
  must not occupy it: dock bottom-right on desktop, or sit above the bubble zone
  (`bottom-[calc(8rem+safe-area)]`) on mobile.
- **AI chat window controls** — X always dismisses to the bubble and never clears
  the conversation; "New conversation" (RotateCcw, shown only when a conversation
  exists) is the sole destructive action. Desktop minimal view: Send · Expand · X.
  Desktop expanded header: New · Collapse · X. Mobile drawer header: New ·
  ChevronDown (plus swipe/scrim dismiss).
- **shadcn/ui primitives in `src/components/ui/` are read-only** — wrap, don't edit.

### Code mapping

The recipes above have canonical implementations — **import them, never retype the
class strings**:

| Recipe | Import |
|--------|--------|
| Page shell (non-hero pages) | `<PageMain>` — `@/components/features/layout/page-main` |
| Section heading + header row | `<SectionHeading>` — `@/components/features/layout/section-heading` |
| Sticky bar, hero tagline, overline label, page padding constants | `@/lib/design` |
| Navigation pending overlay / inline spinner | `CardPendingOverlay`, `InlinePendingSpinner` — `@/components/features/layout/nav-pending` |
| Title action row (watched / watchlist / rate / log) | `TitleActions` — `@/components/features/media/title-actions/title-actions` |
| Title preview content (hover preview + quick-info drawer) | `PreviewBody` — `@/components/features/hover-card/preview-body` (lazy: `lazy-preview-body`) |
| Card core (personal state, overlays, inset focus ring) | `useCardPersonalState`, `CardArtOverlays` — `@/components/features/movie/card-core` |
| Home Spotlight section and its panels (also every page on `/spotlight`) | `SpotlightSection`, `SpotlightPanel` — `@/components/features/features/spotlight-preview` |
| Spotlight banner (title and person pages) | `FeatureLinks` — `@/components/features/features/feature-links` |

When a recipe changes here, change its canonical implementation in the same commit
(and vice versa). `.claude/rules/design-system.md` is the enforcement rule.

## Do's and Don'ts

- **Do** derive every offset from the navbar facts (mobile: none / desktop: 64px).
  Audit any `pt-14`/`pt-24`/`top-14` as a bug.
- **Do** add `sm:` step-downs to any text ≥ `text-3xl` and `line-clamp` to any text
  block inside a height-constrained container (heroes, cards).
- **Do** keep `next/image` `unoptimized` for CDN images — the EC2 box must not run
  sharp; the CDN already serves WebP (see `.claude/rules/performance.md`).
- **Don't** hardcode colors (`text-white`, `bg-zinc-900`) except over imagery.
- **Don't** use `100vh` — always `dvh`/`svh`.
- **Don't** use `ssr: false` on hero/LCP elements, and don't lazy-load the LCP image.
- **Don't** invent new font sizes, radii, shadows, or spacing values outside the
  scales above; if a new value seems necessary, update this file first.
- **Don't** modify `src/components/ui/` (shadcn) — compose on top.
