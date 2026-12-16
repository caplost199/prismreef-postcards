// Prismreef Postcards — layout constants and palette.
// The canvas is 1280x720. A chunky postcard HUD band sits on top; the two
// panels below it are the twin postcards. All scene painters draw in panel
// space (604x560), so a difference coordinate means the same thing on both
// panels and the magnifier can mirror exactly.

export const W = 1280;
export const H = 720;
export const HUD_H = 92;
export const PANEL_Y = 106;
export const PANEL_W = 604;
export const PANEL_H = 592;
export const PANEL_LX = 24;
export const PANEL_RX = W - 24 - PANEL_W; // 652

export const RULES = {
  wrongPenaltySec: 5,
  comboWindowSec: 8,       // chain finds inside this window to raise combo
  comboMax: 5,             // x2 .. x5
  feverStreak: 3,          // fast finds in a row that ignite Fever Rush
  feverFastSec: 4,         // each of those finds must land this fast
  feverDurationSec: 10,    // double-score window once ignited
  hintsPerScene: 3,
  hintCooldownSec: 8,
  hintPulseSec: 2.2,
  baseFindPoints: 100,
  lensZoom: 2,
  lensRadius: 80,
};

export const INK = '#1b1035';
export const PAPER = '#fff6e3';
export const GOLD = '#ffc93c';
export const CORAL = '#ff5d73';
export const MINT = '#2ee6a8';
export const SKY = '#4cc9f0';
export const GRAPE = '#7b2ff7';

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", system-ui, sans-serif';

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
