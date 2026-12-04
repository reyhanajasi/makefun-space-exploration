// Starfall Survey — seeded random numbers (mulberry32).
// One job: deterministic randomness, so the same seed always builds the
// same map, the same asteroids and the same staged screenshots.
var SF = window.SF || (window.SF = {});

/** A small fast PRNG. `seed` is any integer; the sequence is fixed for it. */
SF.mulberry32 = function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Integer in [min, max] from `rand`. */
SF.randInt = function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
};

/** Float in [min, max) from `rand`. */
SF.randRange = function randRange(rand, min, max) {
  return min + rand() * (max - min);
};

/** Pick one element of `list` from `rand`. */
SF.pick = function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
};
