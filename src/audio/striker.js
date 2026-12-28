// Decides when the notes you're waiting for have been struck.
//
// Instead of asking "what single note is this?" (which trips on octaves, quiet notes and chords),
// it watches each wanted pitch on its own: a note counts when its strength jumps up sharply
// (a fresh strike, not one still ringing) and the spectrum agrees it's really a sounding note,
// not just an overtone of something else.
import { pc } from '../music/theory.js';
import { gainTable } from './ears.js';
import { switches } from './switches.js';

const HIST = 12; // ~300 ms of frames to measure a rise against

// Which checks may count a note. Normal play uses both; Diagnostics can run one on its own to compare them.
export const METHODS = {
  both: { name: 'Both', label: 'expected note, pitch as backup' },
  expected: { name: 'Expected note', label: 'expected note only' },
  pitch: { name: 'Pitch only', label: 'pitch only' },
};

// Any octave counts, so a wanted F♯4 is often really an F♯3. Gives the key that is sounding: the lowest octave whose own
// frequency is really there. An octave too low has only borrowed overtones and nothing of its own.
const OWN = 0.12;
export function sounding(f, midi) {
  const near = [-24, -12, 0, 12].map((o) => midi + o).filter((m) => m >= 28 && m <= 100);
  return near.find((m) => f.pr[m] >= 4 && f.own[m] >= OWN) ?? null;
}

export class Striker {
  constructor() { this.reset([]); }

  reset(midis, { strict = false, prevPcs = new Set(), ringing = new Set(), at = performance.now(), method = 'both' } = {}) {
    this.ringing = ringing; // pitches played in the last few seconds
    this.method = method;
    this.midis = midis;
    this.pcs = [...new Set(midis.map(pc))];
    this.chord = this.pcs.length > 1;
    this.strict = strict;
    this.prev = prevPcs;
    this.at = at;
    this.hist = Object.fromEntries(this.pcs.map((p) => [p, []]));
    this.rising = {};
    this.peakRms = {};
    this.yin = {};
    this.riseLo = {};
    this.struck = new Set();
    this.by = null; // which check caught the last note: expected or pitch
  }

  level(f, p) {
    if (!f.pcEx) return 0;
    if (!this.strict) return f.pcEx[p];
    let v = 0;
    for (const m of this.midis) if (pc(m) === p) v = Math.max(v, f.ex[m] || 0, (f.ex[m + 12] || 0) * 0.8);
    return v;
  }

  // A key this room makes weak (see ears.js) can be real without making the list of loudest notes. It passes on softer
  // evidence, but only here, where that very key is the one being waited for, and only with a clean peak of its own.
  // Turning weak keys up everywhere was tried on real takes and was worse: they drowned out the rest of the chord.
  weakButReal(f, p) {
    if (!this.chord || !f.pr) return false;
    const g = gainTable();
    return this.midis.some((w) => {
      if (pc(w) !== p) return false;
      const m = this.strict ? w : sounding(f, w);
      return m !== null && g[m] > 1 && f.pr[m] >= 4 && f.ex[m] * g[m] >= this.maxEx * 0.2;
    });
  }

  // Old notes swell and fade as they ring, and a swell can look like a new note. So a pitch that was played moments ago
  // only counts again once something has really been hit. On real takes every played note came with a hit, and every
  // ghost note was an old one ringing with no hit at all.
  justRinging(f, p) { return switches().ghosts && this.ringing.has(p) && !(f.onset >= this.at - 60); }

  // Returns true when something new got struck.
  update(f) {
    if (f.muted || f.t < this.at) return false;
    let changed = false;
    const picks = f.picks || [];
    const pickPcs = picks.map(pc);
    this.maxEx = f.pcEx ? Math.max(...f.pcEx) : 0;
    if (this.method !== 'pitch') for (const p of this.pcs) {
      if (this.struck.has(p)) continue;
      const v = this.level(f, p);
      const h = this.hist[p];
      const lo = h.length ? Math.min(...h) : 0;
      const last = h.length ? h[h.length - 1] : 0;
      h.push(v);
      if (h.length > HIST) h.shift();
      // first frames only learn the starting level; longer for a note that was just played and may still be swelling
      if (h.length < (this.prev.has(p) ? 7 : 3)) continue;
      // a sharp rise in this note's own strength = a fresh strike of it
      const back = h.length >= 6 ? h[h.length - 6] : lo; // ~150 ms ago (the spectrum window smears a strike over several frames)
      if (f.tonal && v > lo * 1.5 && v > back * 1.35 && v > last * 1.02 && !this.rising[p]) { this.rising[p] = f.t; this.peakRms[p] = f.rms; this.riseLo[p] = lo; }
      // confirmed when the spectrum shows it as a real note (the main note for single notes)
      const real = this.chord ? pickPcs.includes(p) : pickPcs[0] === p || (pickPcs.includes(p) && v >= this.maxEx * 0.7);
      const weak = !real && this.weakButReal(f, p);
      if (this.rising[p] && f.t - this.rising[p] > 420) delete this.rising[p];
      if (this.rising[p]) {
        // a knock or bump dies away within ~0.1 s; a piano note is still sounding
        const r = this.rising[p];
        this.peakRms[p] = Math.max(this.peakRms[p] || 0, f.rms);
        const held = f.t - r >= 110 && f.rms >= this.peakRms[p] * 0.3 && v >= (this.riseLo[p] || 0) * 1.5;
        if (held && !this.justRinging(f, p) && (weak || (real && v >= this.maxEx * (this.chord ? 0.12 : 0.3)))) { this.struck.add(p); this.by = 'expected'; changed = true; delete this.rising[p]; }
      }
    }
    if (this.method === 'expected') return changed;
    // backup: the single-pitch tracker, for a new pitch or a fresh attack. It too must still be sounding
    // ~0.1 s later, so a pitched knock on the piano case or the stand doesn't count.
    for (const p of Object.keys(this.yin).map(Number)) {
      const y = this.yin[p];
      y.pk = Math.max(y.pk, f.rms);
      if (f.t - y.t > 420 || f.rms < y.pk * 0.3) { delete this.yin[p]; continue; }
      if (f.t - y.t >= 110 && f.midi != null && pc(f.midi) === p && !this.struck.has(p) && !this.justRinging(f, p)) { this.struck.add(p); this.by = 'pitch'; changed = true; delete this.yin[p]; }
    }
    if (f.midi != null) {
      const p = pc(f.midi);
      const okOct = !this.strict || this.midis.some((m) => m === f.midi);
      // a repeat of the last note may just be that note still ringing. On its own, pitch has to accept repeats,
      // so there it needs a strike since the last note was counted.
      const fresh = !this.prev.has(p) || (this.method === 'pitch' && f.onset > this.at);
      if (this.pcs.includes(p) && !this.struck.has(p) && !this.yin[p] && okOct && fresh) this.yin[p] = { t: f.t, pk: f.rms };
    }
    return changed;
  }

  get done() { return this.pcs.length > 0 && this.pcs.every((p) => this.struck.has(p)); }
}
