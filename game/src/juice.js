// juice.js — the feel layer of STUMP THE BOT: particles, screen shake,
// score count-ups and confetti. Juice is never a mechanic: the game plays
// and is won exactly the same with it all switched off (JUICE.on = false),
// and every effect returns to rest — a shake decays, a pop settles, a burst
// fades — so feedback never becomes the new normal.
//
// Tiers follow the game-feel rule of thumb: a small event gets a tick and a
// few sparks, a big one gets a shake, a burst and a sound together, all
// inside 100 ms of the event.
const JUICE = {
  on: true,
  trauma: 0,
  particles: [],
  raf: 0,
  lastTime: 0,
};

// The canvas every particle draws on; it sits above the board, below the panels.
let juiceCanvas = null;
let juiceCtx = null;

function juiceInit(canvas) {
  juiceCanvas = canvas;
  juiceCtx = canvas.getContext('2d');
  const resize = () => {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.floor(rect.width);
    canvas.height = Math.floor(rect.height);
  };
  resize();
  window.addEventListener('resize', resize);
  JUICE.lastTime = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - JUICE.lastTime) / 1000);
    JUICE.lastTime = now;
    juiceStep(dt);
    JUICE.raf = requestAnimationFrame(loop);
  };
  JUICE.raf = requestAnimationFrame(loop);
}

// Add shake: trauma 0..1, and the visible shake is trauma squared, so a light
// tap barely moves and a big hit really lands. It decays back to zero.
function juiceShake(amount) {
  if (!JUICE.on) return;
  JUICE.trauma = Math.min(1, JUICE.trauma + amount);
}

function juiceShakeOffset() {
  const t = JUICE.trauma * JUICE.trauma;
  if (t <= 0.001) return { x: 0, y: 0 };
  const now = performance.now() / 1000;
  return {
    x: t * 10 * Math.sin(now * 47.3) + t * 4 * Math.sin(now * 23.1),
    y: t * 8 * Math.sin(now * 39.7 + 1.3),
  };
}

// A burst of sparks at board coordinates (x, y): coloured squares that fly
// out, spin, slow down and fade within half a second.
function juiceBurst(x, y, colors, count, speed) {
  if (!JUICE.on || juiceCtx === null) return;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const vel = (speed || 220) * (0.4 + Math.random() * 0.8);
    JUICE.particles.push({
      x, y,
      vx: Math.cos(angle) * vel,
      vy: Math.sin(angle) * vel - 60,
      life: 0.45 + Math.random() * 0.25,
      age: 0,
      size: 4 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      spin: (Math.random() - 0.5) * 12,
      rot: Math.random() * Math.PI,
    });
  }
}

// Confetti for a stump: a rain of coloured rectangles from the top of the board.
function juiceConfetti() {
  if (!JUICE.on || juiceCanvas === null) return;
  const colors = ['#22c55e', '#eab308', '#3b82f6', '#ec4899', '#f97316', '#a855f7'];
  for (let i = 0; i < 90; i += 1) {
    JUICE.particles.push({
      x: Math.random() * juiceCanvas.width,
      y: -20 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 60,
      vy: 120 + Math.random() * 160,
      life: 1.6 + Math.random() * 0.8,
      age: 0,
      size: 5 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      spin: (Math.random() - 0.5) * 10,
      rot: Math.random() * Math.PI,
    });
  }
}

function juiceStep(dt) {
  if (juiceCtx === null || juiceCanvas === null) return;
  JUICE.trauma = Math.max(0, JUICE.trauma - dt * 1.4);
  juiceCtx.clearRect(0, 0, juiceCanvas.width, juiceCanvas.height);
  const alive = [];
  for (const p of JUICE.particles) {
    p.age += dt;
    if (p.age >= p.life) continue;
    p.vy += 260 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    const alpha = 1 - p.age / p.life;
    juiceCtx.save();
    juiceCtx.globalAlpha = alpha;
    juiceCtx.translate(p.x, p.y);
    juiceCtx.rotate(p.rot);
    juiceCtx.fillStyle = p.color;
    juiceCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    juiceCtx.restore();
    alive.push(p);
  }
  JUICE.particles = alive;
}

// Count a number up over ~500 ms with an ease-out, calling back each frame.
// Used for the score so points land with weight instead of snapping.
function juiceCountUp(from, to, onFrame, done) {
  if (!JUICE.on) {
    onFrame(to);
    if (done) done();
    return;
  }
  const start = performance.now();
  const dur = 500;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onFrame(to);
    if (done) done();
  };
  const tick = (now) => {
    if (finished) return;
    // Clamped both ways: a frame timestamp can land before `start` (the
    // frame the callback belongs to started before this count-up did), and
    // without the lower clamp the value briefly dips below `from`.
    const t = Math.max(0, Math.min(1, (now - start) / dur));
    const eased = 1 - Math.pow(1 - t, 3);
    onFrame(Math.round(from + (to - from) * eased));
    if (t < 1) requestAnimationFrame(tick);
    else finish();
  };
  requestAnimationFrame(tick);
  // Safety net: if animation frames stall (background tab, headless capture),
  // the value still lands instead of freezing mid-count.
  setTimeout(finish, dur + 100);
}
