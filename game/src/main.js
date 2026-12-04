// main.js — the game itself: six rounds, one secret word per round, a bot
// that guesses it. The twist is the role reversal: in most word games you
// guess the word; here YOU pick it and the machine guesses, and your skill is
// picking a word that survives.
//
// Flow: start screen -> pick (type or click your 5-letter secret, or SURPRISE
// ME) -> lock it in -> the bot guesses one at a time (650 ms of thinking,
// then the tiles flip) -> round ends when the bot solves it or misses all 6
// -> six rounds -> final score and rank. Everything the bot does is a pure
// function of the secret word (bot.js), so a round replays exactly.
const ROUNDS_PER_GAME = 6;
const GUESSES_PER_ROUND = 6;
const STUMP_BONUS = 150;
const POINTS_PER_SURVIVED_GUESS = 100;

let gameState = 'start';
let round = 1;
let score = 0;
let streak = 0;
let best = 0;
let entry = '';
let secret = '';
let guesses = [];
let candidates = [];
let botTimer = null;

function loadBest() {
  try {
    return Number(window.localStorage.getItem('stb-best') || 0) || 0;
  } catch (err) {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('stb-best', String(value));
  } catch (err) {
    // Private mode or no storage: the best score just does not persist.
  }
}

// ---- game flow --------------------------------------------------------------

function startGame() {
  // A restart while the bot is thinking must cancel that thinking: the
  // pending timer belongs to the old game, and if it fires it guesses
  // against the new round's state and corrupts it.
  if (botTimer !== null) {
    clearTimeout(botTimer);
    botTimer = null;
  }
  round = 1;
  score = 0;
  streak = 0;
  best = loadBest();
  renderScore(0);
  renderRound(1);
  renderStreak(0);
  startRound();
  renderShow('play');
  renderMessage('Pick a secret word — or hit SURPRISE ME.', 'info');
}

// Back from the Help screen (the ? button) without restarting: show the
// screen the game was on — the round result if a round just ended, the
// final score if the game is over, the board otherwise.
function resumeGame() {
  if (gameState === 'round') renderShow('round');
  else if (gameState === 'end') renderShow('end');
  else renderShow('play');
}

function startRound() {
  entry = '';
  secret = '';
  guesses = [];
  candidates = WORDS.slice();
  renderClearBoard();
  renderSetSlots('');
  renderCandidatesLeft(WORDS.length, WORDS.length);
  renderThinking(false);
  renderEntryEnabled(true);
  gameState = 'pick';
  renderShow('play');
}

// ---- picking the secret word -------------------------------------------------

function pressLetter(ch) {
  if (gameState !== 'pick' || entry.length >= COLS) return;
  entry += ch;
  renderSetSlots(entry);
}

function eraseLetter() {
  if (gameState !== 'pick') return;
  entry = entry.slice(0, -1);
  renderSetSlots(entry);
}

function surpriseWord() {
  if (gameState !== 'pick') return;
  const rng = mulberry32((Date.now() % 2147483647) || 1);
  entry = pickSeeded(rng, WORDS);
  renderSetSlots(entry);
  renderMessage('SURPRISE ME picked ' + entry.toUpperCase() + ' — lock it in, or pick another.', 'info');
}

function lockWord() {
  if (gameState !== 'pick') return;
  if (entry.length !== COLS) {
    renderMessage('Five letters first.', 'error');
    Sfx.invalid();
    renderShakeBoard();
    juiceShake(0.25);
    return;
  }
  if (WORDS.indexOf(entry) === -1) {
    renderMessage(entry.toUpperCase() + ' is not in the word list — try another.', 'error');
    Sfx.invalid();
    renderShakeBoard();
    juiceShake(0.25);
    return;
  }
  secret = entry;
  gameState = 'bot';
  renderEntryEnabled(false);
  renderMessage('Locked in. The bot is guessing…', 'info');
  botStepAnimated();
}

// ---- the bot's turn -----------------------------------------------------------

// One bot guess. `instant` lands the tiles at once (screenshot scenes);
// otherwise they flip one by one. `onDone` runs after the reveal.
function botStep(instant, onDone) {
  const n = guesses.length;
  const guess = n === 0 ? BOT_OPENER : chooseGuess(candidates);
  if (guess === null) {
    finishRound(true);
    if (onDone) onDone();
    return;
  }
  const marks = scoreGuess(guess, secret);
  guesses.push({ word: guess, marks });
  renderReveal(n, guess, marks, instant, () => {
    if (guess === secret) {
      // Solved: the bot narrowed it to the one word it found, so the
      // counter lands on 1 instead of staying where the last miss left it.
      candidates = [secret];
      renderCandidatesLeft(1, WORDS.length);
      finishRound(false);
    } else {
      candidates = filterCandidates(candidates, guess, patternKey(guess, secret));
      renderCandidatesLeft(candidates.length, WORDS.length);
      renderMessage('The bot missed — +' + (guesses.length * 100) + ' so far this round.', 'good');
      if (guesses.length >= GUESSES_PER_ROUND) finishRound(true);
    }
    if (onDone) onDone();
  });
}

function botStepAnimated() {
  if (gameState !== 'bot') return;
  renderThinking(true, guesses.length + 1);
  Sfx.thinking();
  botTimer = setTimeout(() => {
    renderThinking(false);
    botStep(false, () => {
      if (gameState !== 'bot') return;
      botStepAnimated();
    });
  }, 650);
}

// ---- round and game end -------------------------------------------------------

function roundTip(guessesUsed, stumped) {
  if (stumped) return 'Only 1 word in 400 survives all 6 guesses. That was one of them.';
  if (guessesUsed === 1) return 'The bot got it first try — only its own opener falls that fast. Pick sneakier next round.';
  if (guessesUsed === 2) return 'Two guesses. Only 7 in 100 words fall this fast — try rarer letters (J, Q, X, Z).';
  if (guessesUsed === 3) return 'Three guesses — right on average. Half of all words fall by guess 3.';
  if (guessesUsed === 4) return 'Four guesses — you outlasted more than half of all words.';
  if (guessesUsed === 5) return 'Five guesses — only 6 in 100 words survive this long. Sneaky pick!';
  return 'Six guesses — the bot barely caught you. Only 1 in 100 words lasts this long.';
}

function finishRound(stumped) {
  gameState = 'round';
  const guessesUsed = guesses.length;
  const survived = stumped ? GUESSES_PER_ROUND : guessesUsed - 1;
  const points = stumped
    ? GUESSES_PER_ROUND * POINTS_PER_SURVIVED_GUESS + STUMP_BONUS
    : survived * POINTS_PER_SURVIVED_GUESS;
  score += points;
  streak = stumped ? streak + 1 : 0;
  renderScore(score);
  renderStreak(streak);
  if (stumped) {
    Sfx.stump();
    juiceConfetti();
    juiceShake(0.2);
    renderMessage('STUMPED! The bot never found ' + secret.toUpperCase() + '.', 'good');
  } else {
    Sfx.solved();
    juiceShake(0.35);
    renderMessage('The bot found ' + secret.toUpperCase() + ' in ' + guessesUsed + ' guesses.', 'info');
  }
  renderRoundEnd({
    stumped,
    guessesUsed,
    points,
    total: score,
    tip: roundTip(guessesUsed, stumped),
    secret,
    round,
  });
}

function rankFor(total) {
  if (total >= 4500) return 'UNSTUMPABLE';
  if (total >= 3750) return 'BOT-PROOF';
  if (total >= 3000) return 'WORD WIZARD';
  if (total >= 2250) return 'BOT BOTHERER';
  if (total >= 1500) return 'LETTER LAWYER';
  if (total >= 750) return 'WORD WRANGLER';
  return 'BOT BAIT';
}

function finalLine(total) {
  if (total >= 3750) return 'The bot never stood a chance. Play again and stump it six times.';
  if (total >= 2250) return 'Solid sneaking. The bot sweated for most of those points.';
  if (total >= 750) return 'A good start. Rare letters and doubles survive longest — try them.';
  return 'The bot read you like a book. Pick sneakier words next time.';
}

function nextRound() {
  if (round >= ROUNDS_PER_GAME) {
    endGame();
    return;
  }
  round += 1;
  renderRound(round);
  startRound();
  renderMessage('Round ' + round + ' — pick your secret word.', 'info');
}

function endGame() {
  gameState = 'end';
  const isNewBest = score > best;
  if (isNewBest) {
    best = score;
    saveBest(best);
  }
  if (score >= 3000) Sfx.stump();
  else Sfx.roundWin();
  renderFinal({
    total: score,
    rank: rankFor(score),
    best,
    isNewBest,
    line: finalLine(score),
  });
}

// ---- boot ---------------------------------------------------------------------

window.addEventListener('load', () => {
  best = loadBest();
  renderInit();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShot(shot);
    return;
  }
  renderScore(0);
  renderRound(1);
  renderStreak(0);
  renderCandidatesLeft(WORDS.length, WORDS.length);
  renderShow('start');
});
