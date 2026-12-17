// Name a chord from the pitch classes heard (and the lowest note, for inversions).
import { QUALITIES, INTERVAL_NAMES } from './theory.js';

export const ROOT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const RANK = { maj: 0, min: 0, 7: 1, maj7: 1, m7: 1, dim: 2, sus4: 2, sus2: 2, 6: 3, m6: 3, aug: 3, m7b5: 3, dim7: 3, '7sus4': 3, add9: 4, 9: 4, maj9: 4, m9: 4 };
const INTERVALS = ['unison', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th'];

export function identify(pcsIn, bassPc = null) {
  const pcs = [...new Set(pcsIn)];
  if (pcs.length < 2) return { kind: 'few', guesses: [] };
  if (pcs.length === 2) {
    const [a, b] = bassPc === pcs[1] ? [pcs[1], pcs[0]] : [pcs[0], pcs[1]];
    const d = (b - a + 12) % 12;
    return { kind: 'interval', text: `${ROOT_NAMES[a]} and ${ROOT_NAMES[b]}: a ${INTERVALS[d]}`, power: d === 7 ? ROOT_NAMES[a] + '5' : null, guesses: [] };
  }
  const set = new Set(pcs);
  const out = [];
  for (let r = 0; r < 12; r++) {
    for (const q of QUALITIES) {
      const tones = q.iv.map(([, s]) => (r + s) % 12);
      const tset = new Set(tones);
      if (![...set].every((p) => tset.has(p))) continue; // something played that isn't in this chord
      const missing = tones.filter((t) => !set.has(t));
      const fifth = (r + 7) % 12;
      let score;
      if (missing.length === 0) score = 100;
      else if (missing.length === 1 && missing[0] === fifth && tones.length >= 4) score = 80; // 5th often left out
      else continue;
      score -= (RANK[q.id] ?? 4) * 4;
      let bass = null;
      if (bassPc != null) {
        if (bassPc === r) score += 12;
        else { bass = ROOT_NAMES[bassPc]; score -= 2; }
      }
      const minorish = ['min', 'm7', 'm6', 'm9', 'dim', 'm7b5', 'dim7'].includes(q.id);
      const rn = minorish && (r === 1 || r === 8) ? (r === 1 ? 'C#' : 'G#') : ROOT_NAMES[r];
      out.push({ root: rn, qid: q.id, bass, score, sym: rn + q.sym + (bass ? '/' + bass : ''), name: `${rn} ${q.name.toLowerCase()}${bass ? ` over ${bass}` : ''}` });
    }
  }
  out.sort((a, b) => b.score - a.score || a.sym.length - b.sym.length);
  return { kind: out.length ? 'chord' : 'none', guesses: out.slice(0, 4) };
}

export { INTERVAL_NAMES };
