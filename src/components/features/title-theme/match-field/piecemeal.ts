/** Runs a long calculation a few milliseconds at a time, between the page's own work. Returns how to stop it. */
export function piecemeal<T>(work: Generator<void, T, void>, done: (result: T) => void, slice = 5): () => void {
  let timer = 0;
  const go = () => {
    const until = performance.now() + slice;
    for (;;) {
      const r = work.next();
      if (r.done) {
        done(r.value);
        return;
      }
      if (performance.now() > until) break;
    }
    timer = window.setTimeout(go, 0);
  };
  timer = window.setTimeout(go, 0);
  return () => window.clearTimeout(timer);
}
