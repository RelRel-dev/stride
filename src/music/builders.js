// Generates practice pieces: warm-ups, arpeggios, chord drills, progressions, techniques.
import { parseNote, shift, spell, chordNotes, parseChordSym, chordFingers, roman, Q, pc, placeAbove, mk, NAT, scale } from './theory.js';
import { buildPiece } from './piece.js';

const tok = (n) => spell(n) + n.oct;
const chordTok = (notes, dur, fingers) => (notes.length === 1 ? tok(notes[0]) : `[${notes.map(tok).join(' ')}]`) + dur + (fingers ? ':' + fingers.join(',') : '');
const isBlack = (n) => [1, 3, 6, 8, 10].includes(pc(n.midi));

// Stack chord tones upward starting with the given bottom note.
function stack(tones, bottomMin) {
  const out = [];
  let floor = bottomMin;
  for (const t of tones) {
    const n = placeAbove(t.L, t.acc, floor);
    out.push(n);
    floor = n.midi + 1;
  }
  return out;
}
// Root-position chord with root at/above min.
export function rootVoicing(rootName, qid, min = 60) {
  return stack(chordNotes(parseNote(rootName + '4'), qid), min);
}
const invert = (notes) => [...notes.slice(1), shift(notes[0], 7, 12)];

/* ---------- arpeggios ---------- */
function arpFingers(tones, hand, octaves) {
  const root = tones[0];
  const mixed = isBlack(root) && tones.some((t) => !isBlack(t));
  if (hand === 'rh') {
    if (octaves === 1) return mixed ? [2, 1, 2, 4] : [1, 2, 3, 5];
    return mixed ? [2, 1, 2, 4, 1, 2, 4] : [1, 2, 3, 1, 2, 3, 5];
  }
  const thirdBlack = isBlack(tones[1]);
  if (octaves === 1) return mixed ? [4, 2, 1, 4] : thirdBlack ? [5, 3, 2, 1] : [5, 4, 2, 1];
  return mixed ? [4, 2, 1, 4, 2, 1, 4] : thirdBlack ? [5, 3, 2, 1, 3, 2, 1] : [5, 4, 2, 1, 4, 2, 1];
}

export function arpeggioPiece(key, hand = 'rh', octaves = 1) {
  const tq = key.mode === 'minor' ? 'min' : 'maj';
  const t0 = parseNote(key.tonic + '4');
  let startMin;
  if (hand === 'rh') startMin = octaves === 1 ? 60 : pc(t0.midi) >= 7 ? 55 : 60;
  else startMin = octaves === 1 ? (pc(t0.midi) <= 4 ? 48 : 41) : 36;
  const base = stack(chordNotes(t0, tq), startMin);
  const up = [];
  for (let o = 0; o < octaves; o++) for (const n of base) up.push(shift(n, 7 * o, 12 * o));
  up.push(shift(base[0], 7 * octaves, 12 * octaves));
  const f = arpFingers(base, hand, octaves);
  const fDown = hand === 'rh' ? [...f].reverse() : [...f].reverse();
  const seq = [...up, ...up.slice(0, -1).reverse()];
  const fing = [...f, ...fDown.slice(1)];
  const total = seq.length;
  const pad = (4 - (total % 4)) % 4;
  const voice = seq.map((n, i) => tok(n) + 'q:' + fing[i]).join(' ') + (pad ? ' ' + Array(pad).fill('rq').join(' ') : '');
  const name = `${key.tonic}${key.mode === 'minor' ? 'm' : ''}`;
  return buildPiece({
    id: `arp:${name}-${hand}-${octaves}`,
    title: `${pretty2(key.tonic)} ${key.mode} arpeggio`,
    sub: `${hand === 'rh' ? 'Right' : 'Left'} hand · ${octaves} octave${octaves > 1 ? 's' : ''} up and down`,
    key, time: [4, 4], tempo: 72,
    [hand]: `@${name} ` + voice,
    listen: hand,
    staves: hand === 'rh' ? 'treble' : 'bass',
  });
}
const pretty2 = (s) => s.replace('#', '♯').replace('b', '♭');

/* ---------- chord drills ---------- */
export function chordPiece(rootName, qid, hand = 'rh') {
  const root = hand === 'rh' ? rootVoicing(rootName, qid, 60) : rootVoicing(rootName, qid, 48);
  const notes = root.length > 4 && hand === 'lh' ? root.slice(0, 4) : root;
  const f = hand === 'rh' ? chordFingers(notes, 'rh') : chordFingers(notes, 'lh');
  const sym = rootName + Q[qid].sym;
  const n = notes.length;
  // bar 1–2: arpeggio up, then down
  const durs = n <= 4 ? 'q' : 'e';
  let v = `@${sym} ` + notes.map((x, i) => tok(x) + durs + ':' + f[i]).join(' ');
  const upBeats = n <= 4 ? n : n * 0.5;
  if (upBeats < 4) v += ' ' + (4 - upBeats === 1 ? 'rq' : 4 - upBeats === 2 ? 'rh' : 'rh.');
  v += ' | ' + chordTok(notes, 'w', f);
  // inversions
  let inv = notes;
  const invCount = Math.min(n - 1, 3);
  for (let k = 1; k <= invCount; k++) {
    inv = invert(inv);
    const top = inv[inv.length - 1];
    if (hand === 'rh' && top.midi > 84) inv = inv.map((x) => shift(x, -7, -12));
    const bassName = spell(inv[0]);
    v += ` | @${sym}/${bassName} ` + chordTok(inv, 'w', chordFingers(inv, hand));
  }
  v += ` | @${sym} ` + chordTok(notes, 'w', f);
  return buildPiece({
    id: `chord:${rootName}${qid}-${hand}`,
    title: `${pretty2(rootName)}${pretty2(Q[qid].sym)} chord`,
    sub: 'Broken up, then together, then every inversion',
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 70,
    [hand]: v, listen: hand, staves: hand === 'rh' ? 'treble' : 'bass',
  });
}

/* ---------- warm-up before a song ---------- */
export function warmupPiece(song, built) {
  const key = song.key;
  const tq = key.mode === 'minor' ? 'min' : 'maj';
  const base = stack(chordNotes(parseNote(key.tonic + '4'), tq), 60);
  const up = [...base, shift(base[0], 7, 12)];
  const f = arpFingers(base, 'rh', 1);
  let v = `@${key.tonic}${key.mode === 'minor' ? 'm' : ''} ` + up.map((n, i) => tok(n) + 'q:' + f[i]).join(' ');
  v += ' | ' + [...up].reverse().slice(1).map((n, i) => tok(n) + 'q:' + [...f].reverse()[i + 1]).join(' ') + ' rq';
  const seen = new Set();
  for (const s of built.syms) {
    const c = parseChordSym(s);
    if (!c) continue;
    const id = c.root + c.qid;
    if (seen.has(id)) continue;
    seen.add(id);
    let notes = rootVoicing(c.root, c.qid, 60);
    if (notes.length > 4) notes = notes.slice(0, 4);
    const fg = chordFingers(notes, 'rh');
    const sym = c.root + Q[c.qid].sym;
    let arp = notes.map((x, i) => tok(x) + 'q:' + fg[i]).join(' ');
    if (notes.length === 3) arp += ' rq';
    v += ` | @${sym} ${arp} | ${chordTok(notes, 'w', fg)}`;
  }
  return buildPiece({
    id: `warm:${song.id}`,
    title: `Warm-up · ${song.title}`,
    sub: `The ${key.mode === 'minor' ? 'minor' : 'major'} arpeggio of the key, then every chord in the song`,
    key, time: [4, 4], tempo: 72, rh: v, listen: 'rh', staves: 'treble',
  });
}

/* ---------- progressions ---------- */
export const PROGRESSIONS = [
  { id: 'amen', name: 'The Amen', style: 'Gospel', rn: ['I', 'IV/1', 'I', 'iv/1', 'I'], note: 'IV to I over a held bass note: the sound of a hymn ending. The minor iv near the end is pure church.' },
  { id: 'church145', name: 'Church 1-4-5', style: 'Gospel', rn: ['I', 'IV', 'I', 'V7', 'I'], note: 'The backbone of hymns and old soul. Watch the three chords sit side by side on the circle.' },
  { id: 'passing', name: 'Gospel passing chords', style: 'Gospel', rn: ['I', 'I7', 'IV', '#iv°7', 'I/5', 'VI7', 'ii7', 'V7', 'I'], note: 'The classic run: I, I7 pulling to IV, a diminished chord sneaking up, then 6-2-5-1 home.' },
  { id: 'circle', name: '3-6-2-5-1 walk', style: 'Jazz', rn: ['iii7', 'VI7', 'ii7', 'V7', 'Imaj7'], note: 'Every chord is a fifth from the next, so it walks straight around the circle. Old standards from the ’30s live on this.' },
  { id: 'ballad', name: 'Sixties soul ballad', style: 'Soul', rn: ['I', 'vi', 'IV', 'V'], time: [6, 8], note: 'Slow 6/8 with that big church feel. The progression under a thousand soul ballads.' },
  { id: 'slide', name: 'Seventies soul slide', style: 'Soul', rn: ['IVmaj7', 'iii7', 'ii7', 'Imaj7'], note: 'Stepping down by scale, all 7th chords. Warm, mellow, very Rhodes.' },
  { id: 'sunday', name: 'Neo-soul Sunday', style: 'Soul', rn: ['ii9', 'V7sus4', 'Imaj9', 'vi9'], note: 'Ninths and a suspended dominant. Soft, floaty and unresolved in the best way.' },
  { id: 'turnaround', name: 'Jazz turnaround', style: 'Jazz', rn: ['Imaj7', 'vi7', 'ii7', 'V7'], note: 'The loop at the end of every standard, getting you back to the top.' },
  { id: 'blues', name: '12-bar blues', style: 'Swing', rn: ['I7', 'IV7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'], note: 'Twelve bars, three chords, all dominant 7ths. Great for stride left hand too.' },
];

function voiceLead(chords) {
  let prev = null;
  return chords.map((c) => {
    let tones = chordNotes(parseNote(c.root + '4'), c.qid);
    if (tones.length >= 4) tones = tones.slice(1); // left hand has the root
    const cands = tones.map((_, r) => {
      const rot = [...tones.slice(r), ...tones.slice(0, r)];
      const out = [];
      for (const start of [57, 60, 64]) out.push(stack(rot, start));
      return out;
    }).flat().filter((v) => v[0].midi >= 57 && v[v.length - 1].midi <= 81);
    if (!cands.length) cands.push(stack(tones, 60));
    let best = cands[0];
    let bestD = Infinity;
    for (const v of cands) {
      const mean = v.reduce((a, n) => a + n.midi, 0) / v.length;
      const d = (prev ? v.reduce((a, n, i) => a + Math.abs(n.midi - (prev[i] ?? prev[prev.length - 1]).midi), 0) : 0) + Math.abs(mean - 65) * 0.8 + v.slice(1).filter((n, i) => n.midi - v[i].midi === 1).length * 9;
      if (d < bestD) { bestD = d; best = v; }
    }
    prev = best;
    return best;
  });
}

// Chord-chart songs: bars of chord symbols, voiced with smooth voice leading.
export function changesPiece(song) {
  const time = song.time || [4, 4];
  const barLen = (time[0] * 4) / time[1];
  const flat = [];
  for (const bar of song.changes) for (const sym of bar) flat.push({ sym, beats: barLen / bar.length });
  const chords = flat.map((c) => ({ ...parseChordSym(c.sym), sym: c.sym }));
  const voicings = voiceLead(chords);
  const durOf = (b) => ({ 4: 'w', 3: 'h.', 2: 'h', 1: 'q' }[b]);
  const rh = [], lh = [];
  let acc = 0;
  flat.forEach((c, i) => {
    const d = durOf(c.beats);
    const bar = acc > 0 && Math.abs(acc % barLen) < 1e-6 ? '| ' : '';
    rh.push(bar + chordTok(voicings[i], d, chordFingers(voicings[i], 'rh')));
    const b = parseNote((chords[i].bass || chords[i].root) + '4');
    lh.push(bar + `@${c.sym} ${tok(placeAbove(b.L, b.acc, 40))}${d}:5`);
    acc += c.beats;
  });
  return buildPiece({ ...song, id: 'song:' + song.id, rh: rh.join(' '), lh: lh.join(' '), listen: 'rh', staves: 'grand' });
}

export function progressionChords(prog, tonic) {
  return prog.rn.map((r) => roman(r, tonic));
}

export function progressionPiece(prog, tonic) {
  const chords = progressionChords(prog, tonic);
  const time = prog.time || [4, 4];
  const barLen = (time[0] * 4) / time[1];
  const dur = barLen === 4 ? 'w' : barLen === 3 ? 'h.' : barLen === 2 ? 'h' : 'q';
  const voicings = voiceLead(chords);
  const rh = voicings.map((v) => chordTok(v, dur, chordFingers(v, 'rh'))).join(' | ');
  const lh = chords.map((c) => {
    const b = parseNote((c.bass || c.root) + '4');
    const n = placeAbove(b.L, b.acc, 40);
    return `@${c.sym} ${tok(n)}${dur}:5`;
  }).join(' | ');
  return buildPiece({
    id: `prog:${prog.id}-${tonic}`,
    title: prog.name, sub: `${prog.style} · key of ${pretty2(tonic)}`,
    key: { tonic, mode: 'major' }, time, tempo: prog.time ? 60 : 66,
    rh, lh, listen: 'rh', staves: 'grand', numerals: prog.rn,
  });
}

/* ---------- techniques ---------- */
export const TECHNIQUES = [
  {
    id: 'thumb', name: 'Thumb crossing', what: 'Scales',
    tip: 'Going up, the thumb tucks under finger 3 to land on F. Coming down, finger 3 crosses over the thumb. Keep your wrist level and let the thumb travel, not the elbow.',
    piece: { key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 76, rh: 'C4q:1 D4q:2 E4q:3 F4q:1 | G4q:2 A4q:3 B4q:4 C5q:5 | B4q:4 A4q:3 G4q:2 F4q:1 | E4q:3 D4q:2 C4h:1', listen: 'rh' },
  },
  {
    id: 'inversions', name: 'Chord inversions', what: 'Voice leading',
    tip: 'An inversion is the same chord with a different note on the bottom. Moving C to F/C to C to G/B, your hand barely moves: that’s voice leading, and it’s how pianists play smooth.',
    piece: { key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 66, rh: '@C [C4 E4 G4]h:1,3,5 @C/E [E4 G4 C5]h:1,2,5 | @C/G [G4 C5 E5]h:1,3,5 @C [C5 E5 G5]h:1,3,5 | @C [C4 E4 G4]h:1,3,5 @F/C [C4 F4 A4]h:1,3,5 | @C [C4 E4 G4]h:1,3,5 @G/B [B3 D4 G4]h:1,2,5 | @C [C4 E4 G4]w:1,3,5', listen: 'rh' },
  },
  {
    id: 'stride', name: 'Stride left hand', what: 'Swing',
    tip: 'Bass note on beats 1 and 3, chord on 2 and 4. Your eyes jump between the bottom of the bass staff and the middle, so look ahead. Pinky on the bass, thumb on top of the chord.',
    piece: { key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 72, lh: '@C C3q:5 [E3 G3 C4]q:3,2,1 G2q:5 [E3 G3 C4]q | @F F2q:5 [F3 A3 C4]q:3,2,1 C3q:5 [F3 A3 C4]q | @G7 G2q:5 [F3 G3 B3]q:3,2,1 D3q:5 [F3 G3 B3]q | @C C3q:5 [E3 G3 C4]q:3,2,1 G2q:5 [E3 G3 C4]q', listen: 'lh' },
  },
  {
    id: 'walkup', name: 'Gospel walk-up', what: 'Gospel',
    tip: 'The bass climbs step by step into the next chord: C, D, E, then land on F. Then a diminished chord on F♯ pulls you up to C over G. Read the bass staff as a line, not separate notes.',
    piece: { key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 70, rh: '@C [E4 G4 C5]w:1,2,5 | @F [F4 A4 C5]h:1,3,5 @F#dim7 [F#4 A4 C5]h:1,3,5 | @C/G [G4 C5 E5]h:1,3,5 @A7 [G4 C#5 E5]h:1,3,5 | @Dm7 [F4 A4 C5]h:1,3,5 @G7 [F4 G4 B4]h:1,2,4 | @C [E4 G4 C5]w:1,2,5', lh: 'C3q:5 C3q D3q:4 E3q:3 | F2h:5 F#2h:4 | G2h:3 A2h:2 | D3h G2h | C3w', listen: 'lh' },
  },
  {
    id: 'slide', name: 'The gospel slide', what: 'Gospel',
    tip: 'A quick grace note a half step below, slid up into the real note: D♯ into E, G♯ into A. Same finger, slide off the black key. The mic listens for both notes.',
    piece: { key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 66, rh: 'D#4s:2 E4e.:2 G4q:4 D#4s:2 E4e.:2 C5q:5 | G#4s:2 A4e.:2 C5q:4 G#4s:2 A4e.:2 F4q:1 | D#4s:2 E4e.:2 G4q:4 D#4s:2 E4e.:2 C5q:5 | E4w:2', lh: '@C [C3 G3]w:5,1 | @F [F2 C3]w:5,1 | @C [C3 G3]w | [C3 G3]w', listen: 'rh' },
  },
  {
    id: 'amen', name: 'The Amen cadence', what: 'Gospel',
    tip: 'F over C, back to C: the “A-men” at the end of a hymn. The last one borrows a minor iv (F minor), that sweet sad gospel colour. Only one or two fingers move each time.',
    piece: { key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 60, rh: '@C [C4 E4 G4]w:1,3,5 | @F/C [C4 F4 A4]h:1,3,5 @C [C4 E4 G4]h:1,3,5 | @F/C [C4 F4 A4]h @C [C4 E4 G4]h | @Fm/C [C4 F4 Ab4]h:1,3,5 @C [C4 E4 G4]h', lh: 'C3w:5 | C3w | C3w | C3w', listen: 'rh' },
  },
  {
    id: 'pedal', name: 'Reading pedal marks', what: 'Reading only',
    tip: 'The mic can’t hear your foot, so this one is just for reading. “Ped.” means press the sustain pedal, the star (✱) means let it up. Newer music draws a bracket line under the staff: down where it starts, a little notch where you lift and press again (on each chord change), up where it ends. Rule of thumb: change the pedal right after each new chord, never before.',
    piece: null,
  },
];

export function techniquePiece(t) {
  return buildPiece({ id: `tech:${t.id}`, title: t.name, sub: t.what, ...t.piece });
}

/* ---------- flashcards ---------- */
export function notePool({ clef = 'both', ledger = false, accidentals = false }) {
  const ranges = [];
  if (clef !== 'bass') ranges.push(['t', ledger ? 26 : 29, ledger ? 42 : 39]);
  if (clef !== 'treble') ranges.push(['b', ledger ? 14 : 17, ledger ? 30 : 27]);
  const out = [];
  for (const [staff, lo, hi] of ranges) {
    for (let st = lo; st <= hi; st++) {
      const L = st % 7, oct = Math.floor(st / 7);
      const accs = accidentals ? [0, 1, -1] : [0];
      for (const a of accs) {
        if (a === 1 && (L === 2 || L === 6)) continue; // skip E#, B#
        if (a === -1 && (L === 3 || L === 0)) continue; // skip Fb, Cb
        const n = mk(L, a, oct);
        out.push({ id: staff + ':' + tok(n), staff, note: n });
      }
    }
  }
  return out;
}

export { tok, NAT, scale };
