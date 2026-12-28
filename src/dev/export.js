// Export: one picture of all the graphs, plus spreadsheets that open in Excel, MATLAB or Python.
import { LIGHT, esc, fftChart, lagChart, nameOf, pitchChart, speedChart, strikesWithFft, telling, wantAt } from './charts.js';
import { unpack } from './fft.js';
import { lineUp, strideReport } from './report.js';

const cell = (v) => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (rows) => '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');

export function roomText(room) {
  if (!room) return 'Setup not recorded';
  return [room.piano, `volume ${room.volume} of 10`, `surround ${room.surround ? 'on' : 'off'}`, `iPad ${room.ipad.orientation}, near ${room.ipad.near_key}, ${room.ipad.depth}, tilted ${room.ipad.tilt_deg}°`].filter(Boolean).join(' · ');
}
export const runText = (d) => [d.method, d.learning === undefined ? '' : `learning ${d.learning ? 'on' : 'off'}`, d.ghost_check === undefined ? '' : `ghost block ${d.ghost_check ? 'on' : 'off'}`].filter(Boolean).join(' · ');
export function headline(row, keys) {
  const r = strideReport(row, keys), k = r.against_real_keys, real = typeof k === 'object' ? k : null;
  return [
    ['Notes counted', `${r.notes_right} of ${r.notes_total}`],
    ['Wrong notes', row.mode === 'flow' ? '–' : r.wrong_notes ?? 0],
    ['Usual time to count a note', r.typical_mic_lag_ms === undefined ? '–' : `${r.typical_mic_lag_ms} ms`],
    ['Strikes the mic named right', real ? `${real.mic_named_a_right_key} of ${real.strikes}` : 'No key recording'],
  ];
}

export function notesCsv(row) {
  return csv([['order', 'bar', 'wanted', 'result', 'ms_to_play', 'ms_strike_to_counted', 'ms_late', 'caught_by', 'wrong_notes_heard', 'chord_notes_caught', 'hint'],
    ...row.detail.notes.map((n, i) => [i + 1, n.bar, n.want.join(' '), n.result, n.ms, n.lag, n.off, n.by, n.wrong?.map((w) => w.heard).join(' '), n.got?.join(' '), n.hint ? 'yes' : ''])]);
}
export function strikesCsv(row, keys) {
  const strikes = keys.length ? lineUp(row, keys) : null, of = (i) => strikes?.find((s) => s.attack === i);
  return csv([['strike', 'seconds', 'bar', 'wanted', 'key_pressed', 'key_force_0_127', 'mic_pitch', 'mic_strongest', 'mic_level'],
    ...row.detail.attacks.map((a, i) => [i + 1, a.t / 1000, wantAt(row, a)?.bar, wantAt(row, a)?.want.join(' '), of(i)?.keys.map((k) => nameOf(k.midi)).join(' '), of(i) && Math.max(...of(i).keys.map((k) => k.vel)), a.pitch, a.strongest, a.level]),
    ...(strikes || []).filter((s) => s.attack < 0).map((s) => ['not heard', Math.round(s.t) / 1000, '', '', s.keys.map((k) => nameOf(k.midi)).join(' '), Math.max(...s.keys.map((k) => k.vel)), '', '', ''])]);
}
export function fftCsv(row) {
  const all = strikesWithFft(row), cols = all.map((a) => unpack(a.fft)), bin = row.detail.fft.bin_hz;
  return csv([['hz', ...all.map((a) => `strike ${a.i + 1} (${wantAt(row, a)?.want.join(' ') || 'none'}) dB`)], ...cols[0].map((_, i) => [(i * bin).toFixed(2), ...cols.map((c) => c[i])])]);
}

export function sheet(row, keys) {
  const P = LIGHT, W = 940;
  let y = 20, s = '';
  const put = (t, x, dy, size, fill, weight = 400) => { s += `<text x="${x}" y="${y + dy}" font-size="${size}" fill="${fill}" font-weight="${weight}">${esc(t)}</text>`; };
  const place = (c, x) => { s += `<g transform="translate(${x} ${y})">${c.body}</g>`; };
  put(row.title, 40, 34, 28, P.ink, 600);
  put(`${new Date(row.started_at).toLocaleString()} · ${row.mode} mode${row.finished ? '' : ' · stopped early'}`, 40, 60, 15, P.ink2);
  put(roomText(row.detail.room), 40, 82, 15, P.ink2);
  put(runText(row.detail), 40, 104, 15, P.ink2);
  y += 126;
  headline(row, keys).forEach(([k, v], i) => { put(k, 40 + i * 222, 14, 13, P.ink2); put(v, 40 + i * 222, 42, 22, P.ink, 600); });
  y += 64;
  for (const c of [pitchChart(P, row, keys), speedChart(P, row), lagChart(P, row)]) if (c) { place(c, 20); y += c.h + 8; }
  const picks = row.detail.fft ? telling(row) : [];
  if (picks.length) {
    put('FFTs of the strikes most worth a look', 40, 26, 18, P.ink, 600);
    put('Missed, wrong or slow notes first. Dashed lines are the wanted notes. Every strike is in the FFT spreadsheet.', 40, 48, 14, P.ink2);
    y += 60;
    picks.forEach((a, i) => { place(fftChart(P, row, a, { w: 440, h: 230 }), 20 + (i % 2) * 460); if (i % 2 || i === picks.length - 1) y += 238; });
  }
  y += 16;
  return { w: W, h: y, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" viewBox="0 0 ${W} ${y}" font-family="${P.font}"><rect width="${W}" height="${y}" fill="${P.bg}"/>${s}</svg>` };
}

async function picture(row, keys) {
  const { w, h, svg } = sheet(row, keys), img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: w * 2, height: h * 2 }), g = c.getContext('2d');
  g.scale(2, 2);
  g.drawImage(img, 0, 0, w, h);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}

export async function makeFiles(row, keys) {
  const base = `Stride ${row.title.replace(/[^\p{L}\p{N} ._-]/gu, '')} take ${row.id}`, sheetFile = (name, body) => new File([body], `${base} ${name}.csv`, { type: 'text/csv' });
  const files = [new File([await picture(row, keys)], `${base} graphs.png`, { type: 'image/png' }), sheetFile('notes', notesCsv(row)), sheetFile('strikes', strikesCsv(row, keys))];
  if (strikesWithFft(row).length) files.push(sheetFile('FFT', fftCsv(row)));
  return files;
}
// iPad and phone get the share sheet; a laptop gets downloads. False means it needs one more tap.
export async function giveFiles(files) {
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files })) {
    try { await navigator.share({ files }); return true; } catch (e) { if (e.name === 'AbortError') return true; if (e.name === 'NotAllowedError') return false; }
  }
  for (const f of files) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    await new Promise((r) => setTimeout(r, 350));
  }
  return true;
}
