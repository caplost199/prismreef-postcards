// Synthesised Web Audio: no audio files, no network. A tiny plucked-postcard
// palette — finds chime up a pentatonic ladder with the combo, Fever Rush
// gets a rising arpeggio, wrong clicks thud, the last ten seconds tick.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const LADDER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

export const sfx = {
  find(combo) {
    const base = LADDER[Math.min(combo, LADDER.length - 1)];
    tone(base, 0.28, 'triangle', 0.16);
    tone(base * 2, 0.2, 'sine', 0.07, 0.04);
  },
  wrong() { tone(160, 0.22, 'sawtooth', 0.08, 0, 90); },
  hint() { tone(987.77, 0.3, 'sine', 0.1); tone(1318.5, 0.35, 'sine', 0.08, 0.09); },
  fever() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) =>
      tone(f, 0.32, 'triangle', 0.14, i * 0.07));
  },
  feverEnd() { tone(880, 0.25, 'triangle', 0.08, 0, 587.33); },
  tick() { tone(1200, 0.06, 'square', 0.035); },
  clear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, i * 0.12));
    tone(1567.98, 0.7, 'sine', 0.1, 0.5);
  },
  fail() { tone(392, 0.4, 'triangle', 0.12); tone(311, 0.55, 'triangle', 0.12, 0.22, 233); },
  click() { tone(740, 0.07, 'triangle', 0.06); },
  unlock() { tone(659.25, 0.2, 'triangle', 0.1); tone(987.77, 0.3, 'triangle', 0.1, 0.1); },
};
