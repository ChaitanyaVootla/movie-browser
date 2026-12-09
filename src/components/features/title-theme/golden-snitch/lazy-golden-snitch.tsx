import type { SkinParams } from "../skin-params";

/** Harry Potter Golden Snitch: renders nothing until the prop ships. */
export function LazyGoldenSnitch({ params }: { params?: SkinParams }) {
  void params;
  return null;
}
