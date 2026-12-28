// Stride's ears learn the room. Some keys always reach the mic weaker than others (the speaker, the stand, where the
// iPad sits), so each time a note is counted Stride remembers how strong that key came through, and goes easier on
// the constantly weak ones when it's waiting for them (weakButReal in striker.js). Only a few numbers per key, kept on this device. Nothing is sent anywhere.
import { switches } from './switches.js';

const KEY = 'stride.ears';
const ENOUGH = 4;       // times a key must be heard before it can be lifted
const KEYS_ENOUGH = 5;  // and how many keys must be known before "weak" means anything
const SLOWEST = 0.1;    // after ten or so, old notes fade, so it keeps up if things move
const MOST = 8;         // dB: enough to help, not enough to turn overtones into notes
const SHARE = 0.75;     // lift most of the gap, not all of it

let rooms = {};
let room = 'home';
try { rooms = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode */ }
let gains = null;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(rooms)); } catch { /* ignore */ } };
const here = () => (rooms[room] ||= {});
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

// A different iPad spot, tilt, volume or surround is a different room, with its own lessons.
export function setRoom(name = 'home') {
  if (name === room) return;
  room = name;
  gains = null;
  const names = Object.keys(rooms);
  if (names.length > 8) { delete rooms[names.find((n) => n !== room && n !== 'home')]; keep(); }
}

// strength is what the mic heard, before any lift, so a lift can never feed itself.
export function learn(midi, strength) {
  if (!(strength > 0) || !switches().learning) return; // off means off: nothing learned, nothing used
  const db = 20 * Math.log10(strength), k = (here()[midi] ||= { n: 0, db: 0 });
  k.n++;
  k.db = +(k.db + (db - k.db) * Math.max(1 / k.n, SLOWEST)).toFixed(2);
  gains = null;
  keep();
}

// The lift for every key in dB, only for keys that keep coming through weak.
export function lifts() {
  const known = Object.entries(here()).filter(([, k]) => k.n >= ENOUGH), out = {};
  if (known.length < KEYS_ENOUGH) return out;
  const usual = middle(known.map(([, k]) => k.db));
  for (const [m, k] of known) { const lift = Math.min(MOST, (usual - k.db) * SHARE); if (lift >= 1) out[m] = +lift.toFixed(1); }
  return out;
}
const NONE = new Float32Array(101).fill(1);
export function gainTable() {
  if (!switches().learning) return NONE;
  if (!gains) { gains = new Float32Array(101).fill(1); for (const [m, db] of Object.entries(lifts())) if (m <= 100) gains[m] = 10 ** (db / 20); }
  return gains;
}
export const heardCount = () => Object.values(here()).reduce((n, k) => n + k.n, 0);
export function forget() { delete rooms[room]; gains = null; keep(); }
