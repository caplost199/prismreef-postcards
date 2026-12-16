// Saved progress: scene unlocks, stars, best scores, One Breath badges and
// Daily Postcard stamps, all in localStorage. Pure data + tiny helpers;
// the run itself lives in main.js.

const KEY = 'prismreef-postcards-v1';

export function loadProgress(sceneCount) {
  const fresh = {
    unlocked: 1,
    stars: Array(sceneCount).fill(0),
    best: Array(sceneCount).fill(0),
    oneBreath: Array(sceneCount).fill(false),
    dailyDone: {}, // dateCode -> score
    endlessBest: 0,
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh;
    const data = JSON.parse(raw);
    return {
      unlocked: Math.min(sceneCount, Math.max(1, data.unlocked | 0 || 1)),
      stars: fresh.stars.map((_, i) => data.stars?.[i] | 0),
      best: fresh.best.map((_, i) => data.best?.[i] | 0),
      oneBreath: fresh.oneBreath.map((_, i) => !!data.oneBreath?.[i]),
      dailyDone: data.dailyDone && typeof data.dailyDone === 'object' ? data.dailyDone : {},
      endlessBest: data.endlessBest | 0,
    };
  } catch {
    return fresh;
  }
}

export function saveProgress(progress) {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* private mode */ }
}

// 1-3 stars: finishing earns one; speed, accuracy and frugal hints earn more.
export function starsFor({ timeLeft, timeTotal, wrong, hintsUsed, oneBreath }) {
  let score = 1;
  const pace = timeTotal > 0 ? timeLeft / timeTotal : 0;
  if (pace > 0.28 && wrong <= 2) score += 1;
  if (pace > 0.45 && wrong === 0 && hintsUsed === 0) score += 1;
  if (oneBreath && score < 3) score = Math.min(3, score + 1);
  return Math.min(3, score);
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
