// The seven postcard painters. Each scene is drawn twice from the SAME code:
// variant 0 is the honest postcard, variant 1 is the lying twin, and the
// only branches are alt('<diff-id>') checks naming the difference data in
// scenes.js. Ambient motion (snow, bubbles, steam, sway) is a pure function
// of the shared clock t, identical on both panels, so animation can never
// fake a difference. Everything is canvas paths — zero image files.

import { PANEL_W, PANEL_H } from './config.js';
import { mulberry32, hashString } from './random.js';

const PW = PANEL_W;
const PH = PANEL_H;

// ---------- small drawing helpers ----------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function ell(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function line(ctx, x1, y1, x2, y2, colour, width) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
}
function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, c] of stops) g.addColorStop(at, c);
  return g;
}
function glow(ctx, x, y, r, colour, alpha = 0.55) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
function star4(ctx, x, y, r, fill) {
  poly(ctx, [[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28],
    [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], fill);
}
function heart(ctx, x, y, s, fill) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.2, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  ctx.fillStyle = fill; ctx.fill();
}
function signBoard(ctx, x, y, w, h, text, board = '#5b3a1e', ink = '#ffe9b8', fontPx = 21) {
  ctx.fillStyle = '#3d2712';
  ctx.fillRect(x - 4, y + h - 4, 8, 34);
  ctx.fillRect(x + w - 4, y + h - 4, 8, 34);
  rr(ctx, x - w / 2, y - h / 2, w, h, 9);
  ctx.fillStyle = board; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,233,184,0.65)'; ctx.stroke();
  ctx.fillStyle = ink;
  ctx.font = `bold ${fontPx}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}
function pine(ctx, x, y, s, colour = '#14532d', snow = true) {
  ctx.fillStyle = '#4a2f18';
  ctx.fillRect(x - 4 * s, y - 14 * s, 8 * s, 16 * s);
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 11) * s;
    const ty = y - 12 * s - i * 30 * s;
    poly(ctx, [[x - w / 2, ty], [x + w / 2, ty], [x, ty - 42 * s]], colour);
    if (snow) poly(ctx, [[x - w * 0.22, ty - 30 * s], [x + w * 0.22, ty - 30 * s], [x, ty - 42 * s]], 'rgba(255,255,255,0.85)');
  }
}
function cloud(ctx, x, y, s, fill) {
  ell(ctx, x, y, 46 * s, 20 * s, fill);
  ell(ctx, x - 30 * s, y + 6 * s, 30 * s, 15 * s, fill);
  ell(ctx, x + 32 * s, y + 6 * s, 32 * s, 16 * s, fill);
  ell(ctx, x + 2 * s, y - 13 * s, 30 * s, 18 * s, fill);
}
function lantern(ctx, x, y, lit, s = 1, colour = '#ff7847') {
  if (lit) glow(ctx, x, y, 52 * s, 'rgba(255,170,60,0.8)', 0.6);
  line(ctx, x, y - 30 * s, x, y - 16 * s, '#2b1a10', 3 * s);
  rr(ctx, x - 13 * s, y - 17 * s, 26 * s, 34 * s, 11 * s);
  ctx.fillStyle = lit ? colour : '#5a5566'; ctx.fill();
  ctx.lineWidth = 2.5 * s; ctx.strokeStyle = 'rgba(27,16,53,0.55)'; ctx.stroke();
  line(ctx, x - 13 * s, y - 6 * s, x + 13 * s, y - 6 * s, 'rgba(27,16,53,0.35)', 2 * s);
  line(ctx, x - 13 * s, y + 6 * s, x + 13 * s, y + 6 * s, 'rgba(27,16,53,0.35)', 2 * s);
  if (lit) ell(ctx, x, y, 6 * s, 10 * s, '#ffe9a8');
}
function stars(ctx, seedKey, n, yMax, alpha = 0.9) {
  const rng = mulberry32(hashString(seedKey));
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x = rng() * PW;
    const y = rng() * yMax;
    const r = 1 + rng() * 2.2;
    ctx.globalAlpha = alpha * (0.4 + rng() * 0.6);
    circ(ctx, x, y, r, '#ffffff');
  }
  ctx.restore();
}
function snowfall(ctx, t, n = 70) {
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < n; i++) {
    const seed = i * 137.5;
    const x = ((seed * 7.3) % PW) + Math.sin(t * 0.9 + i) * 14;
    const y = ((seed + t * (26 + (i % 5) * 7)) % (PH + 20)) - 10;
    circ(ctx, x, y, 1.6 + (i % 3), null);
    ctx.fill();
  }
  ctx.restore();
}
function bubbles(ctx, t, n = 46) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const seed = i * 91.7;
    const x = ((seed * 5.1) % PW) + Math.sin(t * 1.4 + i * 2.1) * 9;
    const y = PH - ((seed + t * (30 + (i % 4) * 11)) % (PH + 30));
    const r = 2.5 + (i % 4) * 1.7;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(200,245,255,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
    circ(ctx, x - r * 0.35, y - r * 0.35, r * 0.28, 'rgba(255,255,255,0.8)');
  }
  ctx.restore();
}
function steamPuffs(ctx, x, y, t, n = 5, colour = 'rgba(255,255,255,0.85)') {
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.55 + i / n) % 1;
    const px = x + ph * 64 + Math.sin(ph * 9 + i) * 7;
    const py = y - ph * 66;
    const r = 9 + ph * 21;
    ctx.save(); ctx.globalAlpha = 0.85 * (1 - ph * 0.75);
    circ(ctx, px, py, r, colour);
    circ(ctx, px + r * 0.55, py + r * 0.25, r * 0.66, colour);
    ctx.restore();
  }
}

// ---------- 1. Aurora Express ----------
function paintAurora(ctx, alt, t) {
  ctx.fillStyle = vgrad(ctx, 0, PH, [[0, '#070233'], [0.45, '#123a6e'], [0.75, '#1d6f77'], [1, '#d9f2ff']]);
  ctx.fillRect(0, 0, PW, PH);
  stars(ctx, 'aurora-stars', 130, 330);
  // aurora ribbons
  const ribbon = (baseY, colour, amp, phase, width) => {
    ctx.beginPath();
    for (let x = -20; x <= PW + 20; x += 16) {
      const y = baseY + Math.sin(x * 0.011 + phase + t * 0.35) * amp + Math.sin(x * 0.004 - t * 0.2) * amp * 0.7;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = PW + 20; x >= -20; x -= 16) {
      const y = baseY + width + Math.sin(x * 0.011 + phase + t * 0.35) * amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = colour; ctx.fill();
  };
  ribbon(96, 'rgba(46,230,168,0.34)', 26, 0, 74);
  ribbon(120, 'rgba(76,201,240,0.26)', 22, 2.1, 58);
  if (!alt('pink-aurora')) ribbon(52, 'rgba(255,93,180,0.38)', 20, 4.2, 46);
  // moon
  const moonColour = alt('moon') ? '#ff8c42' : '#fff3c4';
  glow(ctx, 522, 80, 92, alt('moon') ? 'rgba(255,140,66,0.85)' : 'rgba(255,243,196,0.8)', 0.55);
  circ(ctx, 522, 80, 38, moonColour);
  circ(ctx, 508, 68, 8, 'rgba(0,0,0,0.08)');
  circ(ctx, 536, 94, 6, 'rgba(0,0,0,0.08)');
  circ(ctx, 528, 62, 5, 'rgba(0,0,0,0.07)');
  // mountains
  poly(ctx, [[-10, 440], [90, 262], [190, 440]], '#2e5a8a');
  poly(ctx, [[120, 440], [268, 228], [420, 440]], '#24466e');
  poly(ctx, [[330, 440], [478, 252], [614, 440]], '#2e5a8a');
  poly(ctx, [[268, 228], [232, 282], [252, 276], [268, 292], [286, 274], [306, 284]], '#eaf7ff');
  poly(ctx, [[90, 262], [64, 300], [90, 292], [112, 304]], '#eaf7ff');
  poly(ctx, [[478, 252], [448, 294], [478, 286], [504, 298]], '#eaf7ff');
  // distant pines
  for (let i = 0; i < 9; i++) pine(ctx, 26 + i * 70 + (i % 3) * 9, 452, 0.62, '#123c3a', true);
  // snow ground
  ctx.fillStyle = vgrad(ctx, 438, PH, [[0, '#eaf7ff'], [1, '#b9dcf5']]);
  ctx.fillRect(0, 438, PW, PH - 438);
  ell(ctx, 120, 470, 190, 26, 'rgba(255,255,255,0.75)');
  ell(ctx, 500, 486, 200, 30, 'rgba(255,255,255,0.6)');
  // track
  ctx.fillStyle = '#5b4632'; ctx.fillRect(0, 452, PW, 10);
  for (let x = 8; x < PW; x += 34) { ctx.fillStyle = '#3d2c1c'; ctx.fillRect(x, 448, 18, 18); }
  line(ctx, 0, 450, PW, 450, '#9fb6c9', 4);
  line(ctx, 0, 462, PW, 462, '#9fb6c9', 4);
  // train: locomotive + two carriages
  const loco = alt('loco-colour') ? '#d6339e' : '#0e9594';
  const wheel = (x, y, r) => {
    circ(ctx, x, y, r, '#232946');
    circ(ctx, x, y, r * 0.55, '#8d99ae');
    circ(ctx, x, y, r * 0.22, '#232946');
    for (let i = 0; i < 4; i++) {
      const a = t * 2.2 + (i * Math.PI) / 2;
      line(ctx, x, y, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, '#5b6b82', 3.5);
    }
  };
  // carriage 2 (right)
  rr(ctx, 392, 322, 150, 104, 12); ctx.fillStyle = '#7b2ff7'; ctx.fill();
  rr(ctx, 392, 322, 150, 26, 12); ctx.fillStyle = '#5a1fb8'; ctx.fill();
  if (!alt('carriage-stripes')) {
    ctx.save(); rr(ctx, 392, 380, 150, 46, 10); ctx.clip();
    for (let x = 396; x < 545; x += 22) { ctx.fillStyle = '#ffc93c'; ctx.fillRect(x, 380, 11, 46); }
    ctx.restore();
  }
  for (const wx of [414, 456, 498]) {
    rr(ctx, wx, 356, 30, 34, 6); ctx.fillStyle = '#ffe9a8'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#3d1a78'; ctx.stroke();
  }
  // carriage 1 (middle)
  rr(ctx, 252, 322, 132, 104, 12); ctx.fillStyle = '#f15bb5'; ctx.fill();
  rr(ctx, 252, 322, 132, 26, 12); ctx.fillStyle = '#c73e8f'; ctx.fill();
  for (const wx of [270, 310, 348]) {
    const dark = alt('window-lit') && wx === 310;
    rr(ctx, wx, 356, 30, 34, 6); ctx.fillStyle = dark ? '#2b2d4a' : '#ffe9a8'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#7a1e57'; ctx.stroke();
    if (!dark) circ(ctx, wx + 15, 380, 7, 'rgba(90,40,20,0.55)');
  }
  // locomotive
  rr(ctx, 62, 336, 182, 90, 14); ctx.fillStyle = loco; ctx.fill();
  rr(ctx, 62, 336, 182, 24, 12); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fill();
  rr(ctx, 168, 288, 72, 58, 10); ctx.fillStyle = loco; ctx.fill(); // cab
  rr(ctx, 180, 298, 48, 38, 7); ctx.fillStyle = '#ffe9a8'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(27,16,53,0.6)'; ctx.stroke();
  circ(ctx, 204, 326, 10, '#5a3418'); // driver head
  poly(ctx, [[188, 312], [220, 312], [214, 300], [194, 300]], '#232946'); // cap
  ctx.fillStyle = '#232946'; ctx.fillRect(96, 292, 26, 52); // chimney
  rr(ctx, 88, 280, 42, 18, 6); ctx.fillStyle = '#232946'; ctx.fill();
  circ(ctx, 142, 322, 15, '#ffc93c'); // dome
  glow(ctx, 66, 392, 56, 'rgba(255,220,120,0.9)', 0.7);
  circ(ctx, 66, 392, 13, '#fff3c4'); // headlamp
  poly(ctx, [[62, 426], [30, 452], [78, 452]], '#e63946'); // cowcatcher
  ctx.fillStyle = '#ffc93c'; ctx.fillRect(62, 404, 182, 9);
  steamPuffs(ctx, 109, 272, t, 5);
  if (alt('steam-ring')) {
    ctx.beginPath(); ctx.arc(200, 258, 21, 0, Math.PI * 2);
    ctx.lineWidth = 11; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.stroke();
  }
  wheel(104, 440, 21); wheel(168, 440, 25); wheel(222, 444, 16);
  wheel(286, 444, 16); wheel(352, 444, 16);
  wheel(428, 444, 16); wheel(508, 444, 16);
  // signal post
  ctx.fillStyle = '#334155'; ctx.fillRect(552, 368, 8, 92);
  rr(ctx, 538, 372, 36, 56, 9); ctx.fillStyle = '#1e293b'; ctx.fill();
  const sig = alt('signal');
  glow(ctx, 556, sig ? 412 : 388, 34, sig ? 'rgba(46,230,168,0.9)' : 'rgba(255,51,85,0.9)', 0.65);
  circ(ctx, 556, 388, 10, sig ? '#3f4a5a' : '#ff3355');
  circ(ctx, 556, 412, 10, sig ? '#2ee6a8' : '#3f4a5a');
  // station sign + snowman + fox + pines
  signBoard(ctx, 132, 488, 168, 42, alt('sign-text') ? 'AURORA LANE' : 'AURORA LINE', '#134e4a', '#d9fbe8', 22);
  circ(ctx, 84, 548, 30, '#ffffff');
  circ(ctx, 84, 502, 21, '#ffffff');
  circ(ctx, 77, 498, 3, '#1b1035'); circ(ctx, 91, 498, 3, '#1b1035');
  poly(ctx, [[84, 504], [104, 508], [84, 511]], '#ff8c42');
  if (!alt('snowman-scarf')) {
    rr(ctx, 64, 516, 40, 12, 6); ctx.fillStyle = '#e63946'; ctx.fill();
    rr(ctx, 92, 524, 12, 30, 5); ctx.fillStyle = '#e63946'; ctx.fill();
    ctx.fillStyle = '#ffc93c'; ctx.fillRect(92, 544, 12, 5);
  }
  line(ctx, 62, 536, 34, 514, '#6b4423', 5);
  line(ctx, 106, 536, 132, 518, '#6b4423', 5);
  circ(ctx, 84, 540, 4, '#1b1035'); circ(ctx, 84, 556, 4, '#1b1035');
  // fox
  ctx.save();
  ctx.translate(468, 524);
  if (alt('fox-facing')) ctx.scale(-1, 1);
  ell(ctx, 0, 14, 36, 19, '#f4842c');
  ell(ctx, 4, 22, 26, 12, '#fff1e0');
  poly(ctx, [[-32, 6], [-62, -14], [-52, 22], [-30, 24]], '#f4842c'); // tail
  poly(ctx, [[-52, 22], [-62, -14], [-46, 8]], '#fff1e0');
  circ(ctx, 36, -2, 17, '#f4842c');
  poly(ctx, [[24, -14], [28, -32], [38, -16]], '#f4842c');
  poly(ctx, [[40, -16], [50, -32], [52, -12]], '#f4842c');
  poly(ctx, [[48, 2], [66, 8], [48, 13]], '#fff1e0'); // muzzle
  circ(ctx, 64, 8, 3.5, '#1b1035');
  circ(ctx, 42, -4, 3.2, '#1b1035');
  ctx.fillStyle = '#c25e14';
  ctx.fillRect(-22, 26, 9, 20); ctx.fillRect(18, 26, 9, 20);
  ctx.restore();
  pine(ctx, 250, 566, 0.9);
  pine(ctx, 352, 574, 0.7);
  if (alt('pine-extra')) pine(ctx, 574, 566, 0.95);
  else pine(ctx, 574, 574, 0.45, '#1a5c46');
  snowfall(ctx, t, 80);
}

// ---------- 2. Sunken Bell Tower ----------
function paintBellTower(ctx, alt, t) {
  ctx.fillStyle = vgrad(ctx, 0, PH, [[0, '#0a6e8c'], [0.5, '#065a73'], [1, '#03293d']]);
  ctx.fillRect(0, 0, PW, PH);
  // god rays
  ctx.save(); ctx.globalAlpha = 0.13; ctx.fillStyle = '#bff3ff';
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 130 + Math.sin(t * 0.4 + i) * 12;
    poly(ctx, [[x, -10], [x + 44, -10], [x + 130, PH], [x + 30, PH]], '#bff3ff');
  }
  ctx.restore();
  // distant ruins
  ctx.fillStyle = 'rgba(6,50,66,0.8)';
  ctx.fillRect(8, 330, 54, 200); ctx.fillRect(540, 300, 58, 230);
  poly(ctx, [[8, 330], [35, 292], [62, 330]], 'rgba(6,50,66,0.8)');
  // sandy floor
  ctx.fillStyle = vgrad(ctx, 496, PH, [[0, '#d9c08a'], [1, '#a98d5a']]);
  ctx.beginPath(); ctx.moveTo(0, 530);
  ctx.quadraticCurveTo(180, 496, 330, 524);
  ctx.quadraticCurveTo(480, 550, PW, 522);
  ctx.lineTo(PW, PH); ctx.lineTo(0, PH); ctx.closePath(); ctx.fill();
  // tower
  const stone = '#7d8ca3';
  const stoneDark = '#5b6b82';
  poly(ctx, [[238, 540], [252, 210], [352, 210], [366, 540]], stone);
  ctx.save();
  poly(ctx, [[238, 540], [252, 210], [352, 210], [366, 540]], null);
  ctx.clip();
  ctx.fillStyle = stoneDark;
  for (let y = 236; y < 540; y += 34) ctx.fillRect(230, y, 150, 5);
  for (let y = 236, row = 0; y < 540; y += 34, row++) {
    for (let x = 258 + (row % 2) * 26; x < 360; x += 52) ctx.fillRect(x, y, 5, 34);
  }
  ctx.fillStyle = 'rgba(46,160,113,0.35)';
  ell(ctx, 268, 470, 34, 60, 'rgba(46,160,113,0.35)');
  ell(ctx, 344, 380, 26, 74, 'rgba(46,160,113,0.3)');
  ctx.restore();
  // belfry arch + roof
  poly(ctx, [[232, 216], [302, 118], [372, 216]], '#8e3b46');
  poly(ctx, [[252, 196], [302, 132], [352, 196]], '#a34a56');
  rr(ctx, 258, 196, 88, 16, 6); ctx.fillStyle = stoneDark; ctx.fill();
  // arch opening
  ctx.beginPath();
  ctx.moveTo(264, 300); ctx.lineTo(264, 238);
  ctx.quadraticCurveTo(302, 202, 340, 238);
  ctx.lineTo(340, 300); ctx.closePath();
  ctx.fillStyle = '#12303f'; ctx.fill();
  // bell (sways gently, identically on both panels)
  ctx.save();
  ctx.translate(302, 216);
  ctx.rotate(Math.sin(t * 0.9) * 0.07);
  const bell = alt('bell-colour') ? '#cfd8e3' : '#ffc93c';
  const bellDark = alt('bell-colour') ? '#93a5ba' : '#e09f1f';
  line(ctx, 0, 0, 0, 14, '#3d2c1c', 7);
  ctx.beginPath();
  ctx.moveTo(-30, 58);
  ctx.quadraticCurveTo(-30, 18, -12, 12);
  ctx.lineTo(12, 12);
  ctx.quadraticCurveTo(30, 18, 30, 58);
  ctx.closePath(); ctx.fillStyle = bell; ctx.fill();
  ctx.fillStyle = bellDark; ctx.fillRect(-34, 54, 68, 11);
  ell(ctx, -12, 34, 7, 16, 'rgba(255,255,255,0.55)', 0.2);
  circ(ctx, 0, 72, 8, bellDark);
  ctx.restore();
  // tower window
  const winLit = !alt('window-lit');
  if (winLit) glow(ctx, 302, 352, 60, 'rgba(255,201,60,0.85)', 0.55);
  ctx.beginPath();
  ctx.moveTo(282, 378); ctx.lineTo(282, 336);
  ctx.quadraticCurveTo(302, 316, 322, 336);
  ctx.lineTo(322, 378); ctx.closePath();
  ctx.fillStyle = winLit ? '#ffd166' : '#1c2b3a'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = stoneDark; ctx.stroke();
  line(ctx, 302, 326, 302, 378, stoneDark, 4);
  // door
  ctx.beginPath();
  ctx.moveTo(276, 540); ctx.lineTo(276, 472);
  ctx.quadraticCurveTo(302, 446, 328, 472);
  ctx.lineTo(328, 540); ctx.closePath();
  ctx.fillStyle = '#4a2f18'; ctx.fill();
  line(ctx, 302, 456, 302, 540, '#33200f', 4);
  circ(ctx, 316, 502, 5, '#ffc93c');
  // jellyfish
  const jelly = (x, y, s, colour, ph) => {
    const bob = Math.sin(t * 1.1 + ph) * 9;
    ctx.save(); ctx.translate(x, y + bob);
    ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.arc(0, 0, 30 * s, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = colour; ctx.fill();
    ell(ctx, -9 * s, -13 * s, 9 * s, 6 * s, 'rgba(255,255,255,0.65)', -0.4);
    ctx.strokeStyle = colour; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 11 * s, 2 * s);
      ctx.quadraticCurveTo(i * 11 * s + Math.sin(t * 2.4 + ph + i) * 8 * s, 26 * s, i * 10 * s, 48 * s);
      ctx.stroke();
    }
    ctx.restore();
  };
  if (!alt('jellyfish')) jelly(96, 152, 1.05, '#ff8fab', 0);
  jelly(520, 96, 0.7, '#b388ff', 2.2);
  // fish school
  const fish = (x, y, s, colour, flip = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip * s, s);
    ell(ctx, 0, 0, 17, 9, colour);
    poly(ctx, [[-15, 0], [-27, -10], [-27, 10]], colour);
    circ(ctx, 9, -2, 2.6, '#10222e');
    ctx.restore();
  };
  const schoolN = alt('fish-count') ? 7 : 6;
  for (let i = 0; i < schoolN; i++) {
    const fx = 420 + (i % 3) * 52 + Math.sin(t * 1.6 + i * 1.7) * 7;
    const fy = 186 + Math.floor(i / 3) * 46 + Math.cos(t * 1.3 + i) * 5;
    fish(fx, fy, 1, i % 2 ? '#ffb703' : '#ff7847');
  }
  fish(120, 262, 0.9, '#4cc9f0', -1);
  fish(168, 292, 0.75, '#2ee6a8', -1);
  // seahorse
  ctx.save();
  ctx.translate(148, 332 + Math.sin(t * 1.2) * 6);
  if (alt('seahorse-facing')) ctx.scale(-1, 1);
  ctx.strokeStyle = '#ffb703'; ctx.lineCap = 'round';
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(20, 4, 2, 30);
  ctx.quadraticCurveTo(-16, 52, 8, 58);
  ctx.stroke();
  circ(ctx, 4, -34, 13, '#ffb703');
  poly(ctx, [[12, -38], [34, -32], [12, -26]], '#ffb703'); // snout
  poly(ctx, [[-6, -46], [2, -62], [8, -44]], '#ff8c42'); // coronet
  circ(ctx, 8, -37, 3, '#10222e');
  ell(ctx, -14, -8, 12, 6, 'rgba(255,140,66,0.85)', -0.7); // fin
  ell(ctx, 6, 16, 13, 17, '#ffd166');
  ctx.restore();
  // kelp
  const kelp = (x, h, colour, ph) => {
    ctx.strokeStyle = colour; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, PH - 26);
    ctx.quadraticCurveTo(x + Math.sin(t * 0.9 + ph) * 20, PH - 26 - h * 0.55,
      x + Math.sin(t * 0.9 + ph + 1) * 26, PH - 26 - h);
    ctx.stroke();
    for (let i = 1; i <= 4; i++) {
      const ly = PH - 26 - (h * i) / 5;
      ell(ctx, x + Math.sin(t * 0.9 + ph + i * 0.4) * 14 + (i % 2 ? 13 : -13), ly, 15, 7, colour, i % 2 ? 0.6 : -0.6);
    }
  };
  kelp(52, 190, '#1f9d74', 0);
  kelp(542, 210, alt('kelp-colour') ? '#9b5de5' : '#1f9d74', 2.4);
  kelp(578, 150, '#27b98a', 4.1);
  // anchor
  ctx.save();
  ctx.translate(452, 514);
  ctx.rotate(alt('anchor-angle') ? 0.62 : 0.08);
  ctx.strokeStyle = '#46586e'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -40, 11, 0, Math.PI * 2); ctx.stroke();
  line(ctx, 0, -30, 0, 34, '#46586e', 10);
  line(ctx, -26, -16, 26, -16, '#46586e', 8);
  ctx.beginPath(); ctx.arc(0, 6, 34, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
  poly(ctx, [[-38, 16], [-22, 8], [-26, 28]], '#46586e');
  poly(ctx, [[38, 16], [22, 8], [26, 28]], '#46586e');
  ctx.restore();
  // crab
  ctx.save(); ctx.translate(118, 522);
  ell(ctx, 0, 8, 34, 21, '#ef476f');
  ell(ctx, 0, 2, 26, 15, '#ff7096');
  line(ctx, -10, -8, -14, -24, '#c9184a', 5);
  line(ctx, 10, -8, 14, -24, '#c9184a', 5);
  circ(ctx, -15, -27, 7, '#ffffff'); circ(ctx, 15, -27, 7, '#ffffff');
  circ(ctx, -15, -27, 3.2, '#10222e'); circ(ctx, 15, -27, 3.2, '#10222e');
  const clawR = alt('crab-claw') ? 30 : 17;
  circ(ctx, -44, -12, clawR, '#ef476f');
  poly(ctx, [[-44, -12], [-44 - clawR, -12 - clawR * 0.8], [-44 + clawR * 0.4, -12 - clawR * 0.5]], '#ffd6e0');
  circ(ctx, 44, -12, 17, '#ef476f');
  poly(ctx, [[44, -12], [61, -26], [38, -20]], '#ffd6e0');
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
    line(ctx, s * 28, 16 + i * 4, s * (52 + i * 6), 30 + i * 6, '#c9184a', 5.5);
  ctx.restore();
  // shell
  ctx.save(); ctx.translate(224, 542);
  ctx.beginPath(); ctx.arc(0, 8, 30, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = '#ffe5ec'; ctx.fill();
  if (!alt('shell-stripes')) {
    ctx.strokeStyle = '#ff8fab'; ctx.lineWidth = 6;
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * 6, 8);
      ctx.lineTo(Math.sin(a) * 29, 8 - Math.cos(a) * 29);
      ctx.stroke();
    }
  }
  ell(ctx, 0, 10, 30, 7, '#ffb3c6');
  ctx.restore();
  star4(ctx, 372, 556, 15, '#ff9f43');
  circ(ctx, 372, 556, 4, '#e07b24');
  if (alt('bubble-ring')) {
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const bx = 414 + Math.cos(a) * 24;
      const by = 108 + Math.sin(a) * 24;
      ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(220,250,255,0.95)'; ctx.lineWidth = 2.4; ctx.stroke();
    }
    ctx.restore();
  }
  bubbles(ctx, t, 44);
}

// ---------- 3. Floating Bakery Isles ----------
function paintBakery(ctx, alt, t) {
  ctx.fillStyle = vgrad(ctx, 0, PH, [[0, '#3a1c71'], [0.45, '#b23a7d'], [0.8, '#ff8c69'], [1, '#ffd6a5']]);
  ctx.fillRect(0, 0, PW, PH);
  stars(ctx, 'bakery-stars', 60, 200, 0.7);
  glow(ctx, 92, 520, 150, 'rgba(255,190,110,0.8)', 0.5);
  circ(ctx, 92, 520, 44, '#ffd166');
  // drifting clouds (same phase both panels)
  const drift = (base, speed) => ((base + t * speed) % (PW + 220)) - 110;
  cloud(ctx, drift(120, 9), 120, 0.9, 'rgba(255,225,235,0.85)');
  cloud(ctx, drift(430, 7), 250, 0.7, 'rgba(255,214,224,0.75)');
  cloud(ctx, drift(240, 11), 540, 1.15, 'rgba(255,240,230,0.9)');
  cloud(ctx, drift(560, 8), 560, 0.95, 'rgba(255,240,230,0.85)');
  const isle = (x, y, w, grass = '#57cc7a') => {
    ell(ctx, x, y, w / 2, 20, grass);
    poly(ctx, [[x - w / 2 + 8, y + 6], [x + w / 2 - 8, y + 6], [x, y + 74]], '#8a5a33');
    poly(ctx, [[x - w / 4, y + 8], [x + w / 5, y + 8], [x, y + 74]], '#6f4525');
    ell(ctx, x, y - 4, w / 2 - 6, 15, '#7fe08f');
  };
  // windmill isle (left)
  isle(112, 300, 170);
  ctx.fillStyle = '#fff3e0';
  poly(ctx, [[88, 296], [98, 196], [128, 196], [138, 296]], '#fff3e0');
  poly(ctx, [[92, 200], [113, 172], [134, 200]], '#e63946');
  rr(ctx, 102, 258, 22, 38, 9); ctx.fillStyle = '#7a4a21'; ctx.fill();
  circ(ctx, 113, 226, 10, '#ffe9a8');
  ctx.lineWidth = 3; ctx.strokeStyle = '#b08968'; ctx.stroke();
  ctx.save();
  ctx.translate(108, 172);
  ctx.rotate(t * 0.55);
  const blades = alt('windmill-blades') ? 3 : 4;
  for (let i = 0; i < blades; i++) {
    ctx.save(); ctx.rotate((i / blades) * Math.PI * 2);
    rr(ctx, -7, -64, 20, 58, 8); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.fillStyle = '#ff5d73'; ctx.fillRect(-7, -64, 20, 14);
    ctx.restore();
  }
  circ(ctx, 0, 0, 10, '#e63946');
  ctx.restore();
  // croissant house (left-bottom)
  isle(140, 486, 220);
  ctx.save(); ctx.translate(128, 402); ctx.rotate(-0.1);
  ell(ctx, 0, 26, 74, 42, '#e8a24a');
  ell(ctx, -52, 34, 30, 26, '#d98e35');
  ell(ctx, 52, 34, 30, 26, '#d98e35');
  ell(ctx, 0, 12, 48, 34, '#f2b25c');
  if (!alt('croissant-stripes')) {
    ctx.strokeStyle = '#b56f22'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const dx of [-38, -14, 12, 38]) {
      ctx.beginPath(); ctx.moveTo(dx, -12); ctx.quadraticCurveTo(dx + 8, 18, dx, 48); ctx.stroke();
    }
  }
  rr(ctx, -15, 34, 30, 40, 13); ctx.fillStyle = '#7a4a21'; ctx.fill();
  circ(ctx, 8, 56, 3.5, '#ffc93c');
  circ(ctx, -40, 26, 11, '#ffe9a8'); circ(ctx, 42, 26, 11, '#ffe9a8');
  ctx.restore();
  // cupcake tower (centre)
  isle(302, 452, 240);
  poly(ctx, [[252, 448], [268, 352], [336, 352], [352, 448]], '#ff8fab');
  ctx.save();
  poly(ctx, [[252, 448], [268, 352], [336, 352], [352, 448]], null); ctx.clip();
  ctx.strokeStyle = 'rgba(190,60,100,0.55)'; ctx.lineWidth = 7;
  for (let x = 258; x < 356; x += 20) line(ctx, x, 350, x - 12, 450, 'rgba(190,60,100,0.55)', 7);
  ctx.restore();
  ell(ctx, 302, 348, 62, 30, '#fff6ec');
  ell(ctx, 272, 330, 40, 24, '#fff6ec');
  ell(ctx, 334, 330, 38, 23, '#ffeef4');
  ell(ctx, 302, 310, 34, 22, '#fff6ec');
  for (const [sx, sy, sc] of [[272, 336, '#ff5d73'], [306, 322, '#4cc9f0'], [336, 340, '#ffc93c'], [290, 350, '#2ee6a8']])
    rr(ctx, sx, sy, 13, 5, 2), ctx.fillStyle = sc, ctx.fill();
  const winDark = alt('window-lit');
  if (!winDark) glow(ctx, 250, 332, 40, 'rgba(255,220,120,0.9)', 0.5);
  rr(ctx, 234, 316, 32, 34, 8); ctx.fillStyle = winDark ? '#3a3350' : '#ffe9a8'; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#b23a7d'; ctx.stroke();
  // chimney + smoke
  ctx.fillStyle = '#b08968'; ctx.fillRect(344, 296, 22, 44);
  if (alt('smoke-heart')) heart(ctx, 356, 252, 24, 'rgba(255,214,235,0.95)');
  else steamPuffs(ctx, 355, 292, t, 4, 'rgba(255,240,246,0.9)');
  signBoard(ctx, 302, 472, 190, 44, alt('sign-text') ? 'CRUMB & GO' : 'CRUMB & CO', '#7a2e4d', '#ffe3ec', 24);
  // donut ring isle (right-top)
  isle(462, 262, 180);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(452, 196, 16, 52);
  circ(ctx, 452, 152, 56, '#e8a24a');
  circ(ctx, 452, 152, 56, null);
  ctx.save();
  ctx.beginPath(); ctx.arc(452, 152, 56, 0, Math.PI * 2); ctx.clip();
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.25) {
    const r = 52 + Math.sin(a * 7) * 6;
    const px = 452 + Math.cos(a) * r;
    const py = 152 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = alt('donut-icing') ? '#3ddc97' : '#ff5d9e'; ctx.fill();
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const r = 36 + (i % 3) * 7;
    rr(ctx, 452 + Math.cos(a) * r, 152 + Math.sin(a) * r, 12, 4.5, 2);
    ctx.fillStyle = ['#ffffff', '#ffc93c', '#4cc9f0', '#7b2ff7'][i % 4]; ctx.fill();
  }
  ctx.restore();
  circ(ctx, 452, 152, 21, '#b23a7d');
  circ(ctx, 452, 152, 21, null);
  ctx.beginPath(); ctx.arc(452, 152, 21, 0, Math.PI * 2);
  ctx.lineWidth = 5; ctx.strokeStyle = '#c47b33'; ctx.stroke();
  if (!alt('cherry')) {
    line(ctx, 452, 92, 466, 72, '#2f7d32', 4);
    circ(ctx, 452, 96, 17, '#e63946');
    ell(ctx, 446, 90, 6, 4, 'rgba(255,255,255,0.8)', -0.5);
  }
  // balloon + flowers isle (right-bottom)
  isle(502, 512, 190);
  const flower = (x, y, c) => {
    line(ctx, x, y + 16, x, y + 2, '#2f9e5f', 3.5);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      circ(ctx, x + Math.cos(a) * 8, y + Math.sin(a) * 8, 6.5, c);
    }
    circ(ctx, x, y, 5, '#ffc93c');
  };
  flower(452, 486, '#ff5d73'); flower(492, 478, '#b388ff'); flower(532, 488, '#4cc9f0');
  if (alt('flower-count')) { flower(470, 500, '#ffc93c'); flower(516, 502, '#ff8fab'); }
  // hot-air balloon
  const bobY = Math.sin(t * 0.8) * 8;
  ctx.save(); ctx.translate(542, 302 + bobY);
  const bCol = alt('balloon-colour') ? '#2ee6a8' : '#ff5d73';
  ell(ctx, 0, -34, 34, 42, bCol);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, -34, 34, 42, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#fff3e0'; ctx.fillRect(-11, -80, 22, 92);
  ctx.fillStyle = '#ffc93c'; ctx.fillRect(-34, -44, 68, 13);
  ctx.restore();
  line(ctx, -20, 2, -13, 30, '#5b3a1e', 3);
  line(ctx, 20, 2, 13, 30, '#5b3a1e', 3);
  rr(ctx, -16, 30, 32, 24, 5); ctx.fillStyle = '#a9713d'; ctx.fill();
  circ(ctx, 0, 24, 8, '#ffd9b3');
  ctx.restore();
  // birds
  const bird = (x, y, flip, colour) => {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 2.2 + x) * 4); ctx.scale(flip, 1);
    ell(ctx, 0, 0, 19, 12, colour);
    circ(ctx, 16, -8, 10, colour);
    poly(ctx, [[24, -9], [38, -5], [24, -2]], '#ffb703');
    circ(ctx, 19, -10, 2.6, '#1b1035');
    const flap = Math.sin(t * 9 + x) * 0.5;
    ell(ctx, -3, -6, 15, 6.5, 'rgba(255,255,255,0.75)', -0.5 - flap);
    poly(ctx, [[-17, 0], [-32, -7], [-30, 7]], colour);
    ctx.restore();
  };
  bird(168, 80, alt('bird-facing') ? -1 : 1, '#4cc9f0');
  bird(96, 128, 1, '#b388ff');
  bird(560, 66, -1, '#2ee6a8');
}

// ---------- 4. Crystal Greenhouse ----------
function paintGreenhouse(ctx, alt, t) {
  ctx.fillStyle = vgrad(ctx, 0, PH, [[0, '#b8f1cc'], [0.55, '#5fbf77'], [1, '#1d5c3a']]);
  ctx.fillRect(0, 0, PW, PH);
  // sun rays through glass
  ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#fffbe0';
  poly(ctx, [[330, -10], [430, -10], [240, PH], [90, PH]], '#fffbe0');
  poly(ctx, [[470, -10], [540, -10], [420, PH], [320, PH]], '#fffbe0');
  ctx.restore();
  // glass dome arcs
  ctx.strokeStyle = 'rgba(230,255,240,0.75)'; ctx.lineWidth = 5;
  for (const r of [150, 228, 306]) {
    ctx.beginPath(); ctx.arc(302, 470, r, Math.PI, 0); ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    line(ctx, 302 + Math.cos(a) * 306, 470 + Math.sin(a) * 306,
      302 + Math.cos(a) * 120, 470 + Math.sin(a) * 120, 'rgba(230,255,240,0.55)', 4);
  }
  if (alt('dome-pane')) {
    ctx.save(); ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(302, 470, 306, -Math.PI * 0.36, -Math.PI * 0.18);
    ctx.arc(302, 470, 228, -Math.PI * 0.18, -Math.PI * 0.36, true);
    ctx.closePath(); ctx.fillStyle = '#ffc93c'; ctx.fill();
    ctx.restore();
    glow(ctx, 424, 96, 70, 'rgba(255,201,60,0.9)', 0.55);
  }
  circ(ctx, 302, 164, 13, '#e8fff2');
  // ground + path
  ctx.fillStyle = vgrad(ctx, 452, PH, [[0, '#3f9e5f'], [1, '#256b3e']]);
  ctx.fillRect(0, 452, PW, PH - 452);
  poly(ctx, [[262, PH], [290, 452], [322, 452], [356, PH]], '#e8d8ae');
  for (let i = 0; i < 4; i++) ell(ctx, 306 + (i % 2) * 10 - 5, 492 + i * 30, 26 - i * 2, 9, '#d9c48f');
  // sign
  signBoard(ctx, 302, 92, 230, 46, alt('sign-text') ? 'THE FERNARY' : 'THE FERNERY', '#14532d', '#d9fbe8', 25);
  // fountain (centre)
  ell(ctx, 302, 448, 86, 24, '#9fb6c9');
  ell(ctx, 302, 440, 86, 24, '#c3d5e5');
  ell(ctx, 302, 438, 70, 17, '#4cc9f0');
  ctx.fillStyle = '#8d99ae'; ctx.fillRect(292, 382, 20, 58);
  ell(ctx, 302, 384, 40, 12, '#c3d5e5');
  ell(ctx, 302, 380, 32, 9, '#4cc9f0');
  ctx.strokeStyle = 'rgba(160,225,255,0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const dx of [-30, -14, 14, 30]) {
    ctx.beginPath();
    ctx.moveTo(302, 368);
    ctx.quadraticCurveTo(302 + dx * 1.5, 386, 302 + dx * 2.1, 434);
    ctx.stroke();
  }
  if (!alt('fountain-drop')) {
    const dy = 330 + ((t * 60) % 34);
    poly(ctx, [[302, dy - 16], [290, dy + 6], [302, dy + 14], [314, dy + 6]], '#7fdcff');
    circ(ctx, 302, dy + 2, 9, '#aee9ff');
    ell(ctx, 298, dy, 3, 5, '#ffffff', 0.3);
  }
  circ(ctx, 302, 352, 10, '#c3d5e5');
  // crystals
  const crystal = (x, y, s, colour, dark) => {
    poly(ctx, [[x - 26 * s, y], [x - 14 * s, y - 74 * s], [x + 2 * s, y - 96 * s], [x + 24 * s, y]], colour);
    poly(ctx, [[x + 2 * s, y - 96 * s], [x + 24 * s, y], [x + 2 * s, y]], dark);
    poly(ctx, [[x - 14 * s, y - 74 * s], [x + 2 * s, y - 96 * s], [x - 2 * s, y - 40 * s]], 'rgba(255,255,255,0.55)');
  };
  const cCol = alt('crystal-colour') ? '#ffb703' : '#9b5de5';
  const cDark = alt('crystal-colour') ? '#e07b24' : '#6d28c9';
  glow(ctx, 110, 420, 84, alt('crystal-colour') ? 'rgba(255,183,3,0.7)' : 'rgba(155,93,229,0.7)', 0.5);
  crystal(110, 486, 1.05, cCol, cDark);
  crystal(58, 492, 0.62, '#4cc9f0', '#2a7fb8');
  crystal(162, 496, 0.5, '#ff8fab', '#d14d7e');
  crystal(520, 430, 0.55, '#2ee6a8', '#159a6c');
  // big flower (right)
  const fCol = alt('flower-colour') ? '#4cc9f0' : '#ff5d73';
  line(ctx, 500, 540, 500, 486, '#1f7a45', 8);
  ell(ctx, 478, 516, 22, 10, '#2f9e5f', -0.6);
  ell(ctx, 524, 528, 22, 10, '#2f9e5f', 0.6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.sin(t * 1.2) * 0.04;
    ell(ctx, 500 + Math.cos(a) * 27, 472 + Math.sin(a) * 27, 19, 12, fCol, a);
  }
  circ(ctx, 500, 472, 17, '#ffc93c');
  circ(ctx, 494, 468, 3, '#8a5a00'); circ(ctx, 506, 468, 3, '#8a5a00');
  ctx.beginPath(); ctx.arc(500, 474, 7, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2.6; ctx.stroke();
  // giant leaf (right)
  const leafS = alt('leaf-size') ? 0.55 : 1;
  ctx.save(); ctx.translate(542, 360); ctx.scale(leafS, leafS);
  line(ctx, 0, 90, 0, 10, '#1f7a45', 8);
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-58, -30, -40, -104, 6, -128);
  ctx.bezierCurveTo(52, -100, 56, -26, 0, 14);
  ctx.fillStyle = '#27b98a'; ctx.fill();
  line(ctx, 2, 10, 5, -118, '#159a6c', 4.5);
  for (let i = 0; i < 4; i++) {
    line(ctx, 3, -20 - i * 24, -30 + i * 3, -36 - i * 24, '#159a6c', 3.5);
    line(ctx, 4, -20 - i * 24, 34 - i * 3, -36 - i * 24, '#159a6c', 3.5);
  }
  ctx.restore();
  // potted plants
  const pot = (x, y, dotted) => {
    poly(ctx, [[x - 30, y - 34], [x + 30, y - 34], [x + 22, y + 16], [x - 22, y + 16]], '#c96f3b');
    rr(ctx, x - 34, y - 46, 68, 16, 6); ctx.fillStyle = '#a8552a'; ctx.fill();
    if (dotted) for (const [dx, dy] of [[-16, -14], [4, -18], [16, -6], [-6, 2]])
      circ(ctx, x + dx, y + dy, 5, '#ffe9b8');
    for (let i = -2; i <= 2; i++) {
      ctx.save(); ctx.translate(x, y - 44); ctx.rotate(i * 0.42 + Math.sin(t * 1.3 + i) * 0.05);
      ell(ctx, 0, -26, 10, 28, i % 2 ? '#2f9e5f' : '#57cc7a');
      ctx.restore();
    }
  };
  pot(180, 540, !alt('pot-pattern'));
  pot(420, 552, true);
  // ferns + mushrooms
  for (const fx of [36, 238, 384, 574]) {
    for (let i = -2; i <= 2; i++) {
      ctx.save(); ctx.translate(fx, 574); ctx.rotate(i * 0.5);
      ell(ctx, 0, -24, 8, 27, '#1f7a45');
      ctx.restore();
    }
  }
  const mushroom = (x, y, s) => {
    rr(ctx, x - 6 * s, y - 18 * s, 12 * s, 20 * s, 5 * s); ctx.fillStyle = '#fff3e0'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 16 * s, 20 * s, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#e63946'; ctx.fill();
    circ(ctx, x - 8 * s, y - 26 * s, 4 * s, '#ffffff');
    circ(ctx, x + 7 * s, y - 30 * s, 3 * s, '#ffffff');
  };
  mushroom(256, 566, 1); mushroom(356, 578, 0.7);
  // butterfly + bee
  const butterfly = (x, y, c1, c2, ph) => {
    const flap = Math.abs(Math.sin(t * 10 + ph));
    ctx.save(); ctx.translate(x + Math.sin(t * 0.9 + ph) * 16, y + Math.cos(t * 1.3 + ph) * 10);
    ell(ctx, -13, -6, 15 * (0.4 + flap * 0.6), 10, c1, -0.6);
    ell(ctx, 13, -6, 15 * (0.4 + flap * 0.6), 10, c1, 0.6);
    ell(ctx, -10, 7, 11 * (0.4 + flap * 0.6), 8, c2, 0.5);
    ell(ctx, 10, 7, 11 * (0.4 + flap * 0.6), 8, c2, -0.5);
    ell(ctx, 0, 0, 4.5, 14, '#33244d');
    circ(ctx, 0, -15, 5, '#33244d');
    ctx.restore();
  };
  if (!alt('butterfly')) butterfly(456, 154, '#ff9f43', '#ff5d73', 0);
  butterfly(140, 240, '#4cc9f0', '#b388ff', 2.6);
  ctx.save();
  ctx.translate(208 + Math.sin(t * 1.7) * 20, 192 + Math.cos(t * 2.3) * 9);
  if (alt('bee-facing')) ctx.scale(-1, 1);
  ell(ctx, 0, 0, 17, 12, '#ffc93c');
  ctx.fillStyle = '#33244d';
  ctx.fillRect(-8, -11, 6, 22); ctx.fillRect(3, -12, 6, 24);
  ell(ctx, -2, -15, 13, 6.5, 'rgba(255,255,255,0.85)', -0.45);
  circ(ctx, 15, -2, 2.8, '#33244d');
  poly(ctx, [[-17, 0], [-27, -3], [-26, 5]], '#33244d');
  ctx.restore();
  // pollen sparkles
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const px = ((i * 173.3) % PW) + Math.sin(t * 0.7 + i * 2) * 12;
    const py = ((i * 97.7 + t * 14) % PH);
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 2 + i));
    circ(ctx, px, py, 2.4, '#fffbe0');
  }
  ctx.restore();
}

// ---------- 5. Sky Pirate Dock ----------
function paintPirate(ctx, alt, t) {
  ctx.fillStyle = vgrad(ctx, 0, PH, [[0, '#2b1055'], [0.45, '#7b2d8b'], [0.78, '#ff7e5f'], [1, '#ffc98a']]);
  ctx.fillRect(0, 0, PW, PH);
  stars(ctx, 'pirate-stars', 70, 190, 0.8);
  glow(ctx, 510, 430, 170, 'rgba(255,170,90,0.85)', 0.55);
  circ(ctx, 510, 430, 52, '#ffd166');
  const drift = (base, speed) => ((base + t * speed) % (PW + 240)) - 120;
  cloud(ctx, drift(90, 8), 210, 0.8, 'rgba(255,205,190,0.8)');
  cloud(ctx, drift(480, 6), 300, 0.65, 'rgba(255,190,190,0.7)');
  if (alt('cloud-extra')) cloud(ctx, 108, 142, 0.85, 'rgba(255,225,220,0.95)');
  // sea of clouds below
  for (let i = 0; i < 7; i++)
    cloud(ctx, 30 + i * 92 + Math.sin(t * 0.5 + i) * 8, 576 + (i % 2) * 14, 1.05, 'rgba(255,236,226,0.95)');
  // airship balloon
  const bob = Math.sin(t * 0.7) * 6;
  ctx.save(); ctx.translate(0, bob);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(302, 126, 148, 82, 0, 0, Math.PI * 2); ctx.clip();
  const stripes = ['#e63946', '#fff3e0', '#2a9d8f', '#fff3e0', '#e63946', '#fff3e0', '#2a9d8f'];
  stripes.forEach((c, i) => {
    ctx.fillStyle = alt('balloon-stripe') && i === 3 ? '#7b2ff7' : c;
    ctx.fillRect(154 + i * 43, 40, 43, 176);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ell(ctx, 240, 88, 70, 30, 'rgba(255,255,255,0.28)', -0.35);
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(302, 126, 148, 82, 0, 0, Math.PI * 2);
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(43,16,85,0.55)'; ctx.stroke();
  poly(ctx, [[448, 104], [492, 76], [486, 126], [492, 172], [448, 150]], '#e63946'); // tail fin
  // flag
  line(ctx, 302, 46, 302, 8, '#5b3a1e', 5);
  ctx.beginPath();
  ctx.moveTo(302, 10);
  ctx.quadraticCurveTo(330, 4 + Math.sin(t * 6) * 3, 356, 14);
  ctx.quadraticCurveTo(330, 26, 302, 30);
  ctx.closePath(); ctx.fillStyle = '#1b1035'; ctx.fill();
  if (alt('flag-symbol')) {
    ctx.beginPath(); ctx.arc(326, 17, 8, 0.6, 5.6);
    ctx.lineWidth = 4.5; ctx.strokeStyle = '#ffc93c'; ctx.stroke();
  } else star4(ctx, 326, 17, 9, '#ffc93c');
  // rigging + hull
  line(ctx, 196, 186, 228, 262, '#3d2c1c', 4);
  line(ctx, 408, 186, 378, 262, '#3d2c1c', 4);
  line(ctx, 302, 208, 302, 262, '#3d2c1c', 4);
  ctx.beginPath();
  ctx.moveTo(196, 262);
  ctx.lineTo(410, 262);
  ctx.quadraticCurveTo(396, 330, 330, 344);
  ctx.lineTo(276, 344);
  ctx.quadraticCurveTo(210, 330, 196, 262);
  ctx.closePath(); ctx.fillStyle = '#8a5a33'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(70,42,18,0.6)'; ctx.lineWidth = 5;
  for (let y = 282; y < 348; y += 20) line(ctx, 190, y, 416, y, 'rgba(70,42,18,0.6)', 5);
  ctx.restore();
  rr(ctx, 190, 252, 226, 18, 8); ctx.fillStyle = '#6f4525'; ctx.fill();
  // portholes
  for (const px of [244, 302, 384]) {
    const dark = alt('porthole-lit') && px === 384;
    if (!dark) glow(ctx, px, 302, 34, 'rgba(255,220,120,0.9)', 0.5);
    circ(ctx, px, 302, 15, dark ? '#2b2d4a' : '#ffe9a8');
    ctx.beginPath(); ctx.arc(px, 302, 15, 0, Math.PI * 2);
    ctx.lineWidth = 5; ctx.strokeStyle = '#ffc93c'; ctx.stroke();
  }
  // captain silhouette at the rail
  circ(ctx, 268, 232, 13, '#ffd9b3');
  poly(ctx, [[246, 224], [290, 224], [280, 206], [256, 206]], '#1b1035');
  circ(ctx, 268, 214, 5, '#ffc93c');
  rr(ctx, 252, 244, 32, 22, 7); ctx.fillStyle = '#7b2d8b'; ctx.fill();
  ctx.restore();
  // dock planks
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(0, 470, PW, 26);
  ctx.fillStyle = '#96622f';
  for (let x = 0; x < PW; x += 62) ctx.fillRect(x + 3, 473, 56, 20);
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(40, 496, 18, 70); ctx.fillRect(288, 496, 18, 70); ctx.fillRect(540, 496, 18, 70);
  // mast + parrot
  ctx.fillStyle = '#5b3a1e'; ctx.fillRect(110, 300, 11, 172);
  line(ctx, 64, 322, 168, 322, '#5b3a1e', 8);
  ctx.save(); ctx.translate(116, 332);
  const parrot = alt('parrot') ? '#4cc9f0' : '#2ee66b';
  const parrot2 = alt('parrot') ? '#7b2ff7' : '#e63946';
  poly(ctx, [[-8, 16], [-26, 62], [-2, 60], [6, 20]], parrot2); // tail
  ell(ctx, 0, 0, 19, 26, parrot, 0.15);
  ell(ctx, 5, 8, 12, 17, '#fff3e0', 0.15);
  ell(ctx, -13, 2, 10, 20, parrot2, 0.35); // wing
  circ(ctx, 10, -28, 15, parrot);
  poly(ctx, [[22, -34], [40, -26], [23, -18]], '#ffb703'); // beak
  circ(ctx, 14, -31, 3.4, '#1b1035');
  circ(ctx, 14, -31, 6.5, null);
  ctx.beginPath(); ctx.arc(14, -31, 6.5, 0, Math.PI * 2);
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  line(ctx, -4, 24, -4, 34, '#8a5a00', 4);
  line(ctx, 8, 24, 8, 34, '#8a5a00', 4);
  ctx.restore();
  // hanging anchor
  line(ctx, 74, 392, 74, 432, '#3d2c1c', 4);
  if (!alt('anchor')) {
    ctx.save(); ctx.translate(74, 472); ctx.rotate(Math.sin(t * 0.8) * 0.06);
    ctx.strokeStyle = '#46586e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -34, 10, 0, Math.PI * 2); ctx.stroke();
    line(ctx, 0, -24, 0, 30, '#46586e', 9);
    line(ctx, -22, -12, 22, -12, '#46586e', 7);
    ctx.beginPath(); ctx.arc(0, 2, 30, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
    poly(ctx, [[-34, 12], [-19, 5], [-23, 24]], '#46586e');
    poly(ctx, [[34, 12], [19, 5], [23, 24]], '#46586e');
    ctx.restore();
  }
  // lantern post
  ctx.fillStyle = '#3d2c1c'; ctx.fillRect(544, 362, 8, 110);
  line(ctx, 516, 364, 552, 364, '#3d2c1c', 7);
  lantern(ctx, 528, 392, !alt('lantern-lit'), 1.15);
  // telescope
  ctx.save(); ctx.translate(432, 440);
  line(ctx, 0, 0, -20, 34, '#5b3a1e', 6);
  line(ctx, 0, 0, 20, 34, '#5b3a1e', 6);
  line(ctx, 0, 0, 0, 36, '#5b3a1e', 6);
  ctx.rotate(alt('telescope-angle') ? 0.35 : -0.62);
  rr(ctx, -46, -11, 92, 22, 10); ctx.fillStyle = '#b08968'; ctx.fill();
  rr(ctx, 18, -13, 30, 26, 8); ctx.fillStyle = '#ffc93c'; ctx.fill();
  circ(ctx, 48, 0, 9, '#7fdcff');
  rr(ctx, -56, -8, 14, 16, 5); ctx.fillStyle = '#5b3a1e'; ctx.fill();
  ctx.restore();
  // crates + barrels + cannon
  const crate = (x, y, s, label) => {
    rr(ctx, x - s / 2, y - s / 2, s, s, 6); ctx.fillStyle = '#b57e42'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#7a4a21'; ctx.stroke();
    line(ctx, x - s / 2, y - s / 2, x + s / 2, y + s / 2, 'rgba(122,74,33,0.7)', 5);
    line(ctx, x + s / 2, y - s / 2, x - s / 2, y + s / 2, 'rgba(122,74,33,0.7)', 5);
    if (label) {
      rr(ctx, x - 30, y - 15, 60, 30, 5); ctx.fillStyle = '#fff3e0'; ctx.fill();
      ctx.fillStyle = '#7a2e2e';
      ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 1);
    }
  };
  crate(172, 502, 76, alt('crate-text') ? 'SEA' : 'TEA');
  crate(240, 520, 52, null);
  const barrel = (x, y) => {
    rr(ctx, x - 24, y - 34, 48, 68, 14); ctx.fillStyle = '#96622f'; ctx.fill();
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(x - 24, y - 22, 48, 7); ctx.fillRect(x - 24, y + 14, 48, 7);
    ell(ctx, x, y - 34, 24, 8, '#b57e42');
  };
  barrel(502, 502);
  barrel(552, 514);
  if (alt('barrel-count')) barrel(452, 518);
  // cannon
  ctx.save(); ctx.translate(332, 500);
  const wr = alt('cannon-wheel') ? 30 : 19;
  circ(ctx, -6, 22, wr, '#5b3a1e');
  circ(ctx, -6, 22, wr * 0.55, '#96622f');
  circ(ctx, -6, 22, 5, '#3d2c1c');
  ctx.rotate(-0.28);
  rr(ctx, -16, -14, 104, 28, 13); ctx.fillStyle = '#334155'; ctx.fill();
  rr(ctx, 66, -17, 24, 34, 9); ctx.fillStyle = '#1e293b'; ctx.fill();
  circ(ctx, -20, 0, 15, '#1e293b');
  ctx.restore();
  circ(ctx, 396, 534, 15, '#1e293b');
  circ(ctx, 424, 540, 12, '#1e293b');
}

// ---------- 6. Volcano Onsen ----------
function paintOnsen(ctx, alt, t) {
  ctx.fillStyle = vgrad(ctx, 0, PH, [[0, '#1d0b33'], [0.5, '#5b2149'], [0.82, '#c94f4f'], [1, '#f2a65a']]);
  ctx.fillRect(0, 0, PW, PH);
  stars(ctx, 'onsen-stars', 80, 210, 0.85);
  circ(ctx, 76, 74, 30, '#ffe9c9');
  circ(ctx, 88, 66, 26, '#2a1245');
  // volcano
  poly(ctx, [[92, 452], [252, 128], [352, 128], [512, 452]], '#4a2440');
  poly(ctx, [[252, 128], [352, 128], [392, 208], [214, 208]], '#5e2f4e');
  ell(ctx, 302, 130, 52, 15, '#ff6b35');
  ell(ctx, 302, 128, 36, 10, '#ffb703');
  glow(ctx, 302, 140, 130, 'rgba(255,120,50,0.85)', 0.5);
  // lava stream
  const lava = alt('lava-colour') ? '#ff5db1' : '#ff6b35';
  ctx.beginPath();
  ctx.moveTo(288, 140);
  ctx.quadraticCurveTo(272, 220, 292, 286);
  ctx.quadraticCurveTo(310, 344, 298, 404);
  ctx.lineTo(322, 404);
  ctx.quadraticCurveTo(332, 336, 316, 282);
  ctx.quadraticCurveTo(300, 222, 318, 140);
  ctx.closePath(); ctx.fillStyle = lava; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(298, 150);
  ctx.quadraticCurveTo(290, 230, 304, 292);
  ctx.quadraticCurveTo(314, 340, 308, 398);
  ctx.lineTo(316, 398);
  ctx.quadraticCurveTo(320, 330, 310, 284);
  ctx.quadraticCurveTo(300, 226, 310, 150);
  ctx.closePath(); ctx.fillStyle = alt('lava-colour') ? '#ffb3d9' : '#ffc93c'; ctx.fill();
  // smoke plume
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.16 + i / 6) % 1;
    ctx.save(); ctx.globalAlpha = 0.5 * (1 - ph);
    circ(ctx, 302 + ph * 90, 112 - ph * 92, 18 + ph * 34, '#8d7b9e');
    ctx.restore();
  }
  // side hills + pines
  poly(ctx, [[-10, 470], [90, 330], [210, 470]], '#33204a');
  poly(ctx, [[400, 470], [520, 322], [614, 470]], '#33204a');
  pine(ctx, 66, 452, 0.85, '#1d3a34', false);
  pine(ctx, 548, 446, 0.95, '#1d3a34', false);
  pine(ctx, 150, 462, 0.6, '#1d3a34', false);
  // bamboo (right)
  const bamboo = (x, h, leaves) => {
    ctx.fillStyle = '#2f9e5f'; ctx.fillRect(x - 6, 470 - h, 12, h);
    ctx.fillStyle = '#1f7a45';
    for (let y = 470 - h + 34; y < 466; y += 44) ctx.fillRect(x - 7, y, 14, 6);
    if (leaves) for (let i = 0; i < 6; i++) {
      const ly = 470 - h + 12 + i * 26;
      ell(ctx, x + (i % 2 ? 30 : -30), ly, 32, 9, '#57cc7a', i % 2 ? 0.5 : -0.5 + Math.sin(t * 1.1 + i) * 0.05);
    }
  };
  bamboo(512, 250, true);
  bamboo(542, 300, !alt('bamboo-leaves'));
  bamboo(574, 220, true);
  bamboo(34, 240, true);
  // ground + pool
  ctx.fillStyle = vgrad(ctx, 442, PH, [[0, '#5e4a3a'], [1, '#3a2c22']]);
  ctx.fillRect(0, 442, PW, PH - 442);
  ell(ctx, 302, 512, 238, 74, '#6b5847');
  ell(ctx, 302, 504, 224, 66, '#8a7460');
  ell(ctx, 302, 502, 206, 58, '#57c4d6');
  ell(ctx, 302, 496, 190, 50, '#7fdcff');
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3.5;
  for (let i = 0; i < 4; i++) {
    const rx = 150 + i * 104 + Math.sin(t * 1.4 + i * 2) * 10;
    ctx.beginPath(); ctx.ellipse(rx, 522 + (i % 2) * 16, 30, 8, 0, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  ctx.restore();
  // rocks around pool
  for (const [rx, ry, rs] of [[96, 488, 30], [150, 462, 22], [468, 464, 26], [524, 496, 32], [210, 556, 24], [410, 558, 26]])
    ell(ctx, rx, ry, rs, rs * 0.66, '#7d7468');
  // stone lantern (left)
  const lit = !alt('lantern-lit');
  if (lit) glow(ctx, 84, 332, 76, 'rgba(255,180,80,0.9)', 0.6);
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(76, 368, 16, 86);
  rr(ctx, 58, 448, 52, 16, 5); ctx.fillStyle = '#8d8578'; ctx.fill();
  rr(ctx, 56, 306, 56, 52, 8); ctx.fillStyle = '#a39a8a'; ctx.fill();
  rr(ctx, 66, 316, 36, 32, 6); ctx.fillStyle = lit ? '#ffd166' : '#3a3f4a'; ctx.fill();
  poly(ctx, [[48, 308], [84, 278], [120, 308]], '#6e6659');
  circ(ctx, 84, 272, 8, '#a39a8a');
  lantern(ctx, 520, 386, true, 1.05, '#ff9f43');
  line(ctx, 520, 330, 520, 356, '#3d2c1c', 4);
  // sign
  signBoard(ctx, 118, 474, 176, 44, alt('sign-text') ? 'HOT SPRUNG' : 'HOT SPRING', '#5e2f1d', '#ffe3c2', 23);
  // steam over pool
  steamPuffs(ctx, 196, 472, t, 4, 'rgba(255,255,255,0.55)');
  steamPuffs(ctx, 380, 478, t + 2.2, 4, 'rgba(255,255,255,0.5)');
  if (alt('steam-ring')) {
    ctx.beginPath(); ctx.arc(182, 352, 23, 0, Math.PI * 2);
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.stroke();
  }
  // capybara in the pool
  ctx.save();
  ctx.translate(302, 462);
  if (alt('capy-facing')) ctx.scale(-1, 1);
  ell(ctx, 34, 26, 58, 30, '#a9713d'); // body in water
  ell(ctx, 34, 34, 58, 20, 'rgba(87,196,214,0.55)');
  ell(ctx, -26, 2, 40, 32, '#b57e42'); // head
  rr(ctx, -66, 2, 40, 30, 13); ctx.fillStyle = '#c48d4e'; ctx.fill(); // muzzle
  circ(ctx, -58, 12, 4, '#4a2f18');
  ctx.beginPath(); ctx.arc(-52, 24, 8, 0.1 * Math.PI, 0.7 * Math.PI);
  ctx.strokeStyle = '#4a2f18'; ctx.lineWidth = 3; ctx.stroke();
  circ(ctx, -30, -8, 5, '#2b1a10'); // eye
  circ(ctx, -28, -10, 1.8, '#ffffff');
  ell(ctx, -16, 8, 10, 7, 'rgba(255,140,120,0.7)'); // cheek
  circ(ctx, -2, -26, 11, '#a9713d'); // ear
  circ(ctx, -2, -26, 5.5, '#7a4a21');
  ell(ctx, 66, 44, 22, 10, '#96622f'); // paw on pool edge
  ctx.restore();
  if (!alt('orange-head')) {
    circ(ctx, 282, 406, 17, '#ff8c42');
    ell(ctx, 276, 400, 6, 4, 'rgba(255,255,255,0.75)', -0.5);
    ell(ctx, 288, 388, 10, 5, '#2f9e5f', 0.5);
  }
  // towel on rock
  const towel = alt('towel-colour') ? '#4cc9f0' : '#ff8fab';
  rr(ctx, 420, 452, 68, 40, 10); ctx.fillStyle = towel; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(420, 464, 68, 7); ctx.fillRect(420, 478, 68, 7);
  // rubber duck
  if (alt('duck-extra')) {
    ctx.save(); ctx.translate(454, 524 + Math.sin(t * 2) * 3);
    ell(ctx, 0, 6, 24, 15, '#ffd60a');
    circ(ctx, 16, -8, 13, '#ffd60a');
    poly(ctx, [[26, -10], [42, -5], [26, 0]], '#ff8c42');
    circ(ctx, 19, -11, 2.8, '#1b1035');
    ell(ctx, -4, 4, 13, 8, '#f5c400', -0.3);
    ctx.restore();
  }
  // stepping stones
  const stones = alt('stone-count') ? 4 : 3;
  for (let i = 0; i < stones; i++)
    ell(ctx, 128 + i * 44, 542 + (i % 2) * 12, 21, 11, '#9a9184');
  // fireflies
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const px = ((i * 211.3) % PW) + Math.sin(t * 0.8 + i * 3) * 18;
    const py = 300 + ((i * 67.7) % 240) + Math.cos(t * 1.1 + i) * 12;
    ctx.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(t * 1.8 + i * 1.7));
    circ(ctx, px, py, 3, '#ffe97a');
  }
  ctx.restore();
}

// ---------- 7. Library of Tides ----------
function paintLibrary(ctx, alt, t) {
  ctx.fillStyle = vgrad(ctx, 0, PH, [[0, '#241247'], [0.7, '#1a0d38'], [1, '#120826']]);
  ctx.fillRect(0, 0, PW, PH);
  // floor
  ctx.fillStyle = '#4a2f1d'; ctx.fillRect(0, 500, PW, PH - 500);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3;
  for (let x = 30; x < PW; x += 76) line(ctx, x, 500, x - 26, PH, 'rgba(0,0,0,0.35)', 3);
  line(ctx, 0, 500, PW, 500, '#2e1c10', 5);
  // rug
  ell(ctx, 302, 550, 190, 40, '#7b2d8b');
  ell(ctx, 302, 550, 168, 33, '#9333a8');
  if (!alt('rug-pattern')) {
    poly(ctx, [[302, 524], [340, 550], [302, 576], [264, 550]], '#ffc93c');
    poly(ctx, [[302, 536], [322, 550], [302, 564], [282, 550]], '#7b2d8b');
  }
  for (const dx of [-130, 130]) poly(ctx, [[302 + dx, 536], [320 + dx, 550], [302 + dx, 564], [284 + dx, 550]], '#ff8fab');
  // arched window with ocean + whale
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(196, 420); ctx.lineTo(196, 196);
  ctx.quadraticCurveTo(302, 84, 408, 196);
  ctx.lineTo(408, 420); ctx.closePath();
  ctx.clip();
  ctx.fillStyle = vgrad(ctx, 90, 420, [[0, '#0a5e8c'], [0.55, '#0a7fa8'], [1, '#065a73']]);
  ctx.fillRect(190, 80, 224, 350);
  ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#c8f4ff';
  poly(ctx, [[240, 90], [286, 90], [226, 420], [196, 420]], '#c8f4ff');
  poly(ctx, [[330, 90], [366, 90], [330, 420], [292, 420]], '#c8f4ff');
  ctx.restore();
  // whale drifting past
  const wx = 302 + Math.sin(t * 0.24) * 26;
  ctx.save(); ctx.translate(wx, 238 + Math.sin(t * 0.6) * 7);
  ell(ctx, 0, 0, 86, 34, '#3a6ea8');
  ell(ctx, 6, 14, 72, 22, '#bcd9f2');
  poly(ctx, [[-80, -4], [-122, -34], [-112, 4], [-124, 34]], '#3a6ea8');
  ell(ctx, 22, 26, 26, 11, '#2f5c8f', 0.55);
  circ(ctx, 58, -6, 5, '#10222e');
  circ(ctx, 60, -8, 1.8, '#ffffff');
  ctx.beginPath(); ctx.arc(66, 8, 15, 0.1 * Math.PI, 0.75 * Math.PI);
  ctx.strokeStyle = '#2f5c8f'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.restore();
  if (!alt('whale-spout')) {
    ctx.save();
    ctx.strokeStyle = 'rgba(220,250,255,0.95)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const dx of [-20, 0, 20]) {
      ctx.beginPath();
      ctx.moveTo(wx + 34, 206);
      ctx.quadraticCurveTo(wx + 34 + dx * 1.4, 158, wx + 34 + dx * 2.1, 176 + Math.abs(dx));
      ctx.stroke();
    }
    for (const [dx, dy] of [[-38, 182], [0, 152], [40, 184], [-18, 164], [20, 166]])
      circ(ctx, wx + 34 + dx, dy, 5, 'rgba(220,250,255,0.95)');
    ctx.restore();
  }
  // fish outside window
  const fishN = alt('fish-count') ? 5 : 4;
  for (let i = 0; i < fishN; i++) {
    const fx = 372 + (i % 2) * 34 + Math.sin(t * 1.5 + i * 2) * 6;
    const fy = 196 + i * 30;
    ctx.save(); ctx.translate(fx, fy); ctx.scale(-1, 1);
    ell(ctx, 0, 0, 14, 7.5, i % 2 ? '#ffb703' : '#ff7847');
    poly(ctx, [[-12, 0], [-22, -8], [-22, 8]], i % 2 ? '#ffb703' : '#ff7847');
    circ(ctx, 7, -1.5, 2.2, '#10222e');
    ctx.restore();
  }
  bubbles(ctx, t, 18);
  ctx.restore();
  // window frame
  ctx.beginPath();
  ctx.moveTo(196, 420); ctx.lineTo(196, 196);
  ctx.quadraticCurveTo(302, 84, 408, 196);
  ctx.lineTo(408, 420);
  ctx.lineWidth = 13; ctx.strokeStyle = '#6b4423'; ctx.stroke();
  line(ctx, 302, 112, 302, 420, '#6b4423', 8);
  line(ctx, 196, 300, 408, 300, '#6b4423', 8);
  rr(ctx, 182, 414, 240, 16, 6); ctx.fillStyle = '#7a4a21'; ctx.fill();
  // sign
  signBoard(ctx, 302, 62, 252, 46, alt('sign-text') ? 'QUILT PLEASE' : 'QUIET PLEASE', '#3d2c5e', '#e6d9ff', 25);
  // bookshelves
  const shelf = (x, y, w, rows, specialRow) => {
    rr(ctx, x, y, w, rows * 74 + 16, 8); ctx.fillStyle = '#5b3a1e'; ctx.fill();
    const palette = ['#e63946', '#f4842c', '#ffc93c', '#2ee6a8', '#4cc9f0', '#7b2ff7', '#ff8fab', '#2a9d8f'];
    const rng = mulberry32(hashString('shelf' + x));
    for (let row = 0; row < rows; row++) {
      const sy = y + 12 + row * 74;
      let bx = x + 12;
      let idx = 0;
      while (bx < x + w - 26) {
        const bw = 15 + rng() * 11;
        const bh = 46 + rng() * 14;
        let colour = palette[Math.floor(rng() * palette.length)];
        if (specialRow === row && idx === 2) colour = alt('book-spine') ? '#12b5a5' : '#e63946';
        rr(ctx, bx, sy + 60 - bh, bw, bh, 3); ctx.fillStyle = colour; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(bx + 2, sy + 60 - bh + 7, bw - 4, 4);
        bx += bw + 4;
        idx++;
      }
      ctx.fillStyle = '#7a4a21'; ctx.fillRect(x + 6, sy + 60, w - 12, 9);
    }
  };
  shelf(24, 196, 142, 4, 1);
  shelf(438, 196, 142, 4, -1);
  // candles on left shelf top
  const candle = (x, y, s) => {
    glow(ctx, x, y - 26 * s, 40 * s, 'rgba(255,180,80,0.9)', 0.55);
    rr(ctx, x - 8 * s, y - 30 * s, 16 * s, 32 * s, 4 * s); ctx.fillStyle = '#fff3e0'; ctx.fill();
    ell(ctx, x, y - 40 * s + Math.sin(t * 7 + x) * 1.6, 6 * s, 11 * s, '#ffb703');
    ell(ctx, x, y - 37 * s, 3 * s, 6 * s, '#fff3c4');
  };
  candle(62, 196, 1);
  candle(104, 196, 0.8);
  if (alt('candle-count')) candle(82, 196, 0.62);
  // clock (right wall)
  circ(ctx, 522, 112, 40, '#fff3e0');
  ctx.beginPath(); ctx.arc(522, 112, 40, 0, Math.PI * 2);
  ctx.lineWidth = 8; ctx.strokeStyle = '#6b4423'; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circ(ctx, 522 + Math.cos(a) * 31, 112 + Math.sin(a) * 31, i % 3 === 0 ? 3.4 : 2, '#5b3a1e');
  }
  const hourA = alt('clock-angle') ? -0.4 : -2.2;
  const minA = alt('clock-angle') ? 2.4 : 0.9;
  line(ctx, 522, 112, 522 + Math.cos(hourA) * 20, 112 + Math.sin(hourA) * 20, '#33244d', 6);
  line(ctx, 522, 112, 522 + Math.cos(minA) * 29, 112 + Math.sin(minA) * 29, '#33244d', 4);
  circ(ctx, 522, 112, 4.5, '#e63946');
  // ladder (right shelf)
  ctx.save(); ctx.translate(502, 330); ctx.rotate(0.1);
  line(ctx, -20, -128, -20, 168, '#96622f', 9);
  line(ctx, 20, -128, 20, 168, '#96622f', 9);
  for (let i = 0; i < 7; i++) {
    if (alt('ladder-rung') && i === 3) continue;
    line(ctx, -20, -104 + i * 42, 20, -104 + i * 42, '#b57e42', 8);
  }
  ctx.restore();
  // floating book
  ctx.save();
  ctx.translate(208, 172 + Math.sin(t * 1.1) * 8);
  ctx.rotate(alt('floating-book') ? 2.75 : -0.32 + Math.sin(t * 0.9) * 0.06);
  poly(ctx, [[0, 0], [-34, -10], [-34, 20], [0, 30]], '#fff6ec');
  poly(ctx, [[0, 0], [34, -10], [34, 20], [0, 30]], '#ffeef4');
  poly(ctx, [[0, 2], [-38, -8], [-38, 24], [0, 34]], 'rgba(123,47,247,0.0)');
  ctx.strokeStyle = '#c9b8a3'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    line(ctx, -28, 2 + i * 8, -7, 8 + i * 8, '#c9b8a3', 2.4);
    line(ctx, 7, 8 + i * 8, 28, 2 + i * 8, '#c9b8a3', 2.4);
  }
  line(ctx, 0, 0, 0, 30, '#b388ff', 4);
  star4(ctx, 0, -22, 8, '#ffc93c');
  ctx.restore();
  // globe (left)
  ctx.fillStyle = '#5b3a1e'; ctx.fillRect(132, 512, 12, 34);
  ell(ctx, 138, 550, 30, 9, '#5b3a1e');
  ctx.save(); ctx.translate(138, 472); ctx.rotate(0.32);
  circ(ctx, 0, 0, 40, '#4cc9f0');
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.clip();
  const land = alt('globe-colour') ? '#ff5d73' : '#2ee66b';
  ell(ctx, -14, -12, 20, 13, land, 0.4);
  ell(ctx, 16, 14, 17, 12, land, -0.3);
  ell(ctx, 20, -20, 11, 8, '#57cc7a', 0.2);
  ell(ctx, -22, 20, 10, 7, '#57cc7a', 0);
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffc93c'; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, 40, 14, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,201,60,0.7)'; ctx.stroke();
  ctx.restore();
  // reading lamp (right)
  const lampLit = !alt('lamp-lit');
  if (lampLit) glow(ctx, 454, 432, 96, 'rgba(255,190,90,0.9)', 0.6);
  line(ctx, 454, 520, 454, 448, '#33244d', 8);
  ell(ctx, 454, 524, 26, 9, '#33244d');
  poly(ctx, [[424, 448], [484, 448], [468, 404], [440, 404]], lampLit ? '#ffb703' : '#5a5566');
  if (lampLit) ell(ctx, 454, 446, 26, 8, '#ffe9a8');
  // octopus librarian (centre foreground)
  ctx.save(); ctx.translate(332, 472);
  ctx.strokeStyle = '#b388ff'; ctx.lineCap = 'round'; ctx.lineWidth = 17;
  for (const [dx, ph] of [[-52, 0], [-26, 1.4], [28, 2.6], [54, 4]]) {
    ctx.beginPath();
    ctx.moveTo(dx * 0.7, 34);
    ctx.quadraticCurveTo(dx, 62 + Math.sin(t * 1.6 + ph) * 5, dx * 1.25, 74);
    ctx.stroke();
  }
  // tentacle holding a book up
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(38, 18);
  ctx.quadraticCurveTo(84, 6, 88, -34 + Math.sin(t * 1.3) * 4);
  ctx.stroke();
  ctx.save(); ctx.translate(90, -52 + Math.sin(t * 1.3) * 4); ctx.rotate(0.24);
  rr(ctx, -24, -30, 48, 60, 6); ctx.fillStyle = '#e63946'; ctx.fill();
  rr(ctx, -17, -22, 34, 44, 4); ctx.fillStyle = '#fff6ec'; ctx.fill();
  star4(ctx, 0, 0, 11, '#ffc93c');
  ctx.restore();
  // head
  ctx.beginPath(); ctx.arc(0, 6, 46, Math.PI, 0);
  ctx.quadraticCurveTo(46, 44, 26, 44);
  ctx.lineTo(-26, 44);
  ctx.quadraticCurveTo(-46, 44, -46, 6);
  ctx.closePath(); ctx.fillStyle = '#b388ff'; ctx.fill();
  ell(ctx, -18, -24, 15, 10, 'rgba(255,255,255,0.45)', -0.5);
  for (const dx of [-26, 0, 26]) circ(ctx, dx, -34 + Math.abs(dx) * 0.35, 5, '#d1b3ff');
  circ(ctx, -17, 8, 7, '#241247'); circ(ctx, 17, 8, 7, '#241247');
  circ(ctx, -15, 5, 2.4, '#ffffff'); circ(ctx, 19, 5, 2.4, '#ffffff');
  ell(ctx, -32, 22, 9, 6, 'rgba(255,140,171,0.8)');
  ell(ctx, 32, 22, 9, 6, 'rgba(255,140,171,0.8)');
  ctx.beginPath(); ctx.arc(0, 20, 11, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = '#5e2f9e'; ctx.lineWidth = 3.5; ctx.stroke();
  if (!alt('octo-glasses')) {
    ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-17, 8, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(17, 8, 14, 0, Math.PI * 2); ctx.stroke();
    line(ctx, -3, 6, 3, 6, '#ffc93c', 4);
    line(ctx, -31, 4, -44, -2, '#ffc93c', 4);
    line(ctx, 31, 4, 44, -2, '#ffc93c', 4);
  }
  // bow tie
  poly(ctx, [[0, 46], [-20, 36], [-20, 56]], '#ff5d73');
  poly(ctx, [[0, 46], [20, 36], [20, 56]], '#ff5d73');
  circ(ctx, 0, 46, 6, '#c9184a');
  ctx.restore();
  // dust motes
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const px = ((i * 149.3) % PW) + Math.sin(t * 0.5 + i * 2.4) * 14;
    const py = ((i * 83.9 + t * 9) % PH);
    ctx.globalAlpha = 0.18 + 0.3 * Math.abs(Math.sin(t * 1.6 + i));
    circ(ctx, px, py, 2.2, '#e6d9ff');
  }
  ctx.restore();
}

const PAINTERS = {
  'aurora-express': paintAurora,
  'sunken-bell-tower': paintBellTower,
  'floating-bakery-isles': paintBakery,
  'crystal-greenhouse': paintGreenhouse,
  'sky-pirate-dock': paintPirate,
  'volcano-onsen': paintOnsen,
  'library-of-tides': paintLibrary,
};

// Draw one panel. ctx must already be translated to the panel origin and
// clipped to the panel rect. variant 1 applies the active differences.
export function paintScene(ctx, scene, variant, t, activeIds) {
  const alt = (id) => variant === 1 && activeIds.has(id);
  PAINTERS[scene.id](ctx, alt, t);
  // postcard sheen + inner border
  const sheen = ctx.createLinearGradient(0, 0, PW, PH);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, PW, PH);
}
