import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { PersonTile, initials } from "./person-tile";

afterEach(cleanup);

describe("initials", () => {
  it("takes the first and last name", () => {
    expect(initials("Leonardo DiCaprio")).toBe("LD");
    expect(initials("Zendaya")).toBe("Z");
    expect(initials("  Mary Elizabeth Winstead ")).toBe("MW");
    expect(initials("")).toBe("");
  });
});

describe("PersonTile", () => {
  it("is one link with the name and one quiet line, a lazy w185 portrait", () => {
    const html = renderToString(
      <PersonTile name="Anne Hathaway" href="/person/1813/anne-hathaway" profilePath="/a.jpg" sub="Brand" />
    );
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain("/w185/a.jpg");
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("Anne Hathaway");
    expect(html).toContain("Brand");
  });

  it("shows the initials when there is no portrait or it fails", () => {
    render(<PersonTile name="Bill Irwin" href="/person/1" profilePath="/b.jpg" />);
    const img = document.querySelector("img");
    expect(img).not.toBeNull();
    fireEvent.error(img!);
    expect(document.querySelector("img")).toBeNull();
    expect(screen.getByText("BI")).toBeInTheDocument();
    cleanup();
    render(<PersonTile name="Bill Irwin" href="/person/1" profilePath={null} />);
    expect(screen.getByText("BI")).toBeInTheDocument();
  });
});
