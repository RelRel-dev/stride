// The Results graphs, as plain SVG text so the page and the exported picture draw exactly the same thing.
import { lineUp, middle, pitchClass } from './report.js';
import { unpack } from './fft.js';

export const DARK = { bg: '#342922', ink: '#efe3cf', ink2: '#bba98f', grid: '#4a3c32', a: '#5b9bd5', b: '#c98a2e', mute: '#8d7d69', font: "'Figtree Variable', system-ui, sans-serif" };
export const LIGHT = { bg: '#fcfaf6', ink: '#2a201b', ink2: '#6b5b4b', grid: '#e4dccf', a: '#2d6cb0', b: '#b4561f', mute: '#a39684', font: 'Helvetica, Arial, sans-serif' };
const W = 900, L = 64, R = 20;
const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const nameOf = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
export function midiOf(label) {
  const p = pitchClass(label), o = /-?\d+$/.exec(label || '');
  if (p === null || !o) return null;
  const guess = p + 12 * (+o[0] + 1); // C♭4 and B♯3 sit across the octave line from their letter
  return guess + (label[0] === 'C' && p > 9 ? -12 : label[0] === 'B' && p < 2 ? 12 : 0);
}
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

const text = (P, x, y, s, { size = 14, fill = P.ink2, at = 'start', weight = 400 } = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" text-anchor="${at}" font-weight="${weight}">${esc(s)}</text>`;
const rule = (P, x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${P.grid}"/>`;
const tip = (s) => ` data-tip="${esc(s)}"`;
const nice = (max, steps = 4) => { const raw = max / steps, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw); };
const secs = (ms) => (ms / 1000).toFixed(ms < 9950 ? 1 : 0);
export const wrap = (P, h, body, label, w = W) => ({ w, h, body, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="${esc(P.font)}" role="img" aria-label="${esc(label)}"><rect width="${w}" height="${h}" fill="${P.bg}"/>${body}</svg>` });

// Pressed (or asked for) against heard. A dot inside its ring means the mic got it right.
export function pitchChart(P, row, keyRows) {
  const d = row.detail, attacks = d.attacks || [], strikes = keyRows.length ? lineUp(row, keyRows) : null;
  const rings = strikes ? strikes.flatMap((s) => s.keys.map((k) => ({ t: s.t, m: k.midi })))
    : (d.notes || []).filter((n) => Number.isFinite(n.asked)).flatMap((n) => n.want.map((w) => ({ t: n.result === 'ok' ? n.asked + n.ms - (n.lag ?? 0) : n.asked, m: midiOf(w) })));
  const dots = attacks.map((a) => ({ t: a.t, m: midiOf(a.pitch) ?? midiOf(a.strongest) }));
  const all = [...rings, ...dots].filter((p) => p.m !== null);
  const lo = Math.min(...all.map((p) => p.m), 60) - 2, hi = Math.max(...all.map((p) => p.m), 67) + 2, end = Math.max(1000, ...all.map((p) => p.t), (d.seconds || 0) * 1000);
  const H = 340, T = 74, B = H - 40, x = (t) => L + (Math.max(0, t) / end) * (W - L - R - 8) + 4, y = (m) => B - ((m - lo) / (hi - lo)) * (B - T);
  const first = strikes ? 'Key you pressed' : 'Note Stride asked for';
  let s = text(P, 20, 28, strikes ? 'What you pressed and what the mic heard' : 'What Stride asked for and what the mic heard', { size: 18, fill: P.ink, weight: 600 });
  s += `<circle cx="27" cy="48" r="6" fill="none" stroke="${P.a}" stroke-width="2"/>${text(P, 40, 53, first)}<circle cx="${70 + first.length * 7.2}" cy="48" r="4" fill="${P.b}"/>${text(P, 80 + first.length * 7.2, 53, 'Note the mic heard, one per strike. Inside a ring means it got it right.')}`;
  for (let m = Math.ceil(lo); m <= hi; m++) if (m % 12 === 0 || (hi - lo < 30 && m % 12 === 7)) s += rule(P, L, y(m), W - R, y(m)) + text(P, L - 10, y(m) + 5, nameOf(m), { at: 'end' });
  const step = Math.max(1, nice(end / 1000, 8));
  for (let t = 0; t * 1000 <= end; t += step) s += text(P, x(t * 1000), H - 14, `${+t.toFixed(1)} s`, { at: 'middle' });
  s += rings.filter((p) => p.m !== null).map((p) => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.m).toFixed(1)}" r="7" fill="${P.bg}" fill-opacity="0.01" stroke="${P.a}" stroke-width="2"${tip(`${nameOf(p.m)} ${strikes ? 'pressed' : 'asked for'} at ${secs(p.t)} s`)}/>`).join('');
  s += dots.map((p) => p.m === null ? `<path d="M${x(p.t) - 4} ${B - 4} l8 8 m0 -8 l-8 8" stroke="${P.b}" stroke-width="2"${tip(`A strike with no clear note at ${secs(p.t)} s`)}/>` : `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.m).toFixed(1)}" r="4" fill="${P.b}"${tip(`Mic heard ${nameOf(p.m)} at ${secs(p.t)} s`)}/>`).join('');
  if (dots.some((p) => p.m === null)) s += text(P, W - R, 53, '× no clear note', { at: 'end' });
  return wrap(P, H, s, 'Notes over time');
}

function bars(P, row, { title, sub, value, unit, note }) {
  const all = (row.detail.notes || []).map((n, i) => ({ n, i, v: value(n) })), got = all.filter((b) => Number.isFinite(b.v));
  if (!got.length) return null;
  const H = 260, T = 78, B = H - 42, max = Math.max(...got.map((b) => Math.abs(b.v)), 1), neg = got.some((b) => b.v < 0), st = nice(max * 1.08, neg ? 2 : 3), top = Math.max(st, Math.ceil(max / st) * st);
  const slot = (W - L - R) / all.length, w = Math.min(24, Math.max(1.5, slot - 2)), y = (v) => neg ? (T + B) / 2 - (v / top) * ((B - T) / 2) : B - (v / top) * (B - T);
  let s = text(P, 20, 28, title, { size: 18, fill: P.ink, weight: 600 }) + text(P, 20, 53, sub);
  for (let v = neg ? -top : 0; v <= top + 0.001; v += st) s += rule(P, L, y(v), W - R, y(v)) + text(P, L - 10, y(v) + 5, Math.round(v).toLocaleString('en-US').replace('-', '−'), { at: 'end' });
  const mid = middle(got.map((b) => b.v)), peak = got.reduce((a, b) => (Math.abs(b.v) > Math.abs(a.v) ? b : a));
  let bar = null;
  s += all.map(({ n, i, v }) => {
    const cx = L + slot * (i + 0.5);
    let out = '';
    if (n.bar !== bar && (bar === null || n.bar % Math.ceil(30 / Math.max(1, slot * 4)) === 0)) out += text(P, cx, H - 16, n.bar, { at: 'middle' });
    bar = n.bar;
    if (!Number.isFinite(v)) return `${out}<path d="M${cx - 4} ${y(0) - 11} l8 8 m0 -8 l-8 8" stroke="${P.mute}" stroke-width="2"${tip(`Bar ${n.bar}, ${n.want.join(' ')}: ${n.result === 'ok' ? 'not measured' : n.result}`)}/>`;
    const y0 = y(0), y1 = y(v), r = Math.min(4, w / 2, Math.abs(y1 - y0)), k = v < 0 ? -1 : 1;
    return `${out}<path d="M${(cx - w / 2).toFixed(1)} ${y0.toFixed(1)} V${(y1 + r * k).toFixed(1)} Q${(cx - w / 2).toFixed(1)} ${y1.toFixed(1)} ${(cx - w / 2 + r).toFixed(1)} ${y1.toFixed(1)} H${(cx + w / 2 - r).toFixed(1)} Q${(cx + w / 2).toFixed(1)} ${y1.toFixed(1)} ${(cx + w / 2).toFixed(1)} ${(y1 + r * k).toFixed(1)} V${y0.toFixed(1)} Z" fill="${P.a}"${tip(`Bar ${n.bar}, ${n.want.join(' ')}: ${Math.round(v).toLocaleString('en-US')} ${unit}${note ? note(n) : ''}`)}/>`;
  }).join('');
  s += `<line x1="${L}" x2="${W - R}" y1="${y(mid)}" y2="${y(mid)}" stroke="${P.ink2}" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  s += text(P, W - R, 53, `Dashed line: usual, ${Math.round(mid).toLocaleString('en-US')} ${unit}`, { at: 'end' });
  const half = peak.n.want.join(' ').length * 4.2, px = Math.min(W - R - half, Math.max(L + half, L + slot * (peak.i + 0.5)));
  s += text(P, px, y(peak.v) + (peak.v < 0 ? 17 : -7), peak.n.want.join(' '), { at: 'middle', fill: P.ink });
  s += text(P, 20, H - 16, 'Bar');
  return wrap(P, H, s, title);
}
export const speedChart = (P, row) => row.mode === 'flow'
  ? bars(P, row, { title: 'Your timing, note by note', sub: 'Milliseconds late (up) or early (down). × was missed.', unit: 'ms', value: (n) => (n.result === 'ok' ? n.off : NaN) })
  : bars(P, row, { title: 'How long each note took', sub: 'Milliseconds from the note glowing to Stride moving on. × was never counted.', unit: 'ms', value: (n) => (n.result === 'ok' ? n.ms : NaN), note: (n) => (n.wrong?.length ? `, after ${n.wrong.map((w) => w.heard).join(', ')}` : '') });
export const lagChart = (P, row) => bars(P, row, { title: 'How long the mic took to be sure', sub: 'Milliseconds from hearing the strike to counting it', unit: 'ms', value: (n) => (n.result === 'ok' ? n.lag : NaN), note: (n) => (n.by === 'pitch' ? ', caught by the backup' : '') });

// One strike's FFT, with a line where each wanted note should be.
export const strikesWithFft = (row) => (row.detail.attacks || []).map((a, i) => ({ ...a, i })).filter((a) => a.fft);
export const wantAt = (row, a) => (row.detail.notes || []).find((n) => n.i === a.note);
export function fftChart(P, row, a, { w = W, h = 330 } = {}) {
  const bin = row.detail.fft.bin_hz, db = unpack(a.fft), F0 = 55, F1 = 2100, small = w < 600;
  const T = small ? 66 : 92, B = h - 40, x = (f) => L + (Math.log(f / F0) / Math.log(F1 / F0)) * (w - L - R);
  const top = Math.min(0, Math.ceil((Math.max(...db) + 6) / 20) * 20), low = top - 80, y = (v) => B - ((Math.max(low, v) - low) / (top - low)) * (B - T);
  const n = wantAt(row, a), want = (n?.want || []).map((l) => ({ l, m: midiOf(l) })).filter((k) => k.m !== null).sort((p, q) => p.m - q.m);
  let s = text(P, 20, 26, small ? `${n ? `Bar ${n.bar}: ` : ''}${want.map((k) => k.l).join(' ') || 'Strike'} at ${secs(a.t)} s` : 'FFT of this strike', { size: small ? 15 : 18, fill: P.ink, weight: 600 });
  if (!small) s += text(P, 20, 51, `${n ? `Bar ${n.bar}, ` : ''}${secs(a.t)} s in. Dashed lines are the wanted notes. The mic said ${a.pitch || a.strongest || 'nothing clear'}.`);
  for (let v = low; v <= top; v += 20) s += rule(P, L, y(v), w - R, y(v)) + text(P, L - 10, y(v) + 5, `${v} dB`.replace('-', '−'), { at: 'end', size: 13 });
  for (const f of [65, 125, 250, 500, 1000, 2000]) s += text(P, x(f), h - 14, f < 1000 ? `${f}` : `${f / 1000}k`, { at: 'middle', size: 13 });
  s += text(P, w - R, 26, 'Hz, log scale', { at: 'end', size: 13 });
  let last = -99, lift = 0;
  s += want.map((k) => { const cx = x(hz(k.m)); lift = cx - last < 30 ? (lift + 1) % 2 : 0; last = cx; return `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${T - 4}" y2="${B}" stroke="${P.ink2}" stroke-width="1.5" stroke-dasharray="6 4"/>${text(P, cx, T - 9 - lift * 14, k.l, { at: 'middle', fill: P.ink, size: 13 })}`; }).join('');
  let path = '';
  for (let i = Math.ceil(F0 / bin); i < db.length && i * bin <= F1; i++) path += `${path ? 'L' : 'M'}${x(i * bin).toFixed(1)} ${y(db[i]).toFixed(1)}`;
  s += `<path d="${path}" fill="none" stroke="${P.b}" stroke-width="2" stroke-linejoin="round"/>`;
  const out = wrap(P, h, s, 'Frequency spectrum of one strike', w);
  out.read = (px) => { // what's under the pointer: the strongest bin close by
    const f = F0 * (F1 / F0) ** ((px - L) / (w - L - R)), c = Math.round(f / bin);
    if (f < F0 || f > F1) return null;
    let i = c;
    for (let j = Math.max(1, c - 2); j <= c + 2 && j < db.length; j++) if (db[j] > (db[i] ?? -999)) i = j;
    return `${Math.round(i * bin)} Hz, near ${nameOf(Math.round(69 + 12 * Math.log2((i * bin) / 440)))}: ${Math.round(db[i])} dB`;
  };
  return out;
}

// The strikes most worth a look: around notes that were missed, wrong or slow.
export function telling(row, most = 6) {
  const all = strikesWithFft(row), ok = (row.detail.notes || []).filter((n) => n.result === 'ok'), usual = middle(ok.map((n) => n.ms).filter(Number.isFinite)) || 0;
  const bad = new Map((row.detail.notes || []).map((n) => [n.i, n.result !== 'ok' ? 3 : n.wrong?.length ? 2 : n.ms > usual * 1.5 ? 1 : 0]));
  const seen = new Set();
  return [...all].sort((a, b) => (bad.get(b.note) || 0) - (bad.get(a.note) || 0) || a.t - b.t).filter((a) => !seen.has(a.note) && seen.add(a.note)).slice(0, most).sort((a, b) => a.t - b.t);
}
