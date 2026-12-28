// The spectrum of one strike, packed small: one byte per bin in half-decibel steps, up to 2,100 Hz, as base64.
const TOP = 2100, FLOOR = -120;
export function pack(db, binHz) {
  const n = Math.min(db.length, Math.floor(TOP / binHz) + 1);
  let s = '';
  for (let i = 0; i < n; i++) s += String.fromCharCode(Math.round(Math.min(120, Math.max(0, (Number.isFinite(db[i]) ? db[i] : FLOOR) - FLOOR)) * 2));
  return btoa(s);
}
export const unpack = (text) => Array.from(atob(text), (c) => c.charCodeAt(0) / 2 + FLOOR);
