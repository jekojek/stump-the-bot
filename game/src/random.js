// random.js — tiny seeded random numbers (mulberry32) for STUMP THE BOT.
//
// The game is deterministic where it matters: the bot's guesses are a pure
// function of the secret word, never of luck. Randomness is only used for
// cosmetic things (SURPRISE ME picks, particle scatter, pitch wobble), and
// every one of those takes an explicit seed so the screenshot scenes
// (?shot=...) replay exactly the same frame every time.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one element of an array with a seeded random source.
function pickSeeded(rng, array) {
  return array[Math.floor(rng() * array.length)];
}
