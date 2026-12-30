/** States a review can jump to (`window.__props.raven.force`). */
import { ACTS, type ActName } from "./acts";
import type { Director } from "./director";

export function exposed(director: Director, api: { wake: () => void }, scene: () => object | null): Record<string, () => void> {
  const out: Record<string, () => void> = {
    round: () => {
      director.round(performance.now());
      api.wake();
    },
  };
  for (const name of Object.keys(ACTS) as ActName[]) {
    out[name] = () => {
      director.stand().act(performance.now(), name);
      api.wake();
    };
  }
  // The stage's numbers, for a script: `window.__prop.force.stage()`.
  out.stage = scene;
  return out;
}
