import { describe, expect, it } from "vitest";
import { canonicalService, isListedProvider } from "./services";

describe("canonicalService", () => {
  it("folds channels, ad tiers and plan tiers into one service", () => {
    const key = (n: string) => canonicalService(n).key;
    expect(key("Paramount Plus Essential")).toBe(key("Paramount+ Amazon Channel"));
    expect(key("Paramount Plus Premium")).toBe("paramount+");
    expect(key("Netflix Standard with Ads")).toBe(key("Netflix"));
    expect(key("HBO Max Amazon Channel")).toBe(key("HBO Max"));
    expect(key("VIX ")).toBe(key("ViX Premium Amazon Channel"));
  });

  it("marks the plain service as not a variant, so it wins the logo", () => {
    expect(canonicalService("HBO Max").variant).toBe(false);
    expect(canonicalService("HBO Max Amazon Channel")).toMatchObject({ name: "HBO Max", variant: true });
  });

  it("keeps unrelated services apart", () => {
    expect(canonicalService("Apple TV").key).not.toBe(canonicalService("Apple TV Plus").key);
    expect(isListedProvider("Amazon Video")).toBe(false);
  });
});
