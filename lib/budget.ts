// Per-process or per-isolate backpressure. Cloudflare also limits calls at the edge.
export function createBudget(perMinute: number, total: number, concurrent = 2) {
  let recent: number[] = [];
  let active = 0,
    used = 0;
  return function reserve(now = Date.now()) {
    recent = recent.filter((t) => now - t < 60000);
    if (used >= total) return "exhausted";
    if (active >= concurrent || recent.length >= perMinute) return "busy";
    recent.push(now);
    used++;
    active++;
    return () => {
      active--;
    };
  };
}
