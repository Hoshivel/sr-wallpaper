// Deterministic Mulberry32 PRNG so simulation and tests never call Math.random.

export function nextRand(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function randInt(state: number, maxExclusive: number): { value: number; nextState: number } {
  if (maxExclusive <= 1) return { value: 0, nextState: state };
  const r = nextRand(state);
  return { value: Math.floor(r.value * maxExclusive), nextState: r.nextState };
}

export function randRange(
  state: number,
  min: number,
  max: number,
): { value: number; nextState: number } {
  const r = nextRand(state);
  return { value: min + r.value * (max - min), nextState: r.nextState };
}

export function hashCoords(q: number, r: number, salt = 0): number {
  let h = (Math.imul(q, 374761393) + Math.imul(r, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
