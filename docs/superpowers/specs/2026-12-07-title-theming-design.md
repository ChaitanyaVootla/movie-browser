# Title theming: per-title colors, effects and props

Status: experiment, local only (Dec 7 2026). Nothing shipped.

## What it is

Every movie and series page takes its look from the title itself:

1. **Colors** from the art: an accent (`--brand`), a second hue, and the hero's
   base color. Computed from the poster, backdrop and logo.
2. **Effects**: up to three layers over the hero, picked per title.
   - Air: canvas particles (dust, snow, rain, rain on glass, ash, embers,
     fireflies, petals, leaves, bubbles, sand, spores, stars, confetti,
     lanterns, orbs, smoke, fog).
   - Light: CSS (god rays, anamorphic flare, projector, neon, police lights,
     lightning, candlelight, water light, aurora, golden hour, searchlight,
     stage spotlight).
   - Film: CSS (grain, VHS, CRT, halftone, glitch, paper, vignette, color
     fringe, sepia).
3. **Skins** for big titles: hand-made art (Interstellar's black hole behind the
   logo, Stranger Things' string lights).

Review tool: `/design/title-fx` (every effect, plus 24 titles with switchable
layers and a Fits / No verdict that copies out as JSON).

## Decisions so far

- **Accent source order**: the logo's spot color (if it has one and it is not
  metallic gold or beige), else the poster + backdrop by *salience*
  (chroma³ × √area), skipping warm neutrals (skin, brick, sand, tungsten). A
  black-and-white image with one colored element uses that element (the red
  coat). Lightness and minimum chroma are fixed per hue band so every accent
  reads on black and golds never go khaki.
- **Hero base** = a very dark color whose hue comes from the strip of the
  backdrop the hero fades into (left fifth, bottom sixth), so the fade has no
  seam. It is also the start of the glow that runs ~1000px down the page
  (dithered with faint noise against banding). Dark theme only.
- **Accent placements** (from a design critique of 24 titles): Trailer button
  filled, Watch pill hairline and glyph, plus the existing chips, rating bars and
  links. Tier badges (All Time Great, Blockbuster) stay neutral.
- **Effects pick**: a hand-picked combo wins (`CURATED` in
  `src/lib/title-fx/pick.ts`); else rules over genres, year, AI mood/vibes/themes
  and the overview. Words outrank genres; old films get the projector; 1980s-90s
  titles lean VHS; black-and-white art never gets colored particles.
- **Scroll**: particles move by depth as the page scrolls (near ones faster);
  the backdrop drifts and scales slightly and the effects ease out as the hero
  leaves (native scroll-driven CSS on the page timeline, off under reduced motion).
- **Cost**: particle engine is lazy-loaded, sprites prebaked, DPR capped at 1.5,
  pauses off screen and in hidden tabs, one still frame under reduced motion.

## Before this can ship

1. **Move palette computation off the render path.** Today the page fetches and
   decodes the poster, backdrop and logo on a cache miss. Compute it in the
   hydration background refresh and store it on the title row
   (`movies.palette` / `series.palette` JSON, versioned), so a render never
   fetches art. Backfill the top titles with a script.
2. Light theme pass (only dark is designed).
3. Mobile performance check on a mid-range Android (particle counts, blend modes).
4. DESIGN.md: the title-theming recipe (accent placements, base, effect layers).
5. Decide whether the title's accent overrides a viewer's chosen accent
   (today it does, like profile pages).

## Later: AI styling extraction

The enrichment prompt (`src/server/services/enrichment/prompts.ts`) already
returns mood, vibes and themes. Add a `STYLE` block that chooses from the
catalog directly, with a reason, so rules become the fallback:

```json
{ "style": {
    "air": "sand",            // one of ATMOSPHERES or null
    "light": "sunset",        // one of LIGHTS or null
    "film": "grain",          // one of TEXTURES or null
    "accent_hint": "spice orange", // free text, used only to break palette ties
    "era": "1980s",           // drives VHS / projector
    "motifs": ["desert", "sandworms", "prophecy"], // candidates for props
    "reason": "Desert epic: blowing sand and low sun."
} }
```

Validate against the catalog ids (drop unknown values). Only new or refreshed
enrichments get it, so no extra Bedrock cost beyond a few output tokens. The
`/design/title-fx` verdicts are the eval set for the prompt.

## Later: props for big titles

Hand-made, our own drawings, never studio logos or fonts:

- **Interstellar**: black hole (done); the dust settling into lines like the
  bookshelf scene when you hover the logo.
- **Stranger Things**: string lights (done); hovering a bulb lights the next
  ones in sequence, like a message.
- **Squid Game**: a dalgona shape (circle/triangle/star/umbrella) that cracks
  along its outline when clicked.
- **Dune**: sand ripples under the logo that react to the cursor; a distant
  thumper rhythm in the ripples.
- **Barbie**: sparkle trail behind the cursor in the hero.
- **The Last of Us**: vines that slowly grow over the hero's edges as you stay.
- **Spirited Away**: soot sprites carrying star candy across the bottom edge.
- **Oppenheimer**: a single bright flash and shockwave ripple when the trailer
  starts.
- **Wednesday**: a hand that drums its fingers on the hero edge.

Props live in the skins registry (`src/lib/title-theme/skins.ts`), are
lazy-loaded, decorative only (`aria-hidden`, no keyboard traps), and off under
reduced motion.

## How each layer is built (Dec 7 2026, after a design review and a rebuild)

- **Protected zone**: one mask on the effects box (`title-fx.module.css`): about
  20% strength over the logo and text column, nothing under the desktop navbar,
  20% below the image on phones. Effects never need to know the layout.
- **Air**: canvas-2D particle engine, `src/lib/title-fx/particles/**` (simplex +
  curl noise, depth of field, layered noise haze for sand/smoke/fog). About 1 ms
  a frame.
- **Light**: canvas-2D light engine, `src/lib/title-fx/light/**`, which samples
  the backdrop for its brightest point (god rays, flare, low sun).
- **Film**: SVG filters applied with `backdrop-filter: url(#…)` to the real
  composited hero (`texture/**`, `src/lib/title-fx/texture/**`). It is portalled
  next to the effects box because a blend-mode sibling inside the box would hide
  the hero from the filter. Chromium only; Safari and Firefox get CSS fallbacks.
  It recomputes whenever something under it animates, so measure it on real
  hardware.
- **Water**: WebGL2 (`water/**`, `src/lib/title-fx/water/**`): caustics by ray
  refraction through a wave surface, added as light and kept off busy areas
  like faces; rain on glass refracts the hero's own backdrop inside each drop.
- **Black hole**: WebGL2 geodesic ray tracer (Schwarzschild; the deflection
  table comes from the Binet equation; Doppler and gravitational redshift
  follow James et al. 2015), `title-theme/black-hole/**`, with a dark band
  behind the logo letters.

Every WebGL and canvas layer is lazy-loaded, renders at reduced resolution,
caps its frame rate, pauses off screen and in hidden tabs, and draws one still
frame under reduced motion.

## Files

- Colors: `src/lib/title-theme/{color,palette,skins}.ts`,
  `src/server/services/title-theme.ts`,
  `src/components/features/title-theme/*`
- Effects: `src/lib/title-fx/{catalog,pick}.ts`, `src/lib/title-fx/{particles,light,texture,water}/**`,
  `src/components/features/title-fx/**`
- Lab: `src/app/design/title-fx/*`
- Tests: `src/lib/title-theme/title-theme.test.ts`
