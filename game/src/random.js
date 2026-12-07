// A small seeded random number generator (mulberry32) so staged scenes and
// playtests roll the same way every time for a given seed, while a normal
// match seeds itself from the clock and plays differently each visit.

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Random {
  constructor(seed) {
    this.next = mulberry32(seed);
  }

  // A float in [0, 1).
  float() {
    return this.next();
  }

  // A float in [min, max).
  range(min, max) {
    return min + (max - min) * this.next();
  }

  // An integer in [min, max], both ends included.
  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  // True with probability p.
  chance(p) {
    return this.next() < p;
  }

  // A spread around 0 for shot and pass inaccuracy: roughly bell-shaped.
  spread(amount) {
    return (this.next() + this.next() + this.next() - 1.5) * (amount / 1.5);
  }
}
