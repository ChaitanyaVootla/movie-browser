import type { SkinParams } from "../skin-params";

/** Avatar woodsprites: renders nothing until the prop ships. */
export function LazyEywaWisps({ params }: { params?: SkinParams }) {
  void params;
  return null;
}
