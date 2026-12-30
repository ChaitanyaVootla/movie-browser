/** A little script: things that happen at their time, one after the other. A new script takes the place of the old one. Pure. */
export interface Cues {
  /** Seconds since the script began. */
  time: number;
  /** Nothing left to happen. */
  readonly done: boolean;
  start: (list: readonly (readonly [at: number, run: () => void])[]) => void;
  step: (dt: number) => void;
  clear: () => void;
}
export function createCues(): Cues {
  let list: (readonly [number, () => void])[] = [];
  let round = 0;
  const cues: Cues = {
    time: 0,
    get done() {
      return list.length === 0;
    },
    start(next) {
      round++;
      cues.time = 0;
      list = [...next].sort((a, b) => a[0] - b[0]);
    },
    step(dt) {
      cues.time += dt;
      const now = round;
      // What a cue does may start another script: then the rest of this one is void.
      while (list.length && list[0][0] <= cues.time && round === now) list.shift()?.[1]();
    },
    clear() {
      round++;
      list = [];
    },
  };
  return cues;
}
