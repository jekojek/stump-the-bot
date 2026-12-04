// shots.js — the screenshot scenes behind ?shot=start|play|stump|end.
//
// Each scene plays the REAL rules forward from a fresh game with fixed secret
// words, so the frame is what a short game really looks like and the same
// scene always gives the same frame. Nothing is staged: the bot really
// guesses (its guesses are deterministic for a given secret word), the tiles
// really flip (instantly, for the shot), and the score really adds up.
//
//   start — the title screen: the twist, the rules, the controls.
//   play  — mid-round: three bot guesses on the board, one word left, the bot
//           thinking about guess 4. Secret: FJORD (solved in 4).
//   stump — a whole round the bot loses: six guesses, none of them right,
//           and the STUMPED! panel. Secret: WOUND (one of five words in the
//           list the bot never solves).
//   end   — a whole six-round game, played out: CRANE, JAZZY, WOUND, PIZZA,
//           BOXER, VIVID — 300 + 300 + 750 + 200 + 400 + 300 = 2,250 points,
//           rank BOT BOTHERER (verified against the 2,111-word list).
function stageShot(name) {
  // Shot mode: tiles land flipped, the score lands at once (see style.css
  // and renderScore) — the frame shows the finished state, not a moment of
  // a transition the headless capture would freeze mid-flight.
  document.body.classList.add('shot');
  if (name === 'play') return stagePlay();
  if (name === 'stump') return stageStump();
  if (name === 'end') return stageEnd();
  return stageStart();
}

function stageStart() {
  best = 0;
  renderScore(0);
  renderRound(1);
  renderStreak(0);
  renderCandidatesLeft(WORDS.length, WORDS.length);
  el('best-start').textContent = '0';
  renderShow('start');
}

// Drive one round to its end with instant tile flips. Assumes startRound (or
// nextRound) has just run, so the board is clear and the game is in 'pick'.
function playRoundSync(word) {
  entry = word;
  secret = word;
  gameState = 'bot';
  renderEntryEnabled(false);
  renderSetSlots(word);
  while (gameState === 'bot') botStep(true);
}

function stagePlay() {
  startGame();
  entry = 'fjord';
  secret = 'fjord';
  gameState = 'bot';
  renderEntryEnabled(false);
  renderSetSlots('fjord');
  for (let i = 0; i < 3; i += 1) botStep(true);
  renderThinking(true, 4);
  renderMessage('The bot has 1 word left. Can it find FJORD?', 'info');
  renderShow('play');
}

function stageStump() {
  startGame();
  playRoundSync('wound');
  // Dock the result panel to the bottom so all six guesses stay visible
  // above it in the frame.
  document.body.classList.add('shot-results-docked');
}

function stageEnd() {
  const words = ['crane', 'jazzy', 'wound', 'pizza', 'boxer', 'vivid'];
  startGame();
  for (let i = 0; i < words.length; i += 1) {
    playRoundSync(words[i]);
    if (i < words.length - 1) nextRound();
  }
  endGame();
  // Dock the final panel to the bottom so the last round's board stays
  // visible above it in the frame.
  document.body.classList.add('shot-results-docked');
}
