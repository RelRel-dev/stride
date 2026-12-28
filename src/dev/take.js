// One take: what a play-through asked for, what the mic heard, and how long each note took.
// Plain data in, plain data out. Nothing here runs unless dev saving is switched on.
import { pack } from './fft.js';

const MAX_ATTACKS = 1500;
const MAX_FFTS = 300; // about 150 KB a take
const FFT_AFTER = 170; // ms after the strike, so the FFT's window holds the note rather than what came before
const r3 = (n) => Math.round(n * 10000) / 10000;

export class Take {
  constructor(info, at = performance.now()) {
    this.info = info;
    this.at = at;
    this.startedAt = new Date().toISOString();
    this.notes = [];
    this.attacks = [];
    this.open = null;
    this.lastOnset = at;
  }

  ms(t) { return Math.round(t - this.at); }

  // Wait mode: a note starts glowing.
  ask(note, t = performance.now()) { this.open = { ...note, asked: this.ms(t), wrong: [] }; }

  wrong(label, t) { this.open?.wrong.push({ heard: label, ms: this.ms(t) - this.open.asked }); }
  // Chords: which of the wanted notes have been caught so far.
  got(labels) { if (this.open) this.open.got = labels; }
  hint() { if (this.open) this.open.hint = true; }

  // how: ok, skipped or off. by: which check caught it (expected = "is that note in there?", pitch = "what note is this?").
  close(how, { t = performance.now(), onset = 0, by, level } = {}) {
    const n = this.open;
    if (!n) return;
    this.open = null;
    n.result = how;
    n.ms = this.ms(t) - n.asked;
    if (how === 'ok') {
      if (this.ms(onset) >= n.asked) n.lag = Math.round(t - onset); // strike to accepted
      n.by = by;
      n.level = r3(level);
    }
    this.notes.push(n);
  }

  // Flow mode: judged as the music passes. off is ms early (-) or late (+).
  judged(note, result, off, by) { this.notes.push({ ...note, result, off: off === undefined ? undefined : Math.round(off), by }); }

  // Every strike the mic noticed, with what it made of it over the next quarter second.
  frame(f, noteIndex, label) {
    if (f.muted) return;
    if (f.onset > this.lastOnset) {
      this.lastOnset = f.onset;
      if (this.attacks.length < MAX_ATTACKS) this.attacks.push({ t: this.ms(f.onset), note: noteIndex, level: 0, pitch: null, strongest: null });
    }
    const a = this.attacks[this.attacks.length - 1];
    if (!a || f.onset !== this.lastOnset || f.t - f.onset > 250 || a.t !== this.ms(f.onset)) return;
    a.level = Math.max(a.level, r3(f.rms));
    a.gate = r3(f.gate);
    if (f.midi != null) a.pitch = label(f.midi);
    if (f.picks?.length) a.strongest = label(f.picks[0]);
    if (f.db && !a.fft && f.t - f.onset >= FFT_AFTER && this.attacks.length <= MAX_FFTS) {
      a.fft = pack(f.db, f.binHz);
      this.fft ||= { bin_hz: f.binHz, size: 2 * f.db.length, window: 'Blackman', ms_after_strike: FFT_AFTER };
    }
  }

  finish({ finished, score = null, wrongs = 0 }) {
    if (this.open) this.close('unplayed');
    if (!this.notes.some((n) => n.result !== 'unplayed') && !this.attacks.length) return null;
    const { song, title, mode, ...rest } = this.info;
    return {
      client_id: crypto.randomUUID(), started_at: this.startedAt, song, title, mode, finished, score,
      detail: { ...rest, wrongs, seconds: Math.round((performance.now() - this.at) / 1000), fft: this.fft, notes: this.notes, attacks: this.attacks },
    };
  }
}
