import { describe, expect, it } from "vitest";
import { balancedColumns, containerColumns, viewportColumns } from "./insight-columns";
import { overviewLayout } from "./overview-layout";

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

describe("overviewLayout", () => {
  it("is two columns when there are no AI notes", () => {
    const l = overviewLayout({ hasStandout: false, hasNotes: false });
    expect(l.card).not.toContain("2xl:grid-cols-[minmax(0,60ch)");
    expect(l.main).not.toContain("contents");
    expect(l.measure).toBe("max-w-[100ch]");
  });

  it("puts the notes under the standout list in the middle column from 2xl", () => {
    const l = overviewLayout({ hasStandout: true, hasNotes: true });
    expect(l.main).toContain("2xl:contents");
    expect(l.side).toContain("2xl:contents");
    expect(l.standout).toContain("2xl:col-start-2 2xl:row-start-1");
    expect(l.notes).toContain("2xl:col-start-2 2xl:row-start-2");
    expect(l.facts).toContain("2xl:col-start-3");
  });

  it("lets a lone middle part fill its column", () => {
    expect(overviewLayout({ hasStandout: true, hasNotes: false }).standout).toContain("2xl:row-span-3");
    expect(overviewLayout({ hasStandout: false, hasNotes: true }).notes).toContain("2xl:row-span-3");
  });
});
