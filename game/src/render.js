// render.js — everything STUMP THE BOT shows on screen, and nothing else.
//
// The page has four screens: start (title + how-to), play (the board, the
// bot's guesses, your secret-word entry), round (what just happened) and end
// (final score + rank). Only one shows at a time. The board is six rows of
// five tiles; each row is one bot guess, flipped open tile by tile so the
// player watches the bot's thinking land. The entry row is five slots plus an
// on-screen QWERTY keyboard: the mouse is the main control, the physical
// keyboard works too, and the keys are in standard QWERTY order.
const ROWS = 6;
const COLS = 5;

let tileEls = [];
let slotEls = [];
let keyEls = {};

function el(id) {
  return document.getElementById(id);
}

function renderInit() {
  buildBoard();
  buildKeyboard();
  juiceInit(el('juice'));
  el('btn-sound').addEventListener('click', () => {
    ensureAudio();
    setMuted(!isMuted());
    el('btn-sound').textContent = isMuted() ? 'SOUND OFF' : 'SOUND ON';
    Sfx.click();
  });
  el('btn-juice').addEventListener('click', () => {
    JUICE.on = !JUICE.on;
    el('btn-juice').textContent = JUICE.on ? 'JUICE ON' : 'JUICE OFF';
    Sfx.click();
  });
  el('btn-help').addEventListener('click', () => {
    Sfx.click();
    renderShow('start');
  });
  el('btn-start').addEventListener('click', () => {
    ensureAudio();
    Sfx.click();
    // The start screen doubles as Help (the ? button opens it mid-game).
    // Starting fresh is only right when no game is running; mid-game the
    // same button resumes the game exactly where it was.
    if (gameState === 'start') startGame();
    else resumeGame();
  });
  el('btn-restart').addEventListener('click', () => {
    ensureAudio();
    Sfx.click();
    startGame();
  });
  el('btn-surprise').addEventListener('click', () => {
    ensureAudio();
    Sfx.keyTap();
    surpriseWord();
  });
  el('btn-lock').addEventListener('click', () => {
    ensureAudio();
    lockWord();
  });
  el('btn-next').addEventListener('click', () => {
    Sfx.click();
    nextRound();
  });
  el('btn-again').addEventListener('click', () => {
    Sfx.click();
    startGame();
  });
  el('best-start').textContent = String(loadBest());
  document.addEventListener('keydown', onPhysicalKey);
}

function buildBoard() {
  const board = el('board');
  board.innerHTML = '';
  tileEls = [];
  for (let r = 0; r < ROWS; r += 1) {
    const row = document.createElement('div');
    row.className = 'tile-row';
    const tiles = [];
    for (let c = 0; c < COLS; c += 1) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.innerHTML = '<div class="tile-inner"><div class="tile-face tile-front"></div>' +
        '<div class="tile-face tile-back"></div></div>';
      row.appendChild(tile);
      tiles.push(tile);
    }
    board.appendChild(row);
    tileEls.push(tiles);
  }
  const slots = el('slots');
  slots.innerHTML = '';
  slotEls = [];
  for (let c = 0; c < COLS; c += 1) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slots.appendChild(slot);
    slotEls.push(slot);
  }
}

function buildKeyboard() {
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const kb = el('keyboard');
  kb.innerHTML = '';
  keyEls = {};
  rows.forEach((letters, ri) => {
    const row = document.createElement('div');
    row.className = 'kb-row';
    if (ri === 2) {
      const back = document.createElement('button');
      back.className = 'key wide';
      back.textContent = '⌫';
      back.addEventListener('click', () => { ensureAudio(); Sfx.keyTap(); eraseLetter(); });
      row.appendChild(back);
    }
    for (const ch of letters) {
      const key = document.createElement('button');
      key.className = 'key';
      key.textContent = ch;
      key.addEventListener('click', () => { ensureAudio(); Sfx.keyTap(); pressLetter(ch.toLowerCase()); });
      row.appendChild(key);
      keyEls[ch.toLowerCase()] = key;
    }
    kb.appendChild(row);
  });
}

function onPhysicalKey(event) {
  if (gameState !== 'pick') return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key >= 'a' && key <= 'z' && key.length === 1) {
    ensureAudio();
    Sfx.keyTap();
    pressLetter(key);
  } else if (key === 'backspace') {
    Sfx.keyTap();
    eraseLetter();
  } else if (key === 'enter') {
    lockWord();
  }
}

// ---- entry row ------------------------------------------------------------

function renderSetSlots(letters) {
  for (let i = 0; i < COLS; i += 1) {
    slotEls[i].textContent = letters[i] ? letters[i].toUpperCase() : '';
    slotEls[i].classList.toggle('filled', Boolean(letters[i]));
  }
}

function renderEntryEnabled(enabled) {
  el('keyboard').classList.toggle('disabled', !enabled);
  el('btn-lock').disabled = !enabled;
  el('btn-surprise').disabled = !enabled;
  for (const k in keyEls) keyEls[k].disabled = !enabled;
}

// ---- board ----------------------------------------------------------------

// Every flip runs on a timer, and a restart can land while one is still
// pending. The session number invalidates those timers: renderClearBoard
// bumps it, and each pending flip checks it before touching the board, so a
// stale flip can never land on a fresh round.
let revealSession = 0;

function renderClearBoard() {
  revealSession += 1;
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const tile = tileEls[r][c];
      tile.className = 'tile';
      tile.querySelector('.tile-front').textContent = '';
      // The back face keeps its colour class unless it is reset too: a tile
      // that was grey last round and green this round would carry both, and
      // the grey rule (declared last) would win and show the wrong colour.
      const back = tile.querySelector('.tile-back');
      back.className = 'tile-face tile-back';
      back.textContent = '';
    }
  }
}

// Flip one row open, tile by tile, with the sound and the little pop that
// belongs to each colour. `instant` skips the animation (screenshot scenes
// and tests) and lands the final state at once.
function renderReveal(row, guess, marks, instant, onDone) {
  let greenStep = 0;
  const tiles = tileEls[row];
  const session = revealSession;
  const applyTile = (c) => {
    if (session !== revealSession) return;
    const tile = tiles[c];
    const mark = marks[c];
    tile.querySelector('.tile-front').textContent = guess[c].toUpperCase();
    const back = tile.querySelector('.tile-back');
    back.textContent = guess[c].toUpperCase();
    back.classList.add(mark);
    tile.classList.add('revealed');
    if (mark === 'green') {
      greenStep += 1;
      Sfx.green(greenStep);
      const rect = tile.getBoundingClientRect();
      const boardRect = el('board').getBoundingClientRect();
      juiceBurst(rect.left - boardRect.left + rect.width / 2,
        rect.top - boardRect.top + rect.height / 2,
        ['#22c55e', '#a3e635', '#fde047'], 6, 180);
    } else if (mark === 'yellow') {
      Sfx.yellow();
    } else {
      Sfx.grey();
    }
    if (c === COLS - 1 && onDone) onDone();
  };
  if (instant) {
    for (let c = 0; c < COLS; c += 1) applyTile(c);
    return;
  }
  for (let c = 0; c < COLS; c += 1) {
    setTimeout(() => applyTile(c), 140 + c * 160);
  }
}

// ---- HUD ------------------------------------------------------------------

// Counts the score animations renderScore has started. A restart starts a
// fresh count-up; the session number stops the old animation loop from
// overwriting the new score mid-flight (see renderScore).
let scoreSession = 0;

function renderScore(value) {
  const node = el('score-num');
  const from = Number(node.dataset.value || 0);
  node.dataset.value = String(value);
  // In a screenshot scene the score lands at once: a count-up caught
  // mid-flight would disagree with the final panel in the same frame.
  if (document.body.classList.contains('shot')) {
    node.textContent = String(value);
    return;
  }
  // A restart starts a fresh count-up; the session number stops the old
  // animation loop from overwriting the new score mid-flight.
  const session = ++scoreSession;
  juiceCountUp(from, value, (v) => {
    if (session === scoreSession) node.textContent = String(v);
  });
}

function renderRound(n) {
  el('round-num').textContent = String(n);
}

function renderStreak(n) {
  el('streak-num').textContent = String(n);
}

function renderCandidatesLeft(n, total) {
  el('left-num').textContent = String(n);
  const pct = total > 0 ? Math.max(2, Math.round((n / total) * 100)) : 0;
  el('left-bar').style.width = pct + '%';
  el('left-label').textContent = n === 1 ? 'WORD LEFT' : 'WORDS LEFT';
}

function renderThinking(on, guessNum) {
  el('thinking').classList.toggle('on', on);
  el('thinking').textContent = on ? 'BOT IS THINKING' + (guessNum ? ' — GUESS ' + guessNum + ' OF 6' : '…') : '';
}

function renderMessage(text, kind) {
  const node = el('msg');
  node.textContent = text;
  node.className = 'msg' + (kind ? ' ' + kind : '');
}

function renderShakeBoard() {
  const board = el('board');
  board.classList.remove('shake');
  void board.offsetWidth;
  board.classList.add('shake');
}

// ---- screens ---------------------------------------------------------------

function renderShow(screen) {
  // The play screen is the page itself (board + entry); start, round and end
  // are overlays on top of it. Showing 'play' means hiding all three.
  for (const name of ['start', 'round', 'end']) {
    el('screen-' + name).classList.toggle('hidden', name !== screen);
  }
  el('hud').classList.toggle('hidden', screen === 'start');
  el('botbar').classList.toggle('hidden', screen === 'start');
  if (screen === 'start') {
    // The start screen is also the Help screen. Fresh load: it starts a
    // game. Opened mid-game (? button): the big button resumes, and a
    // separate restart is offered — restarting must be a deliberate choice,
    // never the accidental price of reading the rules.
    const inGame = gameState !== 'start';
    el('btn-start').textContent = inGame ? 'RESUME GAME' : 'START — ROUND 1';
    el('btn-restart').classList.toggle('hidden', !inGame);
  }
  if (screen === 'play') renderEntryEnabled(gameState === 'pick');
}

function renderRoundEnd(result) {
  el('round-title').textContent = result.stumped ? 'STUMPED!' : 'BOT GOT IT';
  el('round-title').className = result.stumped ? 'stumped' : 'caught';
  el('round-secret').textContent = 'Your word was ' + result.secret.toUpperCase() +
    ' — the bot needed ' + (result.stumped ? 'all 6 guesses and still missed' : result.guessesUsed + (result.guessesUsed === 1 ? ' guess' : ' guesses')) + '.';
  el('round-points').textContent = '+' + result.points + ' POINTS';
  el('round-tip').textContent = result.tip;
  el('round-total').textContent = 'TOTAL ' + result.total;
  renderShow('round');
}

function renderFinal(result) {
  el('final-score').textContent = String(result.total);
  el('final-rank').textContent = result.rank;
  el('final-best').textContent = 'BEST ' + result.best + (result.isNewBest ? ' — NEW BEST!' : '');
  el('final-line').textContent = result.line;
  renderShow('end');
}
