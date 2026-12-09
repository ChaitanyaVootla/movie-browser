import type { SkinParams } from "../skin-params";

/** Breaking Bad tumbleweed: renders nothing until the prop ships. */
export function LazyTumbleweed({ params }: { params?: SkinParams }) {
  void params;
  return null;
}
