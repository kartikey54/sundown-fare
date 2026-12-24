// SUNDOWN FARE: shared namespace, seeded random and small math helpers.
// Pure code: runs in the browser and in Node (tests).
(function (root) {
  'use strict';
  const SF = root.SF = root.SF || {};

  // mulberry32: small, fast, seeded. Same seed, same game.
  SF.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const r = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = (n) => Math.floor(r() * n);
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.range = (lo, hi) => lo + r() * (hi - lo);
    return r;
  };

  SF.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  SF.lerp = (a, b, t) => a + (b - a) * t;
  SF.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  SF.wrapAngle = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  SF.smooth = (t) => t * t * (3 - 2 * t);

  if (typeof module !== 'undefined' && module.exports) module.exports = SF;
})(typeof globalThis !== 'undefined' ? globalThis : this);
