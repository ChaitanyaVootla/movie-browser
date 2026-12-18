import { describe, it, expect } from "vitest";
import { sttLanguageFor } from "./stt-language";

describe("sttLanguageFor", () => {
  it("keeps a supported locale as is", () => {
    expect(sttLanguageFor("en-IN")).toBe("en-IN");
    expect(sttLanguageFor("en-GB")).toBe("en-GB");
    expect(sttLanguageFor("hi-IN")).toBe("hi-IN");
  });

  it("normalises case and underscores", () => {
    expect(sttLanguageFor("en_in")).toBe("en-IN");
  });

  it("falls back to the language's main locale, then US English", () => {
    expect(sttLanguageFor("en-NZ")).toBe("en-US");
    expect(sttLanguageFor("fr-BE")).toBe("fr-FR");
    expect(sttLanguageFor("es")).toBe("es-US");
    expect(sttLanguageFor("sw-KE")).toBe("en-US");
    expect(sttLanguageFor(null)).toBe("en-US");
  });
});
