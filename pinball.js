(() => {
  'use strict';

  /* ======================================================================
     Neon Pinball — pure Canvas 2D + custom physics
     Logical board is W x H; the canvas buffer is scaled by devicePixelRatio.
     ====================================================================== */

  const W = 460;
  const H = 780;

  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');

  const bestEl = document.getElementById('best');
  const hudP1 = document.getElementById('hudP1');
  const hudP2 = document.getElementById('hudP2');
  const scoreP1El = document.getElementById('scoreP1');
  const scoreP2El = document.getElementById('scoreP2');
  const ballsP1El = document.getElementById('ballsP1');
  const ballsP2El = document.getElementById('ballsP2');
  const turnBanner = document.getElementById('turnBanner');
  const modeSelect = document.getElementById('modeSelect');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const startButton = document.getElementById('startButton');
  const muteButton = document.getElementById('muteButton');

  /* ---------- Canvas sizing (crisp on hi-dpi) ---------- */
  function sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  /* ---------- Tunables ---------- */
  const GRAVITY = 1500;        // px/s^2
  const WALL_E = 0.86;         // wall restitution
  const BUMPER_E = 1.0;        // bumper restitution
  const BUMPER_KICK = 260;     // extra push out of a bumper (px/s)
  const BALL_R = 11;
  const SPEED_CAP = 1700;
  const SUBSTEPS = 5;

  /* ---------- Geometry ---------- */
  // Walls: line segments {x1,y1,x2,y2}
  const walls = [
    { x1: 20, y1: 55, x2: 235, y2: 55 },    // flat roof (left)
    { x1: 235, y1: 55, x2: 440, y2: 150 },  // slanted top-right shoulder
    { x1: 20, y1: 55, x2: 20, y2: 560 },    // left wall
    { x1: 440, y1: 150, x2: 440, y2: 590 }, // right wall
    { x1: 20, y1: 560, x2: 140, y2: 700 },  // left funnel to drain
    { x1: 440, y1: 590, x2: 320, y2: 700 }, // right funnel to drain (steep, symmetric)
  ];

  // Slingshots — bouncy angled walls just above the flippers
  const slings = [
    { x1: 70, y1: 540, x2: 130, y2: 630, e: 1.0, kick: 240, flash: 0 },
    { x1: 390, y1: 540, x2: 330, y2: 630, e: 1.0, kick: 240, flash: 0 },
  ];

  // Bumpers: circles {x,y,r,score,flash}
  const bumpers = [
    { x: 150, y: 235, r: 27, score: 150, flash: 0 },
    { x: 285, y: 200, r: 27, score: 150, flash: 0 },
    { x: 218, y: 330, r: 25, score: 100, flash: 0 },
    { x: 330, y: 300, r: 22, score: 100, flash: 0 },
  ];

  // Flippers
  function makeFlipper(px, py, restAngle, activeAngle) {
    return {
      px, py, len: 76, thick: 9,
      restAngle, activeAngle,
      angle: restAngle, prevAngle: restAngle, omega: 0,
      active: false,
      upSpeed: 26, downSpeed: 16, // rad/s
      tipx: px, tipy: py,
    };
  }
  const D = Math.PI / 180;
  const leftFlipper = makeFlipper(140, 700, 33 * D, -24 * D);
  const rightFlipper = makeFlipper(320, 700, (180 - 33) * D, (180 + 24) * D);
  const flippers = [leftFlipper, rightFlipper];

  const DRAIN_Y = 742;

  /* ---------- State ---------- */
  const POCKET_X = 425, POCKET_Y = 560; // shooter pocket (bottom-right, above the funnel)
  const BALLS_PER_PLAYER = 3;
  let ball = { x: POCKET_X, y: POCKET_Y, vx: 0, vy: 0 };
  let players = [{ score: 0, balls: BALLS_PER_PLAYER }]; // per-player {score, balls}
  let current = 0;      // index of the player whose turn it is
  let numPlayers = 1;
  let selectedPlayers = 1; // chosen on the title overlay
  let best = Number(localStorage.getItem('pinball_best') || 0);
  let state = 'title';  // title | ready | playing | over
  let plunger = 0;      // 0..1 charge
  let plungerHeld = false;
  let soundOn = true;
  let stallT = 0;       // anti-soft-lock timer
  let bannerTimer;

  bestEl.textContent = best;

  /* ---------- Audio ---------- */
  let audio = null;
  function beep(freq, dur = 0.05, gain = 0.05, type = 'square') {
    if (!soundOn) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.value = gain;
      osc.connect(g);
      g.connect(audio.destination);
      osc.start();
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      osc.stop(audio.currentTime + dur);
    } catch (e) { /* ignore */ }
  }

  /* ---------- Vector / collision helpers ---------- */
  function closestOnSegment(px, py, x1, y1, x2, y2) {
    const abx = x2 - x1, aby = y2 - y1;
    const len2 = abx * abx + aby * aby || 1e-6;
    let t = ((px - x1) * abx + (py - y1) * aby) / len2;
    t = Math.max(0, Math.min(1, t));
    return { x: x1 + t * abx, y: y1 + t * aby };
  }

  // Resolve ball vs a segment with given thickness+restitution. Returns true on hit.
  function collideSegment(x1, y1, x2, y2, thick, e) {
    const c = closestOnSegment(ball.x, ball.y, x1, y1, x2, y2);
    let dx = ball.x - c.x, dy = ball.y - c.y;
    let dist = Math.hypot(dx, dy);
    const min = BALL_R + thick;
    if (dist >= min) return false;
    if (dist < 1e-4) { dx = 0; dy = -1; dist = 1; } // degenerate
    const nx = dx / dist, ny = dy / dist;
    // positional correction
    const pen = min - dist;
    ball.x += nx * pen;
    ball.y += ny * pen;
    // velocity reflection
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + e) * vn * nx;
      ball.vy -= (1 + e) * vn * ny;
    }
    return true;
  }

  function collideBumper(b) {
    const dx = ball.x - b.x, dy = ball.y - b.y;
    let dist = Math.hypot(dx, dy);
    const min = BALL_R + b.r;
    if (dist >= min) return false;
    if (dist < 1e-4) dist = 1e-4;
    const nx = dx / dist, ny = dy / dist;
    ball.x = b.x + nx * min;
    ball.y = b.y + ny * min;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + BUMPER_E) * vn * nx;
      ball.vy -= (1 + BUMPER_E) * vn * ny;
    }
    ball.vx += nx * BUMPER_KICK;
    ball.vy += ny * BUMPER_KICK;
    b.flash = 1;
    addScore(b.score);
    beep(660, 0.06, 0.06, 'square');
    return true;
  }

  function collideFlipper(f) {
    const c = closestOnSegment(ball.x, ball.y, f.px, f.py, f.tipx, f.tipy);
    let dx = ball.x - c.x, dy = ball.y - c.y;
    let dist = Math.hypot(dx, dy);
    const min = BALL_R + f.thick;
    if (dist >= min) return false;
    if (dist < 1e-4) { dx = 0; dy = -1; dist = 1; }
    const nx = dx / dist, ny = dy / dist;
    ball.x += nx * (min - dist);
    ball.y += ny * (min - dist);
    // surface velocity at contact due to flipper rotation
    const rx = c.x - f.px, ry = c.y - f.py;
    const svx = -f.omega * ry;
    const svy = f.omega * rx;
    // reflect relative to moving surface
    const rvx = ball.vx - svx, rvy = ball.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const e = 0.45;
      ball.vx -= (1 + e) * vn * nx;
      ball.vy -= (1 + e) * vn * ny;
    }
    // add a portion of the surface velocity to fling the ball
    ball.vx += svx * 0.55;
    ball.vy += svy * 0.55;
    return true;
  }

  /* ---------- Score / HUD ---------- */
  function addScore(n) {
    const p = players[current];
    p.score += n;
    (current === 0 ? scoreP1El : scoreP2El).textContent = p.score;
    if (p.score > best) {
      best = p.score;
      bestEl.textContent = best;
      localStorage.setItem('pinball_best', String(best));
    }
  }

  function ballDots(n) {
    let s = '';
    for (let i = 0; i < BALLS_PER_PLAYER; i++) s += `<i class="${i < n ? 'on' : ''}"></i>`;
    return s;
  }

  function updateHUD() {
    scoreP1El.textContent = players[0].score;
    ballsP1El.innerHTML = ballDots(players[0].balls);
    hudP1.classList.toggle('active', current === 0 && state !== 'over');
    if (numPlayers > 1) {
      hudP2.hidden = false;
      scoreP2El.textContent = players[1].score;
      ballsP2El.innerHTML = ballDots(players[1].balls);
      hudP2.classList.toggle('active', current === 1 && state !== 'over');
    } else {
      hudP2.hidden = true;
    }
    bestEl.textContent = best;
  }

  function showTurnBanner(text) {
    turnBanner.textContent = text;
    turnBanner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => turnBanner.classList.remove('show'), 1100);
  }

  /* ---------- Ball lifecycle ---------- */
  function resetBallToLane() {
    ball = { x: POCKET_X, y: POCKET_Y, vx: 0, vy: 0 };
    plunger = 0;
    state = 'ready';
  }

  function launchBall() {
    if (state !== 'ready') return;
    const power = 1150 + plunger * 420; // up-and-left arc into the playfield
    ball.vx = -power * 0.47;
    ball.vy = -power * 0.88;
    plunger = 0;
    state = 'playing';
    beep(180, 0.14, 0.06, 'sawtooth');
  }

  function drain() {
    players[current].balls--;
    beep(120, 0.25, 0.06, 'sawtooth');
    updateHUD();
    nextTurn();
  }

  function nextTurn() {
    if (players.every((p) => p.balls <= 0)) { gameOver(); return; }
    // In 2-player, hand the ball to the other player if they still have balls.
    if (numPlayers > 1) {
      const other = 1 - current;
      if (players[other].balls > 0) current = other;
    }
    // Skip a player who is already out of balls.
    if (players[current].balls <= 0) current = players.findIndex((p) => p.balls > 0);
    resetBallToLane();
    updateHUD();
    if (numPlayers > 1) showTurnBanner(`PLAYER ${current + 1}`);
  }

  function gameOver() {
    state = 'over';
    let title = 'GAME OVER', text;
    if (numPlayers > 1) {
      const s1 = players[0].score, s2 = players[1].score;
      if (s1 === s2) { text = `무승부  ·  P1 ${s1} : ${s2} P2`; }
      else { const w = s1 > s2 ? 1 : 2; title = `PLAYER ${w} 승리! 🏆`; text = `P1 ${s1}  :  ${s2} P2`; }
    } else {
      const s = players[0].score;
      text = `최종 점수 ${s}점` + (s >= best && s > 0 ? ' · 최고 기록! 🏆' : '');
    }
    updateHUD();
    showOverlay(title, text, '다시 하기', false);
  }

  /* ---------- Flipper update ---------- */
  function updateFlipper(f, dt) {
    f.prevAngle = f.angle;
    const target = f.active ? f.activeAngle : f.restAngle;
    const speed = f.active ? f.upSpeed : f.downSpeed;
    const diff = target - f.angle;
    const step = speed * dt;
    if (Math.abs(diff) <= step) f.angle = target;
    else f.angle += Math.sign(diff) * step;
    f.omega = (f.angle - f.prevAngle) / dt;
    f.tipx = f.px + Math.cos(f.angle) * f.len;
    f.tipy = f.py + Math.sin(f.angle) * f.len;
  }

  /* ---------- Physics step ---------- */
  function physics(dt) {
    for (const f of flippers) updateFlipper(f, dt);

    if (state === 'title' || state === 'over') return;

    // Hold the ball still in the shooter pocket until launch.
    if (state === 'ready') {
      ball.x = POCKET_X; ball.y = POCKET_Y; ball.vx = 0; ball.vy = 0;
      return;
    }

    // gravity + integrate
    ball.vy += GRAVITY * dt;

    // clamp speed
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > SPEED_CAP) {
      ball.vx = (ball.vx / sp) * SPEED_CAP;
      ball.vy = (ball.vy / sp) * SPEED_CAP;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // collisions
    for (const w of walls) collideSegment(w.x1, w.y1, w.x2, w.y2, 0, WALL_E);
    for (const s of slings) {
      if (collideSegment(s.x1, s.y1, s.x2, s.y2, 4, s.e)) {
        // kick along the sling normal (toward play)
        const nx = -(s.y2 - s.y1), ny = (s.x2 - s.x1);
        const nl = Math.hypot(nx, ny) || 1;
        const dir = ball.x < W / 2 ? 1 : -1; // push toward center-up
        ball.vx += (nx / nl) * s.kick * dir * 0.0; // normal handled by reflection; add upward pop
        ball.vy -= 120;
        s.flash = 1;
        addScore(60);
        beep(520, 0.05, 0.05, 'square');
      }
    }
    for (const b of bumpers) collideBumper(b);
    if (state === 'playing') for (const f of flippers) collideFlipper(f);

    // keep ball inside horizontal bounds defensively
    if (ball.x < 20 + BALL_R && ball.y < 560) { ball.x = 20 + BALL_R; if (ball.vx < 0) ball.vx *= -WALL_E; }

    // anti soft-lock: if the ball is nearly stopped in the lower area, nudge it toward the drain
    const sp2 = Math.hypot(ball.vx, ball.vy);
    if (state === 'playing' && sp2 < 22 && ball.y > 520) stallT += dt;
    else stallT = 0;
    if (stallT > 0.45) {
      ball.vy += 320;
      ball.vx += ball.x < W / 2 ? 70 : -70;
      stallT = 0;
    }

    // drain (ball fell past the flippers)
    if (state === 'playing' && ball.y - BALL_R > DRAIN_Y) drain();
  }

  /* ---------- Timing ---------- */
  let lastT = 0;
  let acc = 0;
  const STEP = 1 / 120;

  function frame(t) {
    if (!lastT) lastT = t;
    let dt = (t - lastT) / 1000;
    lastT = t;
    if (dt > 0.05) dt = 0.05; // avoid spiral after tab switch

    // plunger charge
    if (state === 'ready' && plungerHeld) plunger = Math.min(1, plunger + dt * 1.1);

    acc += dt;
    while (acc >= STEP) {
      const sub = STEP / SUBSTEPS;
      for (let i = 0; i < SUBSTEPS; i++) physics(sub);
      acc -= STEP;
    }

    // decay flashes
    for (const b of bumpers) if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4);
    for (const s of slings) if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 5);

    render();
    requestAnimationFrame(frame);
  }

  /* ---------- Rendering ---------- */
  function render() {
    ctx.clearRect(0, 0, W, H);

    // playfield background
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#12141d');
    g.addColorStop(1, '#0a0b10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,.035)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // walls
    ctx.strokeStyle = 'rgba(148,168,255,.55)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const w of walls) {
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
    }

    // slingshots
    for (const s of slings) {
      ctx.strokeStyle = s.flash > 0 ? '#ffffff' : 'rgba(255,123,114,.85)';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    }

    // bumpers
    for (const b of bumpers) {
      const lit = b.flash;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      const bg = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.2, b.x, b.y, b.r);
      bg.addColorStop(0, lit ? '#ffffff' : '#e8ff8f');
      bg.addColorStop(1, lit ? '#d6ff46' : '#8fae2c');
      ctx.fillStyle = bg;
      ctx.shadowColor = 'rgba(214,255,70,' + (0.4 + lit * 0.6) + ')';
      ctx.shadowBlur = 16 + lit * 24;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(11,12,16,.6)';
      ctx.stroke();
    }

    // flippers
    for (const f of flippers) {
      ctx.strokeStyle = '#d6ff46';
      ctx.lineWidth = f.thick * 2;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(214,255,70,.5)';
      ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(f.tipx, f.tipy); ctx.stroke();
      ctx.shadowBlur = 0;
      // pivot cap
      ctx.beginPath(); ctx.arc(f.px, f.py, 6, 0, Math.PI * 2); ctx.fillStyle = '#1b1e27'; ctx.fill();
    }

    // plunger charge indicator near the shooter pocket when ready
    if (state === 'ready') {
      const barH = 96, barX = 452 - 460 + 8; // keep inside board (right edge)
      const bx = 444 - 8, by = 560;
      const h = barH * plunger;
      ctx.strokeStyle = 'rgba(214,255,70,.7)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, 10, barH);
      ctx.fillStyle = 'rgba(214,255,70,.5)';
      ctx.fillRect(bx, by + barH - h, 10, h);
      // aim arrow from the pocket
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(POCKET_X, POCKET_Y);
      ctx.lineTo(POCKET_X - 70, POCKET_Y - 130);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ball
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    const bg = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, BALL_R);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.5, '#cfd4e0');
    bg.addColorStop(1, '#6b7180');
    ctx.fillStyle = bg;
    ctx.shadowColor = 'rgba(255,255,255,.35)';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  /* ---------- Overlay ---------- */
  function showOverlay(title, text, btn, showMode = true) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startButton.textContent = btn;
    modeSelect.style.display = showMode ? '' : 'none';
    overlay.classList.remove('hidden');
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  function startGame() {
    numPlayers = selectedPlayers;
    players = [];
    for (let i = 0; i < numPlayers; i++) players.push({ score: 0, balls: BALLS_PER_PLAYER });
    current = 0;
    for (const b of bumpers) b.flash = 0;
    resetBallToLane();
    updateHUD();
    hideOverlay();
    if (numPlayers > 1) showTurnBanner('PLAYER 1');
    if (audio && audio.state === 'suspended') audio.resume();
  }

  /* ---------- Input ---------- */
  function setLeft(v) { leftFlipper.active = v; if (v) beep(300, 0.03, 0.03); }
  function setRight(v) { rightFlipper.active = v; if (v) beep(300, 0.03, 0.03); }

  document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { setLeft(true); e.preventDefault(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyL') { setRight(true); e.preventDefault(); }
    else if (e.code === 'Space') {
      e.preventDefault();
      if (state === 'ready') plungerHeld = true;
      else if (state === 'title' || state === 'over') startGame();
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') setLeft(false);
    else if (e.code === 'ArrowRight' || e.code === 'KeyL') setRight(false);
    else if (e.code === 'Space') { if (plungerHeld) { plungerHeld = false; launchBall(); } }
  });

  // Touch / mouse buttons
  const btnLeft = document.getElementById('btnLeft');
  const btnRight = document.getElementById('btnRight');
  const btnLaunch = document.getElementById('btnLaunch');

  function bindHold(el, onDown, onUp) {
    const down = (e) => { e.preventDefault(); el.classList.add('pressed'); onDown(); };
    const up = (e) => { e.preventDefault(); el.classList.remove('pressed'); onUp(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }
  bindHold(btnLeft, () => setLeft(true), () => setLeft(false));
  bindHold(btnRight, () => setRight(true), () => setRight(false));
  bindHold(btnLaunch,
    () => { if (state === 'ready') plungerHeld = true; },
    () => { if (plungerHeld) { plungerHeld = false; launchBall(); } });

  modeSelect.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPlayers = Number(btn.dataset.players);
      modeSelect.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  startButton.addEventListener('click', startGame);
  muteButton.addEventListener('click', () => {
    soundOn = !soundOn;
    muteButton.textContent = soundOn ? '🔊 소리 켜짐' : '🔇 소리 꺼짐';
  });

  /* ---------- Go ---------- */
  updateHUD();
  showOverlay('NEON PINBALL', '플레이어 수를 고르고 시작하세요. 각자 공 3개!', '게임 시작');
  requestAnimationFrame(frame);
})();
