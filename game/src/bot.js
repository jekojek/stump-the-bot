// bot.js — the guessing bot: a real solver over the word list. Each guess is
// the word that minimises the expected number of words left after the answer
// (the expected-remaining objective in expectedRemaining below — not a
// Shannon-entropy objective).
//
// How it thinks, in one line: every guess is the word that splits the words
// still possible into the most even piles, so each answer — green, yellow or
// grey — rules out as many as possible. That is the strongest simple
// strategy for this game, and it is fully deterministic: the same secret word
// always gets the same guesses in the same order, so a round can be replayed
// exactly, and the screenshot scenes show real rounds, not staged ones.
//
// The opener is fixed (BOT_OPENER): it is the best first guess over the whole
// list, measured offline by the same scoring below, so the browser never pays
// the 2,069 x 2,069 first-guess search. Later guesses only search the words
// still possible, which shrinks fast.
const BOT_OPENER = 'rates';

// Keep only the candidates that would give `key` as the answer to `guess`.
function filterCandidates(candidates, guess, key) {
  const kept = [];
  for (let i = 0; i < candidates.length; i += 1) {
    if (patternKey(guess, candidates[i]) === key) kept.push(candidates[i]);
  }
  return kept;
}

// Expected number of candidates left after guessing `guess`: for each possible
// answer pattern, (size of its pile)^2, summed and divided by the pool size.
// Lower is better — a guess that splits the pool evenly wins.
function expectedRemaining(guess, candidates) {
  const piles = new Map();
  for (let i = 0; i < candidates.length; i += 1) {
    const key = patternKey(guess, candidates[i]);
    piles.set(key, (piles.get(key) || 0) + 1);
  }
  let sum = 0;
  for (const n of piles.values()) sum += n * n;
  return sum / candidates.length;
}

// The best next guess from the words still possible. Ties go to the word
// earliest in the list, so the choice is the same on every run. An empty pool
// means the bot has no word left to try — it returns null and the round is a
// stump (this cannot happen with a secret from the list, since the secret
// always matches its own feedback, but the guard keeps a bad state from
// crashing the game).
function chooseGuess(candidates) {
  if (candidates.length === 0) return null;
  let best = candidates[0];
  let bestScore = Infinity;
  for (let i = 0; i < candidates.length; i += 1) {
    const score = expectedRemaining(candidates[i], candidates);
    if (score < bestScore - 1e-9) {
      bestScore = score;
      best = candidates[i];
    }
  }
  return best;
}

// Play one round against a secret word. Returns the bot's guesses in order
// (at most maxGuesses) and how many candidates were left after each one, so
// the screen can show the bot closing in: "BOT HAS 132 WORDS LEFT".
function botPlayRound(secret, maxGuesses) {
  let candidates = WORDS.slice();
  const guesses = [];
  const leftAfter = [];
  for (let n = 0; n < maxGuesses; n += 1) {
    const guess = n === 0 ? BOT_OPENER : chooseGuess(candidates);
    if (guess === null) break;
    guesses.push(guess);
    if (guess === secret) break;
    candidates = filterCandidates(candidates, guess, patternKey(guess, secret));
    leftAfter.push(candidates.length);
    if (candidates.length === 0) break;
  }
  return { guesses, leftAfter };
}
