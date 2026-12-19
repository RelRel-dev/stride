// Decides when the notes you're waiting for have been struck.
//
// Instead of asking "what single note is this?" (which trips on octaves, quiet notes and chords),
// it watches each wanted pitch on its own: a note counts when its strength jumps up sharply
// (a fresh strike, not one still ringing) and the spectrum agrees it's really a sounding note,
// not just an overtone of something else.
import { pc } from '../music/theory.js';

const HIST = 12; // ~300 ms of frames to measure a rise against

export class Striker {
  constructor() { this.reset([]); }

  reset(midis, { strict = false, prevPcs = new Set(), at = performance.now() } = {}) {
    this.midis = midis;
    this.pcs = [...new Set(midis.map(pc))];
    this.chord = this.pcs.length > 1;
    this.strict = strict;
    this.prev = prevPcs;
    this.at = at;
    this.hist = Object.fromEntries(this.pcs.map((p) => [p, []]));
    this.rising = {};
    this.struck = new Set();
  }

  level(f, p) {
    if (!f.pcSal) return 0;
    if (!this.strict) return f.pcSal[p];
    let v = 0;
    for (const m of this.midis) if (pc(m) === p) v = Math.max(v, f.sal[m] || 0, (f.sal[m + 12] || 0) * 0.8);
    return v;
  }

  // Returns true when something new got struck.
  update(f) {
    if (f.muted || f.t < this.at) return false;
    let changed = false;
    const picks = f.picks || [];
    const pickPcs = picks.map(pc);
    for (const p of this.pcs) {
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
      if (f.tonal && v > lo * 1.6 + f.peak * 0.02 && v > last * 1.12) this.rising[p] = f.t;
      // confirmed when the spectrum shows it as a real note (the main note for single notes)
      const real = this.chord ? pickPcs.includes(p) : pickPcs[0] === p || (pickPcs.includes(p) && v >= f.peak * 0.7);
      if (this.rising[p] && f.t - this.rising[p] < 260 && real && v >= f.peak * (this.chord ? 0.12 : 0.3)) { this.struck.add(p); changed = true; }
    }
    // backup: the single-pitch tracker, for a new pitch or a fresh attack
    if (f.midi != null) {
      const p = pc(f.midi);
      const okOct = !this.strict || this.midis.some((m) => m === f.midi);
      if (this.pcs.includes(p) && !this.struck.has(p) && okOct && (f.onset > this.at + 30 || !this.prev.has(p))) { this.struck.add(p); changed = true; }
    }
    return changed;
  }

  get done() { return this.pcs.length > 0 && this.pcs.every((p) => this.struck.has(p)); }
}
