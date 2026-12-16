// HUD, postcard map, and overlay screens. Buttons are data: layoutButtons()
// returns the same rectangles the painter draws and main.js hit-tests, so
// what you see is exactly what you can click. Keyboard shortcuts mirror
// every button.

import { W, H, HUD_H, PANEL_W, PANEL_H, FONT, FONT_DISPLAY, INK, PAPER, GOLD, CORAL, MINT, clamp } from './config.js';
import { SCENES } from './scenes.js';
import { paintScene } from './paint.js';
import { fmtTime } from './state.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, px, colour, align = 'center', display = false, weight = 'bold') {
  ctx.font = `${weight} ${px}px ${display ? FONT_DISPLAY : FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}
function outlinedText(ctx, str, x, y, px, fill, align = 'center') {
  ctx.font = `${px}px ${FONT_DISPLAY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, px / 7);
  ctx.strokeStyle = 'rgba(18,8,38,0.92)';
  ctx.lineJoin = 'round';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}
export function drawBackdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1d0b45');
  g.addColorStop(0.55, '#2a115e');
  g.addColorStop(1, '#12082e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // prism confetti dots, slow drift
  const cols = ['#ff5d73', '#ffc93c', '#2ee6a8', '#4cc9f0', '#b388ff'];
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const x = ((i * 197.3) % W) + Math.sin(t * 0.4 + i * 1.9) * 10;
    const y = ((i * 113.7) % H) + Math.cos(t * 0.33 + i) * 8;
    ctx.globalAlpha = 0.16 + 0.2 * Math.abs(Math.sin(t + i * 2.2));
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.arc(x, y, 2.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function layoutButtons(g) {
  const b = [];
  if (g.screen === 'map') {
    SCENES.forEach((s, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cw = 288;
      const ch = 236;
      const x = 44 + col * (cw + 16) + (row === 1 ? (cw + 16) / 2 : 0);
      const y = 168 + row * (ch + 18);
      b.push({ id: 'scene:' + i, x, y, w: cw, h: ch, sceneIndex: i });
    });
    b.push({ id: 'endless', x: 44, y: 648, w: 300, h: 52 });
    b.push({ id: 'daily', x: 364, y: 648, w: 340, h: 52 });
    b.push({ id: 'onebreath', x: 724, y: 648, w: 300, h: 52 });
    b.push({ id: 'mute', x: 1044, y: 648, w: 192, h: 52 });
  } else if (g.screen === 'play' || g.screen === 'paused') {
    b.push({ id: 'hint', x: 876, y: 14, w: 118, h: 64 });
    b.push({ id: 'lens', x: 1004, y: 14, w: 118, h: 64 });
    b.push({ id: 'pause', x: 1132, y: 14, w: 58, h: 64 });
    b.push({ id: 'map', x: 1200, y: 14, w: 58, h: 64 });
    if (g.screen === 'paused') {
      b.push({ id: 'resume', x: W / 2 - 150, y: 392, w: 300, h: 58 });
      b.push({ id: 'restart', x: W / 2 - 150, y: 462, w: 300, h: 58 });
      b.push({ id: 'quit', x: W / 2 - 150, y: 532, w: 300, h: 58 });
    }
  } else if (g.screen === 'clear') {
    b.push({ id: 'next', x: W / 2 - 330, y: 560, w: 300, h: 60 });
    b.push({ id: 'replay', x: W / 2 - 10, y: 560, w: 160, h: 60 });
    b.push({ id: 'quit', x: W / 2 + 170, y: 560, w: 160, h: 60 });
  } else if (g.screen === 'fail') {
    b.push({ id: 'restart', x: W / 2 - 320, y: 520, w: 300, h: 60 });
    b.push({ id: 'quit', x: W / 2 + 20, y: 520, w: 300, h: 60 });
  }
  return b;
}

function drawButton(ctx, btn, label, opts = {}) {
  const { fill = '#3b1d7a', ink = PAPER, sub = null, active = false, disabled = false, px = 24 } = opts;
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  rr(ctx, btn.x, btn.y + 4, btn.w, btn.h, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 16);
  const g = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  g.addColorStop(0, fill);
  g.addColorStop(1, shade(fill, -28));
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = active ? 4.5 : 3;
  ctx.strokeStyle = active ? GOLD : 'rgba(255,246,227,0.55)';
  ctx.stroke();
  text(ctx, label, btn.x + btn.w / 2, btn.y + btn.h / 2 - (sub ? 11 : 0), px, ink, 'center', true);
  if (sub) text(ctx, sub, btn.x + btn.w / 2, btn.y + btn.h / 2 + 17, 15, 'rgba(255,246,227,0.85)');
  ctx.restore();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
function star(ctx, x, y, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.48;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? GOLD : 'rgba(255,246,227,0.22)';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = filled ? '#a86e00' : 'rgba(255,246,227,0.4)';
  ctx.stroke();
}

// ---------- map / title screen ----------
export function drawMap(ctx, g, t) {
  outlinedText(ctx, 'PRISMREEF POSTCARDS', W / 2, 58, 54, GOLD);
  text(ctx, 'Seven painted postcards. Each twin is lying about a handful of details — ring every lie before the clock runs out.',
    W / 2, 104, 19, 'rgba(255,246,227,0.92)');
  text(ctx, 'Chain 3 fast finds to ignite FEVER RUSH (double score)  •  click either panel  •  hold Shift for the twin magnifier',
    W / 2, 132, 17, MINT);
  const buttons = layoutButtons(g);
  for (const btn of buttons) {
    if (!btn.id.startsWith('scene:')) continue;
    const i = btn.sceneIndex;
    const scene = SCENES[i];
    const locked = i >= g.progress.unlocked;
    ctx.save();
    rr(ctx, btn.x, btn.y + 5, btn.w, btn.h, 18);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 18);
    ctx.fillStyle = '#241047'; ctx.fill();
    ctx.save();
    rr(ctx, btn.x + 8, btn.y + 8, btn.w - 16, 138, 12);
    ctx.clip();
    ctx.translate(btn.x + 8, btn.y + 8);
    ctx.scale((btn.w - 16) / PANEL_W, 138 / PANEL_H);
    paintScene(ctx, scene, 0, t, new Set());
    ctx.restore();
    if (locked) {
      rr(ctx, btn.x + 8, btn.y + 8, btn.w - 16, 138, 12);
      ctx.fillStyle = 'rgba(14,6,36,0.72)'; ctx.fill();
      text(ctx, '🔒', btn.x + btn.w / 2, btn.y + 66, 40, PAPER);
      text(ctx, 'Clear the previous postcard', btn.x + btn.w / 2, btn.y + 106, 16, 'rgba(255,246,227,0.85)');
    }
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = locked ? 'rgba(255,246,227,0.25)' : scene.accent;
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 18); ctx.stroke();
    text(ctx, `${i + 1}. ${scene.name}`, btn.x + 16, btn.y + 168, 21, PAPER, 'left', true);
    text(ctx, `${scene.diffs.length} differences • ${fmtTime(scene.timeSec)}`, btn.x + 16, btn.y + 196, 16, 'rgba(255,246,227,0.8)', 'left');
    for (let s = 0; s < 3; s++) star(ctx, btn.x + btn.w - 84 + s * 30, btn.y + 196, 12, s < g.progress.stars[i]);
    if (g.progress.best[i] > 0)
      text(ctx, `best ${g.progress.best[i].toLocaleString()}`, btn.x + 16, btn.y + 220, 14.5, GOLD, 'left');
    if (g.progress.oneBreath[i]) {
      rr(ctx, btn.x + btn.w - 118, btn.y + 208, 104, 22, 11);
      ctx.fillStyle = CORAL; ctx.fill();
      text(ctx, 'ONE BREATH ✓', btn.x + btn.w - 66, btn.y + 220, 12.5, '#fff', 'center', true);
    }
    ctx.restore();
  }
  for (const btn of buttons) {
    if (btn.id === 'endless')
      drawButton(ctx, btn, 'ENDLESS SHUFFLE', { fill: '#0e7a5f', sub: g.progress.endlessBest ? `best run ${g.progress.endlessBest.toLocaleString()}` : 'seeded rounds, rising pace', px: 21 });
    if (btn.id === 'daily') {
      const done = g.progress.dailyDone[g.dailyCode];
      drawButton(ctx, btn, `DAILY POSTCARD ${g.dailyCode}`, {
        fill: '#7b2d8b', px: 20,
        sub: done ? `stamped today • ${done.toLocaleString()} pts` : 'same hunt for everyone today',
      });
    }
    if (btn.id === 'onebreath')
      drawButton(ctx, btn, g.oneBreath ? 'ONE BREATH: ON' : 'ONE BREATH: OFF', {
        fill: g.oneBreath ? '#c9184a' : '#3b1d7a', active: g.oneBreath, px: 20,
        sub: 'sudden death — 1 wrong click ends it',
      });
    if (btn.id === 'mute')
      drawButton(ctx, btn, g.muted ? 'SOUND OFF' : 'SOUND ON', { fill: '#3b1d7a', px: 20, sub: 'press N' });
  }
}

// ---------- in-game HUD ----------
export function drawHud(ctx, g, t) {
  const fever = g.feverT > 0;
  // band
  const band = ctx.createLinearGradient(0, 0, W, 0);
  if (fever) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 10);
    band.addColorStop(0, '#8f1d4e');
    band.addColorStop(0.5, pulse > 0.5 ? '#c9184a' : '#a4133c');
    band.addColorStop(1, '#8f1d4e');
  } else {
    band.addColorStop(0, '#241047');
    band.addColorStop(0.5, '#33196b');
    band.addColorStop(1, '#241047');
  }
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = fever ? GOLD : 'rgba(255,201,60,0.75)';
  ctx.fillRect(0, HUD_H - 4, W, 4);

  // scene name + mode badges
  text(ctx, g.scene.name.toUpperCase(), 26, 26, 21, PAPER, 'left', true);
  let badge = g.mode === 'endless' ? `ENDLESS • ROUND ${g.endlessRound}` :
    g.mode === 'daily' ? `DAILY ${g.dailyCode}` : `POSTCARD ${g.sceneIndex + 1} / ${SCENES.length}`;
  if (g.oneBreath) badge += ' • ONE BREATH';
  text(ctx, badge, 26, 54, 15, g.oneBreath ? CORAL : 'rgba(255,246,227,0.8)', 'left', true);
  // found counter — the biggest thing on the band
  const foundStr = `FOUND ${g.found.size}/${g.activeDiffs.length}`;
  const leftStr = `${g.activeDiffs.length - g.found.size} LEFT`;
  outlinedText(ctx, foundStr, 246, 34, 36, MINT, 'left');
  outlinedText(ctx, `• ${leftStr}`, 246 + ctx.measureText(foundStr).width + 14, 34, 36, GOLD, 'left');
  // progress pips
  for (let i = 0; i < g.activeDiffs.length; i++) {
    const x = 254 + i * 25;
    ctx.beginPath(); ctx.arc(x, 70, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = i < g.found.size ? MINT : 'rgba(255,246,227,0.25)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(18,8,38,0.7)'; ctx.stroke();
  }
  // timer + score block
  const urgent = g.timeLeft <= 30;
  const timeStr = fmtTime(g.timeLeft);
  outlinedText(ctx, timeStr, 678, 30, 38, urgent ? '#ff3355' : PAPER);
  const frac = clamp(g.timeLeft / g.timeTotal, 0, 1);
  rr(ctx, 616, 56, 124, 14, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  if (frac > 0) {
    rr(ctx, 618, 58, 120 * frac, 10, 5);
    const tg = ctx.createLinearGradient(616, 0, 740, 0);
    tg.addColorStop(0, urgent ? '#ff3355' : MINT);
    tg.addColorStop(1, urgent ? '#ff8c42' : GOLD);
    ctx.fillStyle = tg; ctx.fill();
  }
  text(ctx, `SCORE ${g.score.toLocaleString()}`, 866, 28, 23, GOLD, 'right', true);
  // combo / fever pill
  if (fever) {
    rr(ctx, 750, 50, 116, 28, 14);
    ctx.fillStyle = GOLD; ctx.fill();
    text(ctx, `FEVER x2 ${g.feverT.toFixed(0)}s`, 808, 65, 15.5, '#7a1e00', 'center', true);
  } else if (g.combo > 1) {
    rr(ctx, 750, 50, 116, 28, 14);
    ctx.fillStyle = 'rgba(255,93,115,0.92)'; ctx.fill();
    text(ctx, `COMBO x${g.combo}`, 808, 65, 17, '#fff', 'center', true);
    rr(ctx, 756, 80, 104 * clamp(g.comboT / 8, 0, 1), 4, 2);
    ctx.fillStyle = '#ffd6dd'; ctx.fill();
  } else if (g.fastStreak > 0) {
    text(ctx, `fast streak ${'●'.repeat(g.fastStreak)}${'○'.repeat(Math.max(0, 3 - g.fastStreak))}`, 808, 64, 15, '#ffb3c1', 'center', true);
  }
  // buttons
  for (const btn of layoutButtons(g)) {
    if (btn.id === 'hint') {
      const cd = g.hintCd > 0;
      drawButton(ctx, btn, `HINT ×${g.hintsLeft}`, {
        fill: '#0e7a5f', px: 20, disabled: g.hintsLeft <= 0 || cd,
        sub: cd ? `wait ${Math.ceil(g.hintCd)}s` : 'press H',
      });
    }
    if (btn.id === 'lens')
      drawButton(ctx, btn, 'LENS 2×', { fill: '#155e8a', px: 20, active: g.lensOn, sub: 'hold Shift' });
    if (btn.id === 'pause') drawButton(ctx, btn, '❚❚', { fill: '#3b1d7a', px: 22 });
    if (btn.id === 'map') drawButton(ctx, btn, '✕', { fill: '#3b1d7a', px: 24 });
  }
}

// ---------- overlays ----------
function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(10,4,28,0.72)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - w / 2;
  const y = H / 2 - h / 2;
  rr(ctx, x, y + 6, w, h, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#33196b');
  g.addColorStop(1, '#1d0b45');
  rr(ctx, x, y, w, h, 26);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.stroke();
  return { x, y, w, h };
}

export function drawPaused(ctx, g) {
  const p = overlayPanel(ctx, 520, 470);
  outlinedText(ctx, 'PAUSED', W / 2, p.y + 72, 52, GOLD);
  text(ctx, `${g.scene.name} — ${g.activeDiffs.length - g.found.size} differences still hiding`, W / 2, p.y + 122, 19, PAPER);
  text(ctx, 'H hint • Shift magnifier • R restart • N mute', W / 2, p.y + 152, 16, 'rgba(255,246,227,0.75)');
  for (const btn of layoutButtons(g)) {
    if (btn.id === 'resume') drawButton(ctx, btn, 'RESUME', { fill: '#0e7a5f' });
    if (btn.id === 'restart') drawButton(ctx, btn, 'RESTART', { fill: '#7b2d8b' });
    if (btn.id === 'quit') drawButton(ctx, btn, 'POSTCARD MAP', { fill: '#3b1d7a' });
  }
}

export function drawClear(ctx, g, t) {
  const p = overlayPanel(ctx, 760, 560);
  const title = g.mode === 'endless' ? `ROUND ${g.endlessRound} CLEAR!` :
    g.oneBreath ? 'ONE BREATH CLEAR!' : 'POSTCARD CLEAR!';
  outlinedText(ctx, title, W / 2, p.y + 64, 50, MINT);
  text(ctx, g.scene.name, W / 2, p.y + 108, 22, PAPER, 'center', true);
  // stars pop in
  for (let s = 0; s < 3; s++) {
    const born = g.clearAt + 0.25 + s * 0.3;
    const age = t - born;
    const scale = age < 0 ? 0 : age < 0.3 ? 0.4 + (age / 0.3) * 0.85 : 1.25 - Math.min(0.25, (age - 0.3) * 0.8);
    if (scale > 0) star(ctx, W / 2 - 84 + s * 84, p.y + 172, 40 * scale, s < g.earnedStars);
  }
  const rows = [
    ['Differences found', `${g.found.size} × ${g.breakdown.findPts}`],
    ['Time bonus', `+${g.breakdown.timeBonus.toLocaleString()}`],
    ['Accuracy bonus', g.wrong === 0 ? `+${g.breakdown.accuracyBonus.toLocaleString()} (flawless!)` : `+${g.breakdown.accuracyBonus.toLocaleString()} (${g.wrong} wrong)`],
    ['Fever Rush bonus', `+${g.breakdown.feverBonus.toLocaleString()}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = p.y + 236 + i * 40;
    text(ctx, label, p.x + 90, y, 21, 'rgba(255,246,227,0.88)', 'left');
    text(ctx, value, p.x + p.w - 90, y, 21, PAPER, 'right', true);
  });
  line(ctx, p.x + 80, p.y + 404, p.x + p.w - 80, p.y + 404, 'rgba(255,201,60,0.6)', 3);
  outlinedText(ctx, `TOTAL ${g.score.toLocaleString()}`, W / 2, p.y + 440, 40, GOLD);
  if (g.newBest) text(ctx, '★ NEW BEST ★', W / 2, p.y + 472, 17, CORAL, 'center', true);
  for (const btn of layoutButtons(g)) {
    if (btn.id === 'next')
      drawButton(ctx, btn, g.mode === 'endless' ? 'NEXT ROUND →' : g.sceneIndex + 1 < SCENES.length ? 'NEXT POSTCARD →' : 'BACK TO MAP', { fill: '#0e7a5f', px: 23 });
    if (btn.id === 'replay') drawButton(ctx, btn, 'REPLAY', { fill: '#7b2d8b', px: 21 });
    if (btn.id === 'quit') drawButton(ctx, btn, 'MAP', { fill: '#3b1d7a', px: 21 });
  }
}
function line(ctx, x1, y1, x2, y2, colour, width) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
}

export function drawFail(ctx, g) {
  const p = overlayPanel(ctx, 700, 500);
  const title = g.failReason === 'onebreath' ? 'ONE BREATH… GONE' : "TIME'S UP!";
  outlinedText(ctx, title, W / 2, p.y + 76, 50, CORAL);
  text(ctx, g.failReason === 'onebreath'
    ? 'One wrong click is all it takes. The postcard keeps its secrets.'
    : 'The postcard keeps its secrets — this time.', W / 2, p.y + 128, 20, PAPER);
  text(ctx, `You found ${g.found.size} of ${g.activeDiffs.length} differences in ${g.scene.name}.`,
    W / 2, p.y + 176, 21, MINT, 'center', true);
  text(ctx, `Score ${g.score.toLocaleString()} • ${g.wrong} wrong clicks • ${g.hintsUsed} hints used`,
    W / 2, p.y + 216, 18, 'rgba(255,246,227,0.85)');
  // reveal the ones that got away
  const missed = g.activeDiffs.filter((d) => !g.found.has(d.id));
  text(ctx, 'Still hiding:', W / 2, p.y + 262, 17, GOLD, 'center', true);
  missed.slice(0, 4).forEach((d, i) => {
    text(ctx, `• ${d.label}`, W / 2, p.y + 292 + i * 28, 17, 'rgba(255,246,227,0.9)');
  });
  if (missed.length > 4)
    text(ctx, `…and ${missed.length - 4} more`, W / 2, p.y + 292 + 4 * 28, 16, 'rgba(255,246,227,0.7)');
  for (const btn of layoutButtons(g)) {
    if (btn.id === 'restart') drawButton(ctx, btn, 'TRY AGAIN', { fill: '#0e7a5f' });
    if (btn.id === 'quit') drawButton(ctx, btn, 'POSTCARD MAP', { fill: '#3b1d7a' });
  }
}
