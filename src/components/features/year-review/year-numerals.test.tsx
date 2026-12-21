import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { YearNumerals } from "./year-numerals";

it("uses a single w500 source per marquee still so the TMDB fallback can replace it", () => {
  const stills = Array.from({ length: 8 }, (_, i) => `/frame-${i}.jpg`);
  const html = renderToStaticMarkup(<YearNumerals year={2026} stills={stills} />);
  const images = html.match(/<img\b[^>]*>/g) ?? [];

  expect(images).toHaveLength(stills.length);
  stills.forEach((path, index) => {
    expect(images[index]).toContain(`src="https://image.tmdb.org/t/p/w500${path}"`);
  });
  expect(html).not.toMatch(/\bsrcset=/i);
  expect(html).not.toContain("/w780/");
});
