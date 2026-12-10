import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroBackdropShell } from "./hero-backdrop-shell";
import { MediaBackdrop } from "./media-backdrop";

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
    const { container } = render(<HeroBackdropShell mediaId={98} mediaType="movie" />);
    const desk = container.querySelector(".hero-bottom-fade-desktop");
    expect(desk?.className).toContain("h-[8%]");
    // no leftover Tailwind gradient that stops short of opaque
    expect(container.innerHTML).not.toMatch(/from-background\/\d+/);
  });
});
