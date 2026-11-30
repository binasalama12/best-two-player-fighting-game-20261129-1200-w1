// Seeded RNG (mulberry32) so screenshot scenes are deterministic:
// the same seed always stages the same frame.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
/** Uniform float in [lo, hi) from the seeded stream. */
export function range(rng, lo, hi) { return lo + rng() * (hi - lo); }
/** True with probability p, drawn from the seeded stream. */
export function chance(rng, p) { return rng() < p; }
/** Uniform integer in [lo, hi] inclusive, from the seeded stream. */
export function intIn(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
