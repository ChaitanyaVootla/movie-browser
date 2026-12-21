import { expect, it, vi } from "vitest";
import { generateMetadata } from "./page";

vi.mock("./client", () => ({ SearchClient: () => null }));

it("canonicalizes empty modes and tabs to the search landing page", async () => {
  for (const params of [{}, { type: "movie" }, { semantic: "1" }, { q: " " }]) {
    const metadata = await generateMetadata({ searchParams: Promise.resolve(params) });
    expect(metadata.alternates?.canonical).toBe("/search");
  }
});

it("keeps query results out of the index and uses the first repeated query", async () => {
  const metadata = await generateMetadata({ searchParams: Promise.resolve({ q: ["Dune", "Alien"] }) });
  expect(metadata.title).toBe('"Dune" - Search Results');
  expect(metadata.robots).toEqual({ index: false });
  expect(metadata.alternates).toBeUndefined();
});
