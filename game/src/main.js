// Prismreef Postcards — game loop, rules and input.
//
// Find a lie in either panel to ring it on both. Chain finds inside the
// combo window to raise the multiplier x2..x5; three FAST finds in a row
// ignite Fever Rush — ten seconds of double score under a confetti sky.
// Wrong clicks cost 5 seconds, reset the combo and stamp a red X (in One
// Breath mode a single wrong click ends the run). Hints pulse a quadrant,
// never the exact spot. The magnifier mirrors 2x on both panels at once.

import {
  W, H, PANEL_LX, PANEL_RX, PANEL_Y, PANEL_W, PANEL_H,
  RULES, FONT_DISPLAY, GOLD, MINT, CORAL, clamp,
} from './config.js';
import { SCENES } from './scenes.js';
import { paintScene } from './paint.js';
import { drawBackdrop, drawMap, drawHud, drawPaused, drawClear, drawFail, layoutButtons } from './hud.js';
import { Fx } from './fx.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { loadProgress, saveProgress, starsFor } from './state.js';
import { mulberry32, hashString, shuffled, todayCode, seedFromUrl } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const baseSeed = seedFromUrl();
const fx = new Fx();

const g = {
  screen: 'map', // map | play | paused | clear | fail
  mode: 'campaign', // campaign | endless | daily
  sceneIndex: 0,
  scene: SCENES[0],
  activeDiffs: SCENES[0].diffs,
  activeIds: new Set(SCENES[0].diffs.map((d) => d.id)),
  found: new Set(),
  timeLeft: 0,
  timeTotal: 1,
  score: 0,
  combo: 1,
  comboT: 0,
  fastStreak: 0,
  lastFindAt: -99,
  feverT: 0,
  wrong: 0,
  hintsLeft: RULES.hintsPerScene,
  hintsUsed: 0,
  hintCd: 0,
  hintQuadrant: -1,
  hintAt: -99,
  oneBreath: false,
  muted: false,
  lensOn: false,
  lensHeld: false,
  endlessRound: 1,
  dailyCode: todayCode(),
  progress: loadProgress(SCENES.length),
  breakdown: { findPts: 0, timeBonus: 0, accuracyBonus: 0, feverBonus: 0 },
  earnedStars: 0,
  newBest: false,
  clearAt: 0,
  failReason: 'time',
  shake: 0,
  lastTickSec: -1,
  roundFindPts: 0,
  roundFeverBonus: 0,
};

let now = 0;
let pointer = { x: W / 2, y: H / 2, inPanel: -1, px: 0, py: 0 };
let kbCursor = { x: PANEL_W / 2, y: PANEL_H / 2, panel: 0, visible: false };

function announce(msg) { if (statusEl) statusEl.textContent = msg; }

// ---------- run setup ----------
function subsetFor(scene, seedKey, count) {
  const rng = mulberry32(hashString(seedKey));
  return shuffled(rng, scene.diffs).slice(0, Math.min(count, scene.diffs.length));
}

function startRun(sceneIndex, mode, keepScore = false) {
  g.mode = mode;
  g.sceneIndex = sceneIndex;
  g.scene = SCENES[sceneIndex];
  if (mode === 'daily') {
    g.activeDiffs = subsetFor(g.scene, 'daily:' + g.dailyCode, 8);
    g.timeTotal = g.scene.timeSec;
  } else if (mode === 'endless') {
    const count = Math.min(g.scene.diffs.length, 6 + g.endlessRound);
    g.activeDiffs = subsetFor(g.scene, `endless:${baseSeed}:${g.endlessRound}`, count);
    g.timeTotal = Math.max(75, g.scene.timeSec - g.endlessRound * 6);
  } else {
    g.activeDiffs = g.scene.diffs.slice();
    g.timeTotal = g.scene.timeSec;
  }
  g.activeIds = new Set(g.activeDiffs.map((d) => d.id));
  g.found = new Set();
  g.timeLeft = g.timeTotal;
  if (!keepScore) g.score = 0;
  g.combo = 1;
  g.comboT = 0;
  g.fastStreak = 0;
  g.lastFindAt = -99;
  g.feverT = 0;
  g.wrong = 0;
  g.hintsLeft = RULES.hintsPerScene;
  g.hintsUsed = 0;
  g.hintCd = 0;
  g.hintQuadrant = -1;
  g.shake = 0;
  g.lastTickSec = -1;
  g.roundFindPts = 0;
  g.roundFeverBonus = 0;
  g.newBest = false;
  fx.clear();
  g.screen = 'play';
  announce(`${g.scene.name}. Find ${g.activeDiffs.length} differences. ${g.oneBreath ? 'One Breath: one wrong click ends the run.' : ''}`);
}

function startEndless() {
  g.endlessRound = 1;
  const rng = mulberry32(hashString('endless-first:' + baseSeed));
  startRun(Math.floor(rng() * SCENES.length), 'endless');
}
function nextEndlessRound() {
  g.endlessRound += 1;
  const rng = mulberry32(hashString(`endless-scene:${baseSeed}:${g.endlessRound}`));
  let idx = Math.floor(rng() * SCENES.length);
  if (idx === g.sceneIndex) idx = (idx + 1) % SCENES.length;
  startRun(idx, 'endless', true);
}
function startDaily() {
  const idx = hashString('daily-scene:' + g.dailyCode) % SCENES.length;
  startRun(idx, 'daily');
}

// ---------- rules ----------
function panelOrigins() {
  const sh = g.shake > 0 ? (Math.random() - 0.5) * 14 * g.shake : 0;
  const sh2 = g.shake > 0 ? (Math.random() - 0.5) * 10 * g.shake : 0;
  return [
    { x: PANEL_LX + sh, y: PANEL_Y + sh2 },
    { x: PANEL_RX + sh, y: PANEL_Y + sh2 },
  ];
}

function tryClick(panel, px, py) {
  if (g.screen !== 'play') return;
  // nearest unfound difference within its radius wins
  let best = null;
  let bestDist = Infinity;
  for (const d of g.activeDiffs) {
    if (g.found.has(d.id)) continue;
    const dist = Math.hypot(px - d.x, py - d.y);
    if (dist <= d.r + 8 && dist < bestDist) { best = d; bestDist = dist; }
  }
  const origins = panelOrigins();
  if (best) {
    g.found.add(best.id);
    fx.popRing(best.id, now);
    const sinceLast = now - g.lastFindAt;
    g.combo = sinceLast <= RULES.comboWindowSec ? Math.min(RULES.comboMax, g.combo + 1) : 1;
    g.comboT = RULES.comboWindowSec;
    // Fever Rush: three fast finds in a row
    if (g.feverT <= 0) {
      g.fastStreak = sinceLast <= RULES.feverFastSec ? g.fastStreak + 1 : 1;
      if (g.fastStreak >= RULES.feverStreak) {
        g.feverT = RULES.feverDurationSec;
        g.fastStreak = 0;
        sfx.fever();
        fx.confettiRain(W);
        fx.floater(W / 2, 210, 'FEVER RUSH! SCORE x2', GOLD, true);
        announce('Fever Rush! Double score for ten seconds.');
      }
    }
    g.lastFindAt = now;
    const feverMult = g.feverT > 0 ? 2 : 1;
    const pts = RULES.baseFindPoints * g.combo * feverMult;
    if (feverMult === 2) g.roundFeverBonus += RULES.baseFindPoints * g.combo;
    g.score += pts;
    g.roundFindPts += pts;
    sfx.find(g.combo);
    for (const o of origins) {
      fx.burst(o.x + best.x, o.y + best.y, [MINT, GOLD, '#ffffff', CORAL], 24, 210);
    }
    const o = origins[panel];
    fx.floater(o.x + best.x, o.y + best.y - 44,
      `+${pts}${feverMult === 2 ? ' FEVER!' : g.combo > 1 ? ` x${g.combo}` : ''}`,
      feverMult === 2 ? GOLD : MINT, feverMult === 2);
    announce(`Found: ${best.label}. ${g.activeDiffs.length - g.found.size} left.`);
    if (g.found.size >= g.activeDiffs.length) clearScene();
  } else {
    g.wrong += 1;
    g.combo = 1;
    g.comboT = 0;
    g.fastStreak = 0;
    g.shake = 1;
    fx.wrong(px, py, panel, now);
    sfx.wrong();
    if (g.oneBreath) {
      failScene('onebreath');
      return;
    }
    g.timeLeft = Math.max(0, g.timeLeft - RULES.wrongPenaltySec);
    const o = origins[panel];
    fx.floater(o.x + px, o.y + py - 40, `-${RULES.wrongPenaltySec}s`, CORAL, false);
    announce(`Wrong. Minus ${RULES.wrongPenaltySec} seconds.`);
    if (g.timeLeft <= 0) failScene('time');
  }
}

function useHint() {
  if (g.screen !== 'play' || g.hintsLeft <= 0 || g.hintCd > 0) return;
  const remaining = g.activeDiffs.filter((d) => !g.found.has(d.id));
  if (!remaining.length) return;
  const rng = mulberry32(hashString(`hint:${baseSeed}:${g.scene.id}:${g.hintsUsed}:${g.found.size}`));
  const target = remaining[Math.floor(rng() * remaining.length)];
  g.hintQuadrant = (target.y >= PANEL_H / 2 ? 2 : 0) + (target.x >= PANEL_W / 2 ? 1 : 0);
  g.hintAt = now;
  g.hintsLeft -= 1;
  g.hintsUsed += 1;
  g.hintCd = RULES.hintCooldownSec;
  sfx.hint();
  announce('Hint: a difference hides in the pulsing quadrant.');
}

function clearScene() {
  const timeBonus = Math.ceil(g.timeLeft) * 10;
  const accuracyBonus = g.wrong === 0 ? 500 : Math.max(0, 300 - g.wrong * 60);
  g.breakdown = {
    findPts: g.roundFindPts,
    timeBonus,
    accuracyBonus,
    feverBonus: g.roundFeverBonus,
  };
  g.score += timeBonus + accuracyBonus;
  g.earnedStars = starsFor({
    timeLeft: g.timeLeft, timeTotal: g.timeTotal,
    wrong: g.wrong, hintsUsed: g.hintsUsed, oneBreath: g.oneBreath,
  });
  g.clearAt = now;
  g.screen = 'clear';
  sfx.clear();
  fx.confettiRain(W);
  if (g.mode === 'campaign') {
    const p = g.progress;
    if (g.sceneIndex + 2 > p.unlocked && g.sceneIndex + 1 < SCENES.length) {
      p.unlocked = g.sceneIndex + 2;
      sfx.unlock();
    }
    p.stars[g.sceneIndex] = Math.max(p.stars[g.sceneIndex], g.earnedStars);
    if (g.score > p.best[g.sceneIndex]) { p.best[g.sceneIndex] = g.score; g.newBest = true; }
    if (g.oneBreath) p.oneBreath[g.sceneIndex] = true;
    saveProgress(p);
  } else if (g.mode === 'daily') {
    const prev = g.progress.dailyDone[g.dailyCode] || 0;
    if (g.score > prev) { g.progress.dailyDone[g.dailyCode] = g.score; g.newBest = prev > 0; }
    saveProgress(g.progress);
  } else if (g.mode === 'endless') {
    if (g.score > g.progress.endlessBest) { g.progress.endlessBest = g.score; g.newBest = true; }
    saveProgress(g.progress);
  }
  announce(`Postcard clear! Total ${g.score} points, ${g.earnedStars} stars.`);
}

function failScene(reason) {
  g.failReason = reason;
  g.screen = 'fail';
  sfx.fail();
  announce(reason === 'onebreath' ? 'One Breath broken. Run over.' : "Time's up.");
}

// ---------- drawing ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPanels() {
  const origins = panelOrigins();
  const labels = ['POSTCARD A', 'POSTCARD B — SPOT THE LIES'];
  origins.forEach((o, i) => {
    // frame
    rr(o.x - 6, o.y - 6, PANEL_W + 12, PANEL_H + 12, 20);
    ctx.fillStyle = g.feverT > 0 ? GOLD : '#fff6e3';
    ctx.fill();
    ctx.save();
    rr(o.x, o.y, PANEL_W, PANEL_H, 14);
    ctx.clip();
    ctx.translate(o.x, o.y);
    paintScene(ctx, g.scene, i, now, g.activeIds);
    ctx.restore();
    // label tag
    ctx.save();
    ctx.font = `bold 15px ${FONT_DISPLAY}`;
    const tw = ctx.measureText(labels[i]).width + 26;
    rr(o.x + 12, o.y + 12, tw, 30, 15);
    ctx.fillStyle = i === 0 ? 'rgba(20,60,50,0.88)' : 'rgba(140,20,60,0.9)';
    ctx.fill();
    ctx.fillStyle = '#fff6e3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], o.x + 12 + tw / 2, o.y + 28);
    ctx.restore();
  });
  if (g.hintQuadrant >= 0 && now - g.hintAt < RULES.hintPulseSec)
    fx.drawHintPulse(ctx, g.hintQuadrant, origins, PANEL_H, now, g.hintAt);
  fx.drawRings(ctx, g.activeDiffs, g.found, origins, now);
  fx.drawWrong(ctx, origins, now);
  if ((g.lensOn || g.lensHeld) && pointer.inPanel >= 0 && g.screen === 'play')
    drawLens(origins);
  if (kbCursor.visible && g.screen === 'play') {
    const o = origins[kbCursor.panel];
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(o.x + kbCursor.x, o.y + kbCursor.y, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o.x + kbCursor.x - 28, o.y + kbCursor.y); ctx.lineTo(o.x + kbCursor.x - 10, o.y + kbCursor.y);
    ctx.moveTo(o.x + kbCursor.x + 10, o.y + kbCursor.y); ctx.lineTo(o.x + kbCursor.x + 28, o.y + kbCursor.y);
    ctx.moveTo(o.x + kbCursor.x, o.y + kbCursor.y - 28); ctx.lineTo(o.x + kbCursor.x, o.y + kbCursor.y - 10);
    ctx.moveTo(o.x + kbCursor.x, o.y + kbCursor.y + 10); ctx.lineTo(o.x + kbCursor.x, o.y + kbCursor.y + 28);
    ctx.stroke();
    ctx.restore();
  }
}

function drawLens(origins) {
  const { px, py } = pointer;
  origins.forEach((o, i) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(o.x + px, o.y + py, RULES.lensRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(o.x + px, o.y + py);
    ctx.scale(RULES.lensZoom, RULES.lensZoom);
    ctx.translate(-px, -py);
    paintScene(ctx, g.scene, i, now, g.activeIds);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(o.x + px, o.y + py, RULES.lensRadius, 0, Math.PI * 2);
    ctx.lineWidth = 7;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(27,16,53,0.85)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(o.x + px, o.y + py, 4, 0, Math.PI * 2);
    ctx.fillStyle = CORAL;
    ctx.fill();
    ctx.restore();
  });
}

function draw() {
  drawBackdrop(ctx, now);
  if (g.screen === 'map') {
    drawMap(ctx, g, now);
  } else {
    drawHud(ctx, g, now);
    drawPanels();
    if (g.screen === 'paused') drawPaused(ctx, g);
    if (g.screen === 'clear') drawClear(ctx, g, now);
    if (g.screen === 'fail') drawFail(ctx, g);
  }
  fx.drawParticles(ctx);
  fx.drawFloaters(ctx, FONT_DISPLAY);
  if (g.feverT > 0 && g.screen === 'play') {
    const a = 0.10 + 0.07 * Math.sin(now * 9);
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(255,93,115,0)');
    vg.addColorStop(1, `rgba(255,60,90,${a + 0.12})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- update ----------
let lastTs = performance.now();
let frozen = false; // screenshot staging freezes the clock mid-action
function frame(ts) {
  const dt = frozen ? 0 : Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  now += dt;
  if (g.screen === 'play') {
    g.timeLeft -= dt;
    if (g.comboT > 0) {
      g.comboT -= dt;
      if (g.comboT <= 0) { g.combo = 1; g.fastStreak = 0; }
    }
    if (g.feverT > 0) {
      g.feverT -= dt;
      if (g.feverT <= 0) { g.feverT = 0; sfx.feverEnd(); }
    }
    if (g.hintCd > 0) g.hintCd -= dt;
    const sec = Math.ceil(g.timeLeft);
    if (sec <= 10 && sec > 0 && sec !== g.lastTickSec) { g.lastTickSec = sec; sfx.tick(); }
    if (g.timeLeft <= 0) { g.timeLeft = 0; failScene('time'); }
  }
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 3.2);
  fx.update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---------- input ----------
function toCanvas(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}
function updatePointer(x, y) {
  pointer.x = x; pointer.y = y;
  pointer.inPanel = -1;
  const origins = [{ x: PANEL_LX, y: PANEL_Y }, { x: PANEL_RX, y: PANEL_Y }];
  origins.forEach((o, i) => {
    if (x >= o.x && x <= o.x + PANEL_W && y >= o.y && y <= o.y + PANEL_H) {
      pointer.inPanel = i;
      pointer.px = x - o.x;
      pointer.py = y - o.y;
    }
  });
}
canvas.addEventListener('pointermove', (e) => {
  const p = toCanvas(e);
  updatePointer(p.x, p.y);
  kbCursor.visible = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.focus();
  const p = toCanvas(e);
  updatePointer(p.x, p.y);
  if (e.button === 2) { g.lensHeld = true; return; }
  if (e.button !== 0) return;
  // buttons first
  for (const btn of layoutButtons(g)) {
    if (p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h) {
      handleButton(btn.id);
      return;
    }
  }
  if (g.screen === 'play' && pointer.inPanel >= 0)
    tryClick(pointer.inPanel, pointer.px, pointer.py);
});
window.addEventListener('pointerup', (e) => { if (e.button === 2) g.lensHeld = false; });

function handleButton(id) {
  sfx.click();
  if (id.startsWith('scene:')) {
    const i = Number(id.slice(6));
    if (i < g.progress.unlocked) startRun(i, 'campaign');
    else announce('That postcard is locked. Clear the previous one first.');
  } else if (id === 'endless') startEndless();
  else if (id === 'daily') startDaily();
  else if (id === 'onebreath') {
    g.oneBreath = !g.oneBreath;
    announce(g.oneBreath ? 'One Breath on: one wrong click ends the run.' : 'One Breath off.');
  } else if (id === 'mute') toggleMute();
  else if (id === 'hint') useHint();
  else if (id === 'lens') g.lensOn = !g.lensOn;
  else if (id === 'pause') { if (g.screen === 'play') g.screen = 'paused'; }
  else if (id === 'resume') g.screen = 'play';
  else if (id === 'restart') startRun(g.sceneIndex, g.mode, g.mode === 'endless');
  else if (id === 'quit' || id === 'map') { g.screen = 'map'; fx.clear(); }
  else if (id === 'replay') startRun(g.sceneIndex, g.mode, false);
  else if (id === 'next') {
    if (g.mode === 'endless') nextEndlessRound();
    else if (g.sceneIndex + 1 < SCENES.length) startRun(g.sceneIndex + 1, 'campaign');
    else g.screen = 'map';
  }
}
function toggleMute() {
  g.muted = !g.muted;
  setMuted(g.muted);
  announce(g.muted ? 'Sound off.' : 'Sound on.');
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'shift' || k === 'm') g.lensHeld = true;
  if (k === 'n') { toggleMute(); return; }
  if (g.screen === 'map') {
    if (k >= '1' && k <= '7') handleButton('scene:' + (Number(k) - 1));
    else if (k === 'e') startEndless();
    else if (k === 'd') startDaily();
    else if (k === 'f') handleButton('onebreath');
    return;
  }
  if (g.screen === 'play') {
    if (k === 'h') useHint();
    else if (k === 'p' || k === 'escape') g.screen = 'paused';
    else if (k === 'r') startRun(g.sceneIndex, g.mode, g.mode === 'endless');
    else if (k === 'l') g.lensOn = !g.lensOn;
    else if (k.startsWith('arrow') || ['w', 'a', 's', 'd'].includes(k)) {
      e.preventDefault();
      kbCursor.visible = true;
      const step = e.shiftKey ? 42 : 20;
      if (k === 'arrowleft' || k === 'a') kbCursor.x -= step;
      if (k === 'arrowright' || k === 'd') kbCursor.x += step;
      if (k === 'arrowup' || k === 'w') kbCursor.y -= step;
      if (k === 'arrowdown' || k === 's') kbCursor.y += step;
      if (kbCursor.x < 0 && kbCursor.panel === 1) { kbCursor.panel = 0; kbCursor.x += PANEL_W; }
      if (kbCursor.x > PANEL_W && kbCursor.panel === 0) { kbCursor.panel = 1; kbCursor.x -= PANEL_W; }
      kbCursor.x = clamp(kbCursor.x, 0, PANEL_W);
      kbCursor.y = clamp(kbCursor.y, 0, PANEL_H);
      const o = kbCursor.panel === 0 ? { x: PANEL_LX, y: PANEL_Y } : { x: PANEL_RX, y: PANEL_Y };
      updatePointer(o.x + kbCursor.x, o.y + kbCursor.y);
    } else if (k === 'enter' || k === ' ') {
      e.preventDefault();
      kbCursor.visible = true;
      tryClick(kbCursor.panel, kbCursor.x, kbCursor.y);
    }
  } else if (g.screen === 'paused') {
    if (k === 'p' || k === 'escape' || k === 'enter') g.screen = 'play';
    else if (k === 'r') startRun(g.sceneIndex, g.mode, g.mode === 'endless');
    else if (k === 'q') g.screen = 'map';
  } else if (g.screen === 'clear') {
    if (k === 'enter') handleButton('next');
    else if (k === 'r') startRun(g.sceneIndex, g.mode, false);
    else if (k === 'q') g.screen = 'map';
  } else if (g.screen === 'fail') {
    if (k === 'enter' || k === 'r') startRun(g.sceneIndex, g.mode, g.mode === 'endless');
    else if (k === 'q') g.screen = 'map';
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'shift' || k === 'm') g.lensHeld = false;
});

// ---------- screenshot staging (?shot=1..4) ----------
// Deterministic staged states for the entry screenshots: real renders of
// the real game, posed mid-action. Shot 1 is the cover.
function stageShot(n) {
  frozen = true;
  now = 12.34; // a photogenic instant: aurora mid-wave, steam mid-puff
  if (n === 2) {
    g.progress = {
      unlocked: 7,
      stars: [3, 3, 2, 3, 2, 1, 0],
      best: [3120, 2680, 2940, 2410, 2870, 1980, 0],
      oneBreath: [true, false, true, false, false, false, false],
      dailyDone: { [g.dailyCode]: 2210 },
      endlessBest: 8450,
    };
    g.oneBreath = false;
    g.screen = 'map';
    return;
  }
  if (n === 1) {
    startRun(0, 'campaign');
    for (const id of ['moon', 'loco-colour', 'sign-text', 'fox-facing']) {
      g.found.add(id);
      fx.popRing(id, now - 2);
    }
    g.combo = 5; g.comboT = 6.5; g.feverT = 7.4; g.fastStreak = 0;
    g.score = 2450; g.timeLeft = 98; g.hintsLeft = 2;
    g.lensOn = true;
    // lens centred on the signal difference, right panel
    updatePointer(PANEL_RX + 325, PANEL_Y + 368);
    fx.floater(PANEL_RX + 392, PANEL_Y + 452, '+1000 FEVER!', GOLD, true);
    fx.floater(W / 2, 196, 'FEVER RUSH! SCORE x2', GOLD, true);
    fx.burst(PANEL_RX + 468, PANEL_Y + 524, [MINT, GOLD, '#ffffff', CORAL], 30, 240);
    fx.burst(PANEL_LX + 468, PANEL_Y + 524, [MINT, GOLD, '#ffffff'], 22, 200);
    fx.update(0.32); // let the burst spread before the shutter
    return;
  }
  if (n === 3) {
    startRun(6, 'campaign');
    for (const id of ['sign-text', 'whale-spout', 'book-spine', 'octo-glasses', 'rug-pattern']) {
      g.found.add(id);
      fx.popRing(id, now - 2);
    }
    g.combo = 3; g.comboT = 5.2; g.score = 1380; g.timeLeft = 121; g.hintsLeft = 2;
    g.hintQuadrant = 1; g.hintAt = now - 0.4;
    fx.floater(PANEL_LX + 332, PANEL_Y + 392, '+300 x3', MINT, false);
    fx.update(0.25);
    return;
  }
  if (n === 4) {
    startRun(0, 'campaign');
    for (const d of g.activeDiffs) { g.found.add(d.id); fx.popRing(d.id, now - 2); }
    g.score = 2450; g.timeLeft = 108; g.wrong = 0; g.hintsUsed = 0;
    g.roundFindPts = 2450; g.roundFeverBonus = 600;
    clearScene();
    g.clearAt = now - 2.4; // stars fully popped
    return;
  }
}
try {
  const q = new URLSearchParams(location.search);
  const shot = Number(q.get('shot') || 0);
  if (shot >= 1 && shot <= 4) stageShot(shot);
} catch { /* no query */ }

// Small debug/testing hook (also handy for curious players in the console).
window.__prismreef = {
  state: () => ({
    screen: g.screen, mode: g.mode, scene: g.scene.id,
    found: g.found.size, total: g.activeDiffs.length,
    score: g.score, combo: g.combo, feverT: g.feverT,
    timeLeft: Math.round(g.timeLeft), hintsLeft: g.hintsLeft, wrong: g.wrong,
  }),
  start: (i) => startRun(i, 'campaign'),
  clickDiff: (i) => {
    const d = g.activeDiffs[i];
    if (d) tryClick(0, d.x, d.y);
  },
  clickAt: (panel, x, y) => tryClick(panel, x, y),
  hint: () => useHint(),
  diffs: () => g.activeDiffs.map((d) => ({ id: d.id, x: d.x, y: d.y, found: g.found.has(d.id) })),
};

canvas.focus();
requestAnimationFrame(frame);
