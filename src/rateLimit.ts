export function createRateLimiter(
  limit: number,
  windowMs: number,
  now: () => number = Date.now,
  maxKeys = 10_000,
) {
  const hits = new Map<string, number[]>();
  let checks = 0;
  let lastSweep = -Infinity;
  const sweepThreshold = Math.max(1, maxKeys);
  const sweep = (time: number) => {
    lastSweep = time;
    for (const [k, stamps] of hits) {
      const recent = stamps.filter((stamp) => time - stamp < windowMs);
      if (recent.length === 0) hits.delete(k);
      else if (recent.length !== stamps.length) hits.set(k, recent);
    }
  };
  return (key: string): boolean => {
    const time = now();
    if (++checks >= sweepThreshold) {
      checks = 0;
      sweep(time);
    }
    const existing = hits.get(key);
    const recent = existing ? existing.filter((stamp) => time - stamp < windowMs) : [];
    const allowed = recent.length < limit;
    if (allowed) recent.push(time);
    if (existing) hits.delete(key);
    if (recent.length > 0 && maxKeys > 0) {
      if (hits.size >= maxKeys) {
        if (time - lastSweep >= windowMs) {
          checks = 0;
          sweep(time);
        }
        while (hits.size >= maxKeys) {
          const oldest = hits.keys().next().value;
          if (oldest === undefined) break;
          hits.delete(oldest);
        }
      }
      hits.set(key, recent);
    }
    return allowed;
  };
}
