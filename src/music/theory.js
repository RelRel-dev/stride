// Core music theory: spelled notes, keys, chords, roman numerals, circle of fifths.

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const NAT = [0, 2, 4, 5, 7, 9, 11];
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F

export const pc = (m) => ((m % 12) + 12) % 12;

export function mk(L, acc, oct) {
  return { L, acc, oct, step: oct * 7 + L, midi: 12 * (oct + 1) + NAT[L] + acc };
}

export function parseNote(s) {
  const m = /^([A-G])(#{1,2}|b{1,2})?(-?\d)$/.exec(s);
  if (!m) throw new Error('Bad note: ' + s);
  const acc = !m[2] ? 0 : m[2][0] === '#' ? m[2].length : -m[2].length;
  return mk(LETTERS.indexOf(m[1]), acc, +m[3]);
}

// Move a spelled note up by a number of letter steps and semitones (keeps correct spelling).
export function shift(n, steps, semis) {
  let L = n.L + steps;
  const oct = n.oct + Math.floor(L / 7);
  L = ((L % 7) + 7) % 7;
  const nat = 12 * (oct + 1) + NAT[L];
  return mk(L, n.midi + semis - nat, oct);
}

export const accAscii = (a) => (a > 0 ? '#'.repeat(a) : 'b'.repeat(-a));
export const accPretty = (a) => (a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a));
export const pretty = (s) => String(s).replace(/#/g, '♯').replace(/b/g, '♭');
export const pcName = (n) => LETTERS[n.L] + accPretty(n.acc);
export const noteLabel = (n) => pcName(n) + n.oct;
export const spell = (n) => LETTERS[n.L] + accAscii(n.acc); // ascii, no octave

export const PC_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const midiLabel = (m) => PC_NAMES[pc(m)] + (Math.floor(m / 12) - 1);

// Place a spelled pitch class (letter + accidental) at the octave nearest to a target midi.
export function placeNear(L, acc, target) {
  let best = null;
  for (let oct = 0; oct < 9; oct++) {
    const n = mk(L, acc, oct);
    if (!best || Math.abs(n.midi - target) < Math.abs(best.midi - target)) best = n;
  }
  return best;
}
// Place at the lowest octave whose midi is >= min.
export function placeAbove(L, acc, min) {
  for (let oct = 0; oct < 9; oct++) {
    const n = mk(L, acc, oct);
    if (n.midi >= min) return n;
  }
  return mk(L, acc, 8);
}

/* ---------- keys ---------- */
export const MAJOR_SIG = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7 };

export function relMajor(tonic) {
  const r = shift(parseNote(tonic + '4'), 2, 3);
  return spell(r);
}
export function relMinor(tonic) {
  const r = shift(parseNote(tonic + '4'), 5, 9);
  return spell(r);
}
export function keySig(key) {
  const t = key.mode === 'minor' ? relMajor(key.tonic) : key.tonic;
  return MAJOR_SIG[t] ?? 0;
}
export function keyAcc(sig, L) {
  if (sig > 0) return SHARP_ORDER.indexOf(L) < sig ? 1 : 0;
  if (sig < 0) return FLAT_ORDER.indexOf(L) < -sig ? -1 : 0;
  return 0;
}
// Treble staff steps for key-signature symbols (bass = minus 14).
export const SIG_STEPS = { sharp: [38, 35, 39, 36, 33, 37, 34], flat: [34, 37, 33, 36, 32, 35, 31] };
export const keyLabel = (key) => pretty(key.tonic) + (key.mode === 'minor' ? ' minor' : ' major');

const MAJ_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MIN_SCALE = [0, 2, 3, 5, 7, 8, 10];
export function scale(key) {
  const t = parseNote(key.tonic + '4');
  const S = key.mode === 'minor' ? MIN_SCALE : MAJ_SCALE;
  return S.map((s, i) => shift(t, i, s));
}

/* ---------- circle of fifths ---------- */
export const CIRCLE_MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
export const CIRCLE_MIN = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'Eb', 'Bb', 'F', 'C', 'G', 'D'];
export const circleIdx = (p) => (p * 7) % 12;
export const keyHue = (i) => (i * 30 + 24) % 360;
export const keyColor = (i, l = 70, s = 30) => `hsl(${keyHue(i)} ${s}% ${l}%)`;
export function keyCircleIdx(key) {
  const t = key.mode === 'minor' ? relMajor(key.tonic) : key.tonic;
  return circleIdx(parseNote(t + '4').midi);
}

/* ---------- chords ---------- */
const T = { maj: [[0, 0], [2, 4], [4, 7]], min: [[0, 0], [2, 3], [4, 7]], dim: [[0, 0], [2, 3], [4, 6]], sus4: [[0, 0], [3, 5], [4, 7]] };
export const QUALITIES = [
  { id: 'maj', sym: '', name: 'Major', group: 'Triads', iv: T.maj },
  { id: 'min', sym: 'm', name: 'Minor', group: 'Triads', iv: T.min },
  { id: 'dim', sym: 'dim', name: 'Diminished', group: 'Triads', iv: T.dim },
  { id: 'aug', sym: 'aug', name: 'Augmented', group: 'Triads', iv: [[0, 0], [2, 4], [4, 8]] },
  { id: 'sus2', sym: 'sus2', name: 'Suspended 2nd', group: 'Triads', iv: [[0, 0], [1, 2], [4, 7]] },
  { id: 'sus4', sym: 'sus4', name: 'Suspended 4th', group: 'Triads', iv: T.sus4 },
  { id: '7', sym: '7', name: 'Dominant 7th', group: 'Sevenths', iv: [...T.maj, [6, 10]] },
  { id: 'maj7', sym: 'maj7', name: 'Major 7th', group: 'Sevenths', iv: [...T.maj, [6, 11]] },
  { id: 'm7', sym: 'm7', name: 'Minor 7th', group: 'Sevenths', iv: [...T.min, [6, 10]] },
  { id: 'm7b5', sym: 'm7b5', name: 'Half-diminished', group: 'Sevenths', iv: [...T.dim, [6, 10]] },
  { id: 'dim7', sym: 'dim7', name: 'Diminished 7th', group: 'Sevenths', iv: [...T.dim, [6, 9]] },
  { id: '7sus4', sym: '7sus4', name: '7 sus 4', group: 'Sevenths', iv: [...T.sus4, [6, 10]] },
  { id: '6', sym: '6', name: 'Major 6th', group: 'Color', iv: [...T.maj, [5, 9]] },
  { id: 'm6', sym: 'm6', name: 'Minor 6th', group: 'Color', iv: [...T.min, [5, 9]] },
  { id: 'add9', sym: 'add9', name: 'Add 9', group: 'Color', iv: [...T.maj, [8, 14]] },
  { id: '9', sym: '9', name: 'Dominant 9th', group: 'Color', iv: [...T.maj, [6, 10], [8, 14]] },
  { id: 'maj9', sym: 'maj9', name: 'Major 9th', group: 'Color', iv: [...T.maj, [6, 11], [8, 14]] },
  { id: 'm9', sym: 'm9', name: 'Minor 9th', group: 'Color', iv: [...T.min, [6, 10], [8, 14]] },
];
export const Q = Object.fromEntries(QUALITIES.map((q) => [q.id, q]));
const SYM_ALIAS = { '°': 'dim', '°7': 'dim7', '+': 'aug', ø: 'm7b5', ø7: 'm7b5', min: 'min', M7: 'maj7', 'm7♭5': 'm7b5' };

export const INTERVAL_NAMES = {
  '0,0': 'Root', '1,2': 'Major 2nd', '2,3': 'Minor 3rd', '2,4': 'Major 3rd', '3,5': 'Perfect 4th',
  '4,6': 'Diminished 5th', '4,7': 'Perfect 5th', '4,8': 'Augmented 5th', '5,9': 'Major 6th',
  '6,9': 'Diminished 7th', '6,10': 'Minor 7th', '6,11': 'Major 7th', '8,14': 'Major 9th',
};

export function chordNotes(root, qid) {
  return Q[qid].iv.map(([s, t]) => shift(root, s, t));
}

export function parseChordSym(sym) {
  const m = /^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/.exec(sym);
  if (!m) return null;
  let qs = m[2];
  let qid = SYM_ALIAS[qs] || QUALITIES.find((q) => q.sym === qs)?.id;
  if (!qid) return null;
  return { root: m[1], qid, bass: m[3] || null };
}
export const chordSymText = (root, qid, bass) => pretty(root + Q[qid].sym + (bass ? '/' + bass : ''));

// Chord → circle position (major ring for major-ish chords, inner ring for minor-ish).
export function chordCirclePos(sym) {
  const c = parseChordSym(sym);
  if (!c) return null;
  const r = parseNote(c.root + '4').midi;
  const minor = ['min', 'm7', 'm6', 'm9', 'dim', 'm7b5', 'dim7'].includes(c.qid);
  return minor ? { idx: circleIdx(r + 3), minor: true } : { idx: circleIdx(r), minor: false };
}

// Fingerings for a stacked chord (bottom → top).
export function chordFingers(notes, hand = 'rh') {
  const n = notes.length;
  if (hand === 'rh') {
    if (n === 3) return notes[2].midi - notes[1].midi > notes[1].midi - notes[0].midi ? [1, 2, 5] : [1, 3, 5];
    if (n === 4) return [1, 2, 3, 5];
    if (n === 2) return [1, 5];
    return [1, 2, 3, 4, 5].slice(0, n);
  }
  if (n === 3) return notes[1].midi - notes[0].midi >= 5 ? [5, 2, 1] : [5, 3, 1];
  if (n === 4) return [5, 3, 2, 1];
  if (n === 2) return [5, 1];
  return [5, 4, 3, 2, 1].slice(0, n);
}

/* ---------- roman numerals ---------- */
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export function roman(rn, tonic) {
  const m = /^([b#]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)([^/]*)(?:\/(\d))?$/.exec(rn);
  if (!m) throw new Error('Bad numeral ' + rn);
  const deg = ROMAN.indexOf(m[2].toUpperCase());
  const lower = m[2] === m[2].toLowerCase();
  const suf = m[3];
  const t = parseNote(tonic + '4');
  const root = shift(t, deg, MAJ_SCALE[deg] + (m[1] === '#' ? 1 : m[1] === 'b' ? -1 : 0));
  let qid;
  if (suf.startsWith('°7')) qid = 'dim7';
  else if (suf.startsWith('°')) qid = 'dim';
  else if (suf.startsWith('ø')) qid = 'm7b5';
  else if (lower) qid = { 7: 'm7', 9: 'm9', 6: 'm6' }[suf] || 'min';
  else qid = suf === '' ? 'maj' : Q[suf] ? suf : 'maj';
  let bass = null;
  if (m[4]) {
    const d = +m[4] - 1;
    bass = spell(shift(t, d, MAJ_SCALE[d]));
  }
  const rootName = spell(root);
  return { numeral: rn, root: rootName, qid, bass, sym: rootName + Q[qid].sym + (bass ? '/' + bass : '') };
}

// Diatonic triads and 7ths for a key.
export function diatonic(key, sevenths = false) {
  const sc = scale(key);
  const majNum = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  const minNum = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];
  return sc.map((r, i) => {
    const a = sc[(i + 2) % 7], b = sc[(i + 4) % 7], c = sc[(i + 6) % 7];
    const s3 = pc(a.midi - r.midi), s5 = pc(b.midi - r.midi), s7 = pc(c.midi - r.midi);
    let qid = s3 === 4 ? (s5 === 8 ? 'aug' : 'maj') : s5 === 6 ? 'dim' : 'min';
    if (sevenths) qid = { maj: s7 === 11 ? 'maj7' : '7', min: 'm7', dim: s7 === 10 ? 'm7b5' : 'dim7', aug: 'maj7' }[qid];
    const num = (key.mode === 'minor' ? minNum : majNum)[i];
    return { root: spell(r), qid, numeral: num, sym: spell(r) + Q[qid].sym };
  });
}

// Every major/minor key that contains this chord diatonically.
export function keysContaining(rootName, qid) {
  const out = [];
  const pcs = new Set(chordNotes(parseNote(rootName + '4'), qid).map((n) => pc(n.midi)));
  for (const mode of ['major', 'minor']) {
    for (const t of mode === 'major' ? CIRCLE_MAJ : CIRCLE_MIN) {
      const key = { tonic: t, mode };
      const sc = scale(key);
      const scPcs = new Set(sc.map((n) => pc(n.midi)));
      if (![...pcs].every((p) => scPcs.has(p))) continue;
      const deg = sc.findIndex((n) => pc(n.midi) === pc(parseNote(rootName + '4').midi));
      if (deg < 0) continue;
      const d = diatonic(key, false)[deg].numeral;
      out.push({ key, numeral: d });
    }
  }
  return out;
}
