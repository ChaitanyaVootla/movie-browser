import { describe, expect, it } from "vitest";
import { phoneFogBand } from "./fog";

describe("phoneFogBand (the fog on the stacked phone hero)", () => {
  it("sits low in the 16:9 picture and feathers out just below it, far above the hero's bottom", () => {
    // A 390px phone: the picture's foot (env.bandTop) is 195px down a ~465px hero.
    const art = 195;
    const b = phoneFogBand(art);
    // In the picture, low: the banks start in its lower half and end around its foot.
    expect(b.top).toBeGreaterThan(art * 0.4);
    expect(b.top).toBeLessThan(art * 0.6);
    expect(b.bottom).toBeGreaterThan(art * 0.95);
    expect(b.bottom).toBeLessThan(art * 1.1);
    // A soft fade (not a line), finished a short way into the title block.
    expect(b.fadeTo - b.fadeFrom).toBeGreaterThan(50);
    expect(b.fadeFrom).toBeLessThan(art);
    expect(b.fadeTo).toBeLessThan(465 - 150);
  });
});
