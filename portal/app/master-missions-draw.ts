/** Sample without replacement. Rejection avoids bias when the range is not a power of two. */
function randomBelow(bound: number): number {
  const range = 0x1_0000_0000;
  const ceiling = range - (range % bound);
  const value = new Uint32Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= ceiling);
  return value[0] % bound;
}

export function drawCandidates(ids: readonly string[], count: number): string[] {
  const pool = [...new Set(ids)];
  if (!Number.isSafeInteger(count) || count < 0 || count > pool.length) {
    throw new RangeError("Escolha uma quantidade entre zero e o total de candidatos.");
  }
  for (let i = 0; i < count; i++) {
    const chosen = i + randomBelow(pool.length - i);
    [pool[i], pool[chosen]] = [pool[chosen], pool[i]];
  }
  return pool.slice(0, count);
}
