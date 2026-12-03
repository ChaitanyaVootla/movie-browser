import { describe, expect, it } from "vitest";
import { balancedColumns, containerColumns, viewportColumns } from "./insight-columns";

describe("balancedColumns", () => {
  it("never uses more columns than items or than fit", () => {
    expect(balancedColumns(0, 4)).toBe(1);
    expect(balancedColumns(1, 4)).toBe(1);
    expect(balancedColumns(2, 4)).toBe(2);
    expect(balancedColumns(3, 2)).toBe(2);
  });

  it("evens out the rows instead of leaving one item alone", () => {
    // 4 in a 3-wide space: 2 + 2, not 3 + 1
    expect(balancedColumns(4, 3)).toBe(2);
    // 5 in a 4-wide space: 3 + 2, not 4 + 1
    expect(balancedColumns(5, 4)).toBe(3);
    // 8 in a 5-wide space: 4 + 4
    expect(balancedColumns(8, 5)).toBe(4);
    expect(balancedColumns(6, 3)).toBe(3);
  });
});

describe("column classes", () => {
  it("writes every class as a literal Tailwind can find", () => {
    expect(viewportColumns(2)).toBe(
      "[--cols:1] md:[--cols:2] lg:[--cols:2] 2xl:[--cols:2] min-[140rem]:[--cols:2]"
    );
    expect(viewportColumns(8)).toContain("2xl:[--cols:4]");
    expect(containerColumns(4)).toBe("[--cols:1] @lg:[--cols:2] @4xl:[--cols:2] @6xl:[--cols:4]");
    expect(containerColumns(3)).toBe("[--cols:1] @lg:[--cols:2] @4xl:[--cols:3] @6xl:[--cols:3]");
  });
});

