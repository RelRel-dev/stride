// How the room was set up for a take: piano, iPad position, volume and surround. Kept on this device.
import { setRoom } from '../audio/ears.js';
import { midiLabel } from '../music/theory.js';

const KEY = 'stride.dev.setup';
// First and last key of the usual keyboard sizes.
export const SIZES = { 88: [21, 108], 76: [28, 103], 61: [36, 96] };
// Body width in cm. 61 is Rel's Casio CT-S1 (93 x 25.8 cm); the others are typical.
export const WIDTH_CM = { 88: 130, 76: 114, 61: 93 };
const START = { piano: 'Casio CT-S1', keys: 61, x: 50, y: 40, tilt: 70, upright: false, volume: 5, surround: false, set: false };
const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const whites = (keys) => { const [a, b] = SIZES[keys]; return Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((m) => !isBlack(m)); };
export const blackAfter = (m) => isBlack(m + 1);

export function getSetup() { try { return { ...START, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return START; } }
// Each setup teaches the mic separately. Small nudges still count as the same one.
export function pickRoom(s = getSetup()) {
  setRoom(s.set ? [s.piano.trim(), s.keys, Math.round(s.x / 10), Math.round(s.y / 15), Math.round(s.tilt / 10), s.upright, s.volume, s.surround].join('|') : 'home');
}
export function saveSetup(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

export const nearKey = ({ x, keys }) => { const w = whites(keys); return midiLabel(w[Math.min(w.length - 1, Math.floor((x / 100) * w.length))]); };
// y is where the iPad's bottom edge rests: 0 is the back of the piano, 100 is his side.
export const depth = (y) => (y < 20 ? 'at the back' : y < 45 ? 'behind the keys' : y < 60 ? 'at the top of the keys' : 'over the keys');

// The iPad's own reading of its angle: 0 is flat on its back, 90 is standing straight up.
export const tiltFrom = (beta, gamma) => {
  const r = Math.PI / 180;
  return Math.round(Math.min(90, Math.acos(Math.cos(beta * r) * Math.cos(gamma * r)) / r));
};
export const canMeasure = () => typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && navigator.maxTouchPoints > 0;
export async function measureTilt() {
  const ask = window.DeviceOrientationEvent.requestPermission;
  if (ask && (await ask.call(window.DeviceOrientationEvent)) !== 'granted') throw new Error('blocked');
  return new Promise((resolve, reject) => {
    const seen = [];
    const end = () => { window.removeEventListener('deviceorientation', hear); clearTimeout(timer); };
    const hear = (e) => {
      if (e.beta === null || e.gamma === null) return;
      seen.push(tiltFrom(e.beta, e.gamma));
      if (seen.length === 15) { end(); resolve(seen.sort((a, b) => a - b)[7]); }
    };
    const timer = setTimeout(() => { end(); reject(new Error('no reading')); }, 2500);
    window.addEventListener('deviceorientation', hear);
  });
}

// What a take is stamped with. Null until he has set it, so a guess never looks like a measurement.
export function setupStamp(s = getSetup()) {
  if (!s.set) return null;
  return { piano: s.piano.trim() || undefined, keys: s.keys, ipad: { across_pct: s.x, bottom_edge_front_to_back_pct: s.y, tilt_deg: s.tilt, tilt_measured: !!s.measured, near_key: nearKey(s), depth: depth(s.y), orientation: s.upright ? 'vertical' : 'horizontal' }, volume: s.volume, surround: s.surround };
}
