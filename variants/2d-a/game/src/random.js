// Seeded random: mulberry32. Every random-looking placement (trees, rocks, puddle
// wobble, rival jitter) comes from a seed, so the same seed always builds the same stage.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an element of `list` with the seeded stream.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
