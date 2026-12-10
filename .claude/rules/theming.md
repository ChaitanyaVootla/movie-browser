---
paths:
  - "src/app/globals.css"
  - "src/stores/preferences.ts"
  - "src/components/providers/color-palette-provider.tsx"
  - "src/components/features/auth/settings-menu.tsx"
  - "src/components/features/auth/user-menu.tsx"
  - "src/components/features/layout/theme-toggle.tsx"
  - "src/components/features/media/hero-backdrop-shell.tsx"
  - "src/components/features/media/media-backdrop.tsx"
---

# Theming System

## Architecture

The app uses a 3-tier theming system:

1. **Mode** (light/dark/system) - Handled by `next-themes`
2. **Style** (background aesthetic) - Handled by Zustand + CSS classes
3. **Accent** (brand color) - Handled by Zustand + CSS classes

## CSS Variables

### Color Space
All colors use **OKLch** for perceptual uniformity:
```css
--brand: oklch(0.59 0.235 22);  /* Scarlet — default accent (dark). lightness, chroma, hue */
```

### Key Variables

| Variable | Purpose |
|----------|---------|
| `--background` | Page background |
| `--foreground` | Text color |
| `--brand` | Accent/brand color — default **Scarlet** `oklch(0.59 0.235 22)` (dark) / `oklch(0.52 0.215 22)` (light); white `--brand-foreground` (specs/2026-06-16-social-signals) |
| `--brand-rgb` | RGB values for gradients (space-separated: `234 36 52` dark / `200 30 46` light) |
| `--sig` | Dulled personal-signal tone (social signals on cards) — `color-mix(in oklab, var(--brand) 78%, #8a8a8a)`; references `--brand` so it re-resolves per mode/accent. See DESIGN.md → Social signals. |
| `--viz-1` … `--viz-6` | Categorical data-viz palette (admin charts). **Accent-independent** — never overridden per `.accent-*`, unlike `--chart-1…5`, because an accent turns those into five shades of one hue at dark-tuned lightness (illegible categorical series, invisible on a light card). Light + dark steps only. See DESIGN.md → Colors → Data viz palette and `.claude/rules/analytics-system.md`. |
| `--hero-base` | Hero section background (oklch) |
| `--hero-base-rgb` | Hero gradient RGB (space-separated) |

### Hero Gradient Variables
For gradients to work with CSS variables, use space-separated RGB:
```css
--hero-base-rgb: 0 0 0;  /* NOT 0, 0, 0 */
```

Usage in gradients (modern `/` alpha syntax):
```javascript
background: `linear-gradient(to right,
  rgb(var(--hero-base-rgb)) 0%,
  rgb(var(--hero-base-rgb) / 0.7) 10%,
  transparent 30%)`
```

## Style Variants

Applied via `.style-*` classes on `<html>`:

| Style | Description | Background |
|-------|-------------|------------|
| default | Pure Black (OLED) | `oklch(0 0 0)` |
| dim | OLED-adjacent | `oklch(0.08 0 0)` |
| charcoal | Softer dark | `oklch(0.16 0 0)` |
| slate | Blue-tinted grey | `oklch(0.18 0.006 260)` |
| warm | Sepia-tinted | `oklch(0.12 0.015 60)` |
| cool | Blue-tinted | `oklch(0.12 0.015 250)` |
| cream | Light mode warm | `oklch(0.97 0.01 85)` |

**Critical**: `--hero-base` and `--hero-base-rgb` MUST match `--background` for seamless gradient blending.

## Accent Colors

Applied via `.accent-*` classes on `<html>`:

| Accent | Description | Dark Mode Brand |
|--------|-------------|-----------------|
| default | Cinematic red (Scarlet) | `oklch(0.59 0.235 22)` |
| midnight | Electric blue | `oklch(0.72 0.24 255)` |
| forest | Spring green | `oklch(0.75 0.26 145)` |
| golden | Bright yellow | `oklch(0.92 0.22 95)` |
| ocean | Tropical cyan | `oklch(0.82 0.17 195)` |
| sunset | Vibrant orange | `oklch(0.8 0.24 50)` |
| violet | Playful purple | `oklch(0.75 0.28 295)` |
| rose | Fun pink | `oklch(0.78 0.26 350)` |

## State Management

### Preferences Store (`src/stores/preferences.ts`)

```typescript
type BackgroundStyle = "default" | "charcoal" | "slate" | "dim" | "warm" | "cool" | "cream";
type AccentColor = "default" | "midnight" | "forest" | "golden" | "ocean" | "sunset" | "violet" | "rose";

interface PreferencesState {
  cardDisplayMode: CardDisplayMode;
  backgroundStyle: BackgroundStyle;
  accentColor: AccentColor;
}
```

### ColorPaletteProvider

Applies style and accent classes to `document.documentElement`:
```typescript
// On style change
html.classList.remove(...STYLE_CLASSES);
if (style !== "default") html.classList.add(`style-${style}`);

// On accent change
html.classList.remove(...ACCENT_CLASSES);
if (accent !== "default") html.classList.add(`accent-${accent}`);
```

## Hero Section Gradients

### Left Edge Gradient (Desktop)
Fades from solid hero-base on left to transparent on right:
```javascript
background: `linear-gradient(to right,
  rgb(var(--hero-base-rgb)) 0%,
  rgb(var(--hero-base-rgb) / 0.9) 3%,
  rgb(var(--hero-base-rgb) / 0.7) 8%,
  rgb(var(--hero-base-rgb) / 0.4) 15%,
  rgb(var(--hero-base-rgb) / 0.15) 25%,
  transparent 35%)`
```

### Bottom fades (mobile + desktop) — use the classes, never an inline gradient
`.hero-bottom-fade` (mobile) and `.hero-bottom-fade-desktop` (desktop) in
`globals.css`. Both END in the fully opaque colour beneath them on an eased
(smoothstep) ramp. The mobile one is solid `--hero-base` for
`--hero-fade-overlap` (default 2rem = the shell content block's `-mt-8`;
`MediaBackdrop` sets 3rem for its `-mt-12`), because that block is opaque and
cuts any ramp still translucent at its top edge. Dec 2026: the old inline ramp was
cut at ~86% and the desktop one stopped at 70%, a 0.03-0.26 OKLch L step under
bright stills (Breaking Bad's desert, Gladiator's wheat). Pinned by
`media/hero-fade.test.tsx`; recipe in DESIGN.md → Hero fades.

## Tailwind Utilities

```css
.bg-hero-base {
  background-color: rgb(var(--hero-base-rgb));
}
```

Use `bg-brand`, `text-brand`, `border-brand` for accent-colored elements.

## Adding New Themes

1. Add type to `BackgroundStyle` or `AccentColor` in preferences store
2. Add CSS class in globals.css (`.style-*` or `.accent-*`)
3. Add to `STYLE_CLASSES` or `ACCENT_CLASSES` in ColorPaletteProvider
4. Add option to settings menus (settings-menu.tsx, user-menu.tsx, theme-toggle.tsx)
5. **For styles**: Ensure `--hero-base` equals `--background` for seamless gradients
6. **For accents**: Include `--brand-rgb` for glow effects

## Automatic title palette: hand-tuned hue rules (Dec 2026)

The per-title accent for titles without an authored look comes from OUR code, not a
library: `src/lib/title-theme/palette.ts` (sharp only decodes and resizes the poster,
backdrop and logo in `server/services/title-theme.ts`). It buckets pixels by OKLch hue,
prefers the logo's spot colour, then the art's most salient hue, and re-lights the winner
at a fixed lightness per hue band (`stepsFor`). The hand rules in it are judgement calls,
and each one can misfire. Seinfeld went neon green (Dec 10 2026) because "olive 90-110 ->
moss green 122" also caught its vivid yellow ellipse (hue 97, chroma 0.17). The rule is now
`readsGreen`: art only, never a logo; muted (chroma < 0.10) anywhere in 90-110, or short of
vivid (< 0.14) at 100-110 (Alien's egg glow); a muted printed yellow below 100 stays yellow
(Psycho). The metallic band runs to hue 110 (a dark brushed-gold logo, The Force Awakens 107,
no longer sets the accent). 95-110 is lit at the yellow step.

**Library check (Dec 10 2026): we keep this code.** Google's Material Color Utilities was
scored against it on 112 titles (`.superpowers/sdd/2026-12-07-title-looks/palette-eval-report.md`):
ours 82 right / 5 wrong, Material 36 / 19, our selection + Material re-toning 45 / 8. Material's
scorer is wallpaper-tuned (big areas win: brick over Joker's suit, sky over Barbie's pink), its
tone-80 re-lighting turns every red pastel salmon, and its quantizer is non-deterministic.

When a title's accent looks wrong: reproduce it with `analyzeArt` + `buildPalette` on the real
TMDB images (the harness `palette-eval/a-only.mts` runs prod's pipeline over the cached eval
titles; diff before/after so a fix moves only the titles you meant), pin the case in
`title-theme.test.ts` (prove the test FAILS on the old rule), fix the rule, and bump
`PALETTE_VERSION` (cached palettes key on it). A title that one rule cannot fix without moving
others (Spider-Man 2002: amber city light narrowly beats the red suit) gets an authored look.
