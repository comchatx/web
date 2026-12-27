/**
 * `run` once per frame however often it is asked for: the first ask in a frame requests the frame, and the rest wait for it. `request`
 * is the page's `requestAnimationFrame`.
 */
export function perFrame(request: (then: () => void) => unknown, run: () => void): () => void {
  let asked = false;
  return () => {
    if (asked) return;
    asked = true;
    request(() => { asked = false; run(); });
  };
}

/** The longest a drawing may take and still be drawn again at once: a frame. */
const FRAME_MS = 16;

/**
 * `run` at each ask while it is quick. After one that took longer than a frame, what is asked meanwhile is run once, when as long again
 * has passed: however costly a drawing is, half the time stays for presses. `drop` lets go of a run still to come.
 */
export function rested(run: () => void, now: () => number, later: (ms: number, then: () => void) => () => void): { readonly ask: () => void; readonly drop: () => void } {
  let until = 0;
  let stop: (() => void) | undefined;
  const go = (): void => {
    stop = undefined;
    const from = now();
    run();
    const to = now();
    until = to - from > FRAME_MS ? to + (to - from) : 0;
  };
  return {
    ask: () => { if (stop !== undefined) return; const left = until - now(); if (left > 0) stop = later(left, go); else go(); },
    drop: () => { stop?.(); stop = undefined; },
  };
}
