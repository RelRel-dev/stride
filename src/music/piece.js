// Turns compact song text into timed slices and a horizontal layout for the staff.
//
// Voice text: tokens separated by spaces.
//   E4q   note (w h q e s, optional "." for dotted)
//   [C3 E3 G3]h   chord
//   rq    rest
//   :3 or :5,3,1  fingering (bottom → top)
//   ^ / _ before the duration forces treble / bass staff  e.g. [B3 D4 F#4]^h
//   @Cmaj7  chord symbol at this point
//   |     bar line (ignored; bars come from the time signature)
import { parseNote, keySig, keyAcc, pc } from './theory.js';

const DUR = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 0.125 };
const TOKEN = /^(\[([^\]]+)\]|r|[A-G](?:#{1,2}|b{1,2})?-?\d)(\^|_)?([whqest])(\.)?(?::([\d,]+))?$/;

export function parseVoice(text, voice) {
  const events = [];
  const syms = [];
  let t = 0;
  for (const tok of (text || '').match(/\[[^\]]*\]\S*|\S+/g) || []) {
    if (!tok || tok === '|') continue;
    if (tok[0] === '@') { syms.push({ t, sym: tok.slice(1) }); continue; }
    const m = TOKEN.exec(tok);
    if (!m) throw new Error(`Bad token "${tok}"`);
    const dur = DUR[m[4]] * (m[5] ? 1.5 : 1);
    const rest = m[1] === 'r';
    const notes = rest ? [] : (m[2] ? m[2].trim().split(/\s+/) : [m[1]]).map(parseNote).sort((a, b) => a.step - b.step);
    const fingers = m[6] ? m[6].split(',').map(Number) : null;
    events.push({
      t, dur, rest, notes, fingers, voice, kind: m[4], dotted: !!m[5],
      staff: m[3] === '^' ? 't' : m[3] === '_' ? 'b' : voice === 'rh' ? 't' : 'b',
    });
    t += dur;
  }
  return { events, syms, length: t };
}

const EPS = 1e-6;
const BEAT_W = 54;
const MIN_GAP = 34;

export function buildPiece(def) {
  const time = def.time || [4, 4];
  const barLen = (time[0] * 4) / time[1];
  const pickup = def.pickup || 0;
  const rh = parseVoice(def.rh, 'rh');
  const lh = parseVoice(def.lh, 'lh');
  const length = Math.max(rh.length, lh.length);
  const staves = def.staves || (def.lh && def.rh ? 'grand' : def.lh ? 'bass' : 'treble');

  const map = new Map();
  const get = (t) => {
    const k = Math.round(t * 1000);
    if (!map.has(k)) map.set(k, { t, rh: null, lh: null, sym: null });
    return map.get(k);
  };
  for (const e of rh.events) get(e.t).rh = e;
  for (const e of lh.events) get(e.t).lh = e;
  for (const s of [...rh.syms, ...lh.syms]) get(s.t).sym = s.sym;
  const slices = [...map.values()].sort((a, b) => a.t - b.t).filter((s) => s.rh || s.lh);

  // Bar lines
  const bars = [];
  for (let b = pickup > 0 ? pickup : barLen; b < length - EPS; b += barLen) bars.push(b);

  // Accidentals per measure, per staff
  const sig = keySig(def.key);
  let barI = 0;
  let memory = { t: {}, b: {} };
  for (const s of slices) {
    while (barI < bars.length && s.t >= bars[barI] - EPS) { barI++; memory = { t: {}, b: {} }; }
    for (const ev of [s.rh, s.lh]) {
      if (!ev || ev.rest) continue;
      const mem = memory[ev.staff];
      ev.show = ev.notes.map((n) => {
        const cur = n.step in mem ? mem[n.step] : keyAcc(sig, n.L);
        if (cur === n.acc) return null;
        mem[n.step] = n.acc;
        return n.acc;
      });
    }
  }

  // Horizontal layout
  let x = 26;
  let prev = null;
  let bi = 0;
  const barX = [];
  for (const s of slices) {
    if (prev) {
      let gap = Math.max(MIN_GAP, (s.t - prev.t) * BEAT_W * (def.spacing || 1));
      const hasAcc = [s.rh, s.lh].some((e) => e?.show?.some((a) => a !== null));
      if (hasAcc) gap += 10;
      let crossed = false;
      while (bi < bars.length && bars[bi] <= s.t + EPS) { crossed = true; bi++; }
      if (crossed) { gap += 18; barX.push(x + gap / 2 - (hasAcc ? 7 : 0)); }
      x += gap;
    }
    s.x = x;
    prev = s;
  }
  const width = x + 70;
  slices.forEach((s, i) => (s.i = i));

  return {
    ...def, time, barLen, pickup, staves, slices, barX, width, length,
    endX: x + 40,
    tempo: def.tempo || 80,
    syms: [...rh.syms, ...lh.syms].map((s) => s.sym),
  };
}

// What the mic should listen for at a slice, given which hand you're reading.
export function targetFor(slice, listen) {
  const pick = (e) => (e && !e.rest ? e.notes : []);
  let notes = listen === 'rh' ? pick(slice.rh) : listen === 'lh' ? pick(slice.lh) : [...pick(slice.rh), ...pick(slice.lh)];
  if (!notes.length) return null;
  // ignore tied-over chord tones that repeat from a held note? keep simple: all notes count
  const midis = notes.map((n) => n.midi);
  const pcs = [...new Set(midis.map(pc))];
  return { notes, midis, pcs, chord: pcs.length > 1, top: notes[notes.length - 1] };
}

// Map song time (beats) to x by interpolating between slices.
export function xAt(piece, t) {
  const s = piece.slices;
  if (!s.length) return 0;
  if (t <= s[0].t) return s[0].x + (t - s[0].t) * BEAT_W;
  for (let i = 1; i < s.length; i++) {
    if (t < s[i].t) {
      const a = s[i - 1], b = s[i];
      return a.x + ((t - a.t) / (b.t - a.t)) * (b.x - a.x);
    }
  }
  const last = s[s.length - 1];
  return last.x + (t - last.t) * BEAT_W;
}
