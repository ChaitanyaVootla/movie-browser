import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroBackdropShell } from "./hero-backdrop-shell";
import { MediaBackdrop } from "./media-backdrop";
import { oklchToRgb } from "@/lib/title-theme/color";

/**
 * The hero picture must end in EXACTLY the base colour (DESIGN.md → Hero fades).
 * Dec 2026: the mobile content block (bg-hero-base, pulled up over the image by
 * -mt-8) cut the bottom fade at ~86% opacity, so bright stills (Gladiator's wheat,
 * Breaking Bad's desert) showed a hard lightness step of up to 0.13 OKLch L above the
 * logo; on desktop the bottom fade stopped at 70% and the page below started solid.
 * Invisible to typecheck and to a glance at the code: pin the geometry here.
 */

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function rule(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} exists in globals.css`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("\n  }", start));
}

const REM = 16;
/** `-mt-8` → 32px, `-mt-12` → 48px (Tailwind spacing: n × 4px). */
function pullUpPx(el: Element): number {
  const m = /(?:^|\s)-mt-(\d+)(?:\s|$)/.exec(el.className);
  expect(m, `content block has a -mt-* pull-up: "${el.className}"`).not.toBeNull();
  return Number(m?.[1]) * 4;
}

function overlapPx(fade: Element): number {
  const m = /\[--hero-fade-overlap:([\d.]+)rem\]/.exec(fade.className);
  if (m) return Number(m[1]) * REM;
  const def = /var\(--hero-fade-overlap, ([\d.]+)rem\)/.exec(rule(".hero-bottom-fade"));
  return Number(def?.[1]) * REM;
}

describe("hero fades end in the solid base colour", () => {
  it("mobile fade is solid --hero-base from the bottom up to the overlap, then eases out", () => {
    const r = rule(".hero-bottom-fade");
    // solid base at 0 AND at the overlap: the content block's top edge meets an opaque row
    expect(r).toMatch(/rgb\(var\(--hero-base-rgb\)\) 0,\s*rgb\(var\(--hero-base-rgb\)\) var\(--hero-fade-overlap, 2rem\),/);
    // eased start: the first step past the overlap is still nearly opaque (zero slope)
    expect(r).toContain("rgb(var(--hero-base-rgb) / 0.972) calc(var(--hero-fade-overlap, 2rem) + 0.5rem)");
  });

  it.each([
    ["HeroBackdropShell", <HeroBackdropShell key="s" mediaId={98} mediaType="movie"><p>content</p></HeroBackdropShell>],
    ["MediaBackdrop", <MediaBackdrop key="m" item={{ id: 98, title: "Gladiator", backdrop_path: "/x.jpg" }} mediaType="movie"><p>content</p></MediaBackdrop>],
  ])("%s: the fade's solid overlap covers exactly the content block's pull-up", (_name, ui) => {
    const { container } = render(ui);
    const fade = container.querySelector(".hero-bottom-fade");
    expect(fade).not.toBeNull();
    const content = container.querySelector(".z-10.bg-hero-base");
    expect(content).not.toBeNull();
    if (!fade || !content) return;
    expect(overlapPx(fade)).toBe(pullUpPx(content));
  });

  it("desktop bottom fade reaches a fully opaque --background at the hero's last row", () => {
    const r = rule(".hero-bottom-fade-desktop");
    expect(r).toMatch(/to top,\s*var\(--background\) 0%,/);
    // eased, not linear: the first step up from the edge is still nearly opaque
    expect(r).toContain("color-mix(in oklab, var(--background) 97.2%, transparent) 10%");
    expect(r).toContain("height: var(--hero-fade-desktop);");
    const { container } = render(<HeroBackdropShell mediaId={98} mediaType="movie" />);
    const desk = container.querySelector(".hero-bottom-fade-desktop");
    expect(desk?.getAttribute("data-overlay")).toBe("light");
    // no leftover Tailwind gradient that stops short of opaque
    expect(container.innerHTML).not.toMatch(/from-background\/\d+/);
  });

  /* Dec 2026: at 8% (~45px) the fade took a bright sea or desert to the base colour
     so fast that the ramp read as a dark band with a line under it. Dark mode fades
     over 22% of the hero; light mode keeps 8% (dark hero on a light page). */
  it("dark mode fades over a tall share of the hero, light mode over a short one", () => {
    const root = rule(":root");
    const dark = rule(".dark");
    const pct = (block: string) => Number(/--hero-fade-desktop: (\d+)%;/.exec(block)?.[1]);
    expect(pct(dark)).toBeGreaterThanOrEqual(18);
    expect(pct(root)).toBeLessThanOrEqual(10);
  });

  it.each([
    ["HeroBackdropShell", <HeroBackdropShell key="s" mediaId={98} mediaType="movie" />],
    ["MediaBackdrop", <MediaBackdrop key="m" item={{ id: 98, title: "Gladiator", backdrop_path: "/x.jpg" }} mediaType="movie" />],
  ])("%s: the picture's left edge uses the eased .hero-left-fade (no inline curve)", (_name, ui) => {
    const { container } = render(ui);
    expect(container.querySelector(".hero-left-fade")?.getAttribute("data-overlay")).toBe("light");
    // the old inline curve dropped 10% in its first 3% and drew a vertical line
    expect(container.innerHTML).not.toContain("linear-gradient(to right");
    const r = rule(".hero-left-fade");
    expect(r).toMatch(/to right,\s*rgb\(var\(--hero-base-rgb\)\) 0,\s*rgb\(var\(--hero-base-rgb\) \/ 0\.972\)/);
  });
});

/* Solid fills use --hero-base (OKLch); gradients use --hero-base-rgb. They must be the
   same colour or every place a gradient meets a fill is a seam. Dec 2026: light mode
   had oklch(0.15) (≈ rgb 11) against "28 28 28", a visible line at the picture's left
   edge; every style-* pair was off the same way. */
describe("--hero-base-rgb is the sRGB of --hero-base in every theme block", () => {
  const pairs = [
    ...css.matchAll(/--hero-base: oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);\s*--hero-base-rgb: (\d+) (\d+) (\d+);/g),
  ];

  it("finds the pairs", () => {
    // :root, .dark and the six .style-* blocks
    expect(pairs.length).toBeGreaterThanOrEqual(8);
  });

  it.each(pairs.map((m) => [m[0].replace(/\s+/g, " "), m] as const))("%s", (_label, m) => {
    const rgb = oklchToRgb({ l: Number(m[1]), c: Number(m[2]), h: Number(m[3]) });
    expect(Math.abs(rgb.r - Number(m[4]))).toBeLessThanOrEqual(1);
    expect(Math.abs(rgb.g - Number(m[5]))).toBeLessThanOrEqual(1);
    expect(Math.abs(rgb.b - Number(m[6]))).toBeLessThanOrEqual(1);
  });
});

/* Two more ways a line appeared at the hero's last row (Dec 2026, Solo): the title
   afterglow's dither noise lifted its first row ~4/255 above the hero base, and the
   title effects (drawn above the fade) stopped dead at the hero's edge. */
describe("nothing changes colour at the hero's last row", () => {
  const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

  it("the afterglow starts at the bare base colour; its noise fades in", () => {
    const glow = read("src/components/features/title-theme/title-ambience.module.css");
    const base = glow.slice(glow.indexOf(".afterglow {"), glow.indexOf("}", glow.indexOf(".afterglow {")));
    expect(base).not.toContain("url(");
    const noise = glow.slice(glow.indexOf(".afterglow::after {"));
    expect(noise).toContain("url(");
    expect(noise).toMatch(/mask-image: linear-gradient\(to bottom, transparent 0,/);
  });

  it.each([
    "src/components/features/title-fx/title-fx.module.css",
    "src/components/features/title-fx/title-fx-stage.module.css",
  ])("%s: every mask ends on --hero-fx-edge-mask", (p) => {
    const src = read(p);
    const masks = [...src.matchAll(/(?<!-webkit-)mask-image:([^;]+);/g)]
      .map((m) => m[1])
      // .bandDesk masks a layer INSIDE the box, so the box's own mask already covers it
      .filter((m) => !m.includes("--fx-band"));
    expect(masks.length).toBeGreaterThan(0);
    for (const m of masks) expect(m).toContain("var(--hero-fx-edge-mask)");
  });
});
