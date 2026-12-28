// Tiny localStorage-backed store (per device). Everything works if storage is unavailable.
const KEY = 'stride.v1';
let data = { settings: {}, best: {}, flash: {}, recent: null, off: {} };
try {
  const raw = localStorage.getItem(KEY);
  if (raw) data = { ...data, ...JSON.parse(raw) };
} catch { /* private mode */ }

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ignore */ } };

export const DEFAULT_SETTINGS = {
  sensitivity: 1, strictOctave: false, names: false, latency: 90, speed: 1, hand: 'rh', testMethod: 'both',
};
export const getSettings = () => ({ ...DEFAULT_SETTINGS, ...data.settings });
export function setSettings(patch) { data.settings = { ...data.settings, ...patch }; save(); }

export const getBest = (id) => data.best[id] || {};
export function recordBest(id, mode, score) {
  const cur = data.best[id] || {};
  if (!cur[mode] || score > cur[mode]) { data.best[id] = { ...cur, [mode]: score }; save(); return true; }
  return false;
}

export const flashStats = () => data.flash;
export function recordFlash(id, ok) {
  const s = data.flash[id] || { h: 0, m: 0 };
  ok ? s.h++ : s.m++;
  data.flash[id] = s;
  save();
}
export function resetStats() { data.best = {}; data.flash = {}; save(); }

// Notes the player has switched off in a piece (e.g. a melody note that looks wrong).
export const getOff = (id) => new Set((data.off || {})[id] || []);
export function setOff(id, set) { data.off = { ...(data.off || {}), [id]: [...set] }; save(); }
