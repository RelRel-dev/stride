// Turns a saved Stride play-through into something worth talking about.
// The same file is in both repos: src/lib/stride.js in Rel OS and src/dev/report.js in Stride. Change both.
export const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : undefined; };
export const pitchClass = (label) => {
  const m = /^([A-G])([#♯x𝄪b♭𝄫]*)/u.exec(label || '');
  if (!m) return null;
  const up = { '#': 1, '♯': 1, x: 2, '𝄪': 2, b: -1, '♭': -1, '𝄫': -2 };
  return (({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[m[1]] + [...m[2]].reduce((n, c) => n + up[c], 0) + 12) % 12;
};

export function strideSummary(row) {
  const d = row.detail || {}, notes = d.notes || [];
  return {
    id: row.id, title: row.title, mode: row.mode, started: row.started_at, finished: row.finished, score: row.score, seconds: d.seconds,
    notes_right: notes.filter((n) => n.result === 'ok').length, notes_total: notes.length, wrong_notes: d.wrongs, room: d.room || 'not set',
  };
}

// Lines the mic's log up with the keys really pressed. The two devices' clocks differ a little, so the shift that
// makes the most strikes agree is found first. Lags are therefore relative: a slow one is slower than his usual.
// Gives back each real strike on the take's own clock, with the mic's strike it matches (or -1).
export function lineUp(row, keyRows) {
  const base = Date.parse(row.started_at), d = row.detail || {}, attacks = d.attacks || [];
  const presses = keyRows.flatMap((k) => (k.detail?.presses || []).map((p) => ({ pc: p.midi % 12, key: p.key, midi: p.midi, vel: p.vel, t: Date.parse(k.started_at) + p.t - base }))).sort((a, b) => a.t - b.t);
  const shifts = [];
  for (const a of attacks) for (const p of presses) if (Math.abs(a.t - p.t) < 3000 && [a.pitch, a.strongest].some((x) => pitchClass(x) === p.pc)) shifts.push(a.t - p.t);
  shifts.sort((a, b) => a - b);
  let best = [];
  for (let i = 0, j = 0; i < shifts.length; i++) { while (shifts[i] - shifts[j] > 150) j++; if (i - j + 1 > best.length) best = shifts.slice(j, i + 1); }
  let shift = best.length >= 3 ? middle(best) : null;
  // The test note played before a diagnostic run settles it, even if the mic then heard very little right.
  if (d.sync) {
    const at = d.sync.at - base, agree = (by) => attacks.filter((a) => presses.some((p) => Math.abs(p.t + by - a.t) < 150)).length;
    const tries = presses.filter((p) => Math.abs(p.t - at) < 5000).map((p) => ({ by: at - p.t, score: agree(at - p.t) + (pitchClass(d.sync.heard) === p.pc ? 2 : 0) })).sort((a, b) => b.score - a.score);
    if (tries.length && (shift === null || Math.abs(tries[0].by - shift) > 300)) shift = tries[0].score >= agree(shift ?? 1e9) ? tries[0].by : shift;
  }
  if (shift === null) return null;
  const end = (d.seconds ?? 0) * 1000 + 500;
  const strikes = [];
  for (const p of presses.map((x) => ({ ...x, t: x.t + shift })).filter((x) => x.t > -200 && x.t < end)) {
    const last = strikes[strikes.length - 1];
    if (last && p.t - last.t < 80) last.keys.push(p); else strikes.push({ t: p.t, keys: [p] });
  }
  const used = new Set();
  for (const s of strikes) {
    const near = attacks.map((a, i) => ({ a, i })).filter(({ a, i }) => !used.has(i) && a.t > s.t - 150 && a.t < s.t + 350).sort((x, y) => Math.abs(x.a.t - s.t) - Math.abs(y.a.t - s.t))[0];
    s.attack = near ? near.i : -1;
    if (near) used.add(near.i);
  }
  return strikes;
}

export function againstKeys(row, keyRows) {
  const strikes = lineUp(row, keyRows), attacks = row.detail?.attacks || [], notes = row.detail?.notes || [];
  if (!strikes) return null;
  const misheard = [], unheard = [];
  let right = 0;
  for (const s of strikes) {
    const name = s.keys.map((k) => k.key).join(' '), force = Math.max(...s.keys.map((k) => k.vel)), a = attacks[s.attack];
    if (!a) { unheard.push({ pressed: name, force }); continue; }
    const heard = [a.pitch, a.strongest].filter(Boolean);
    if (heard.some((h) => s.keys.some((k) => k.pc === pitchClass(h)))) right++;
    else misheard.push({ pressed: name, force, mic_heard: [...new Set(heard)].join(' or ') || 'a sound, no pitch' });
  }
  const lags = [], invented = [];
  if (row.mode === 'wait') for (const n of notes.filter((x) => x.result === 'ok')) {
    const wants = new Set(n.want.map(pitchClass)), done = n.asked + n.ms;
    const seen = new Map();
    for (const s of strikes) if (s.t > n.asked - 150 && s.t < done + 50) for (const k of s.keys) if (wants.has(k.pc) && !seen.has(k.pc)) seen.set(k.pc, s.t);
    const spot = { bar: n.bar, want: n.want.join(' ') };
    if (seen.size < wants.size) invented.push(spot); else lags.push({ ...spot, ms: Math.max(0, Math.round(done - Math.max(...seen.values()))) });
  }
  const usual = middle(lags.map((l) => l.ms));
  return {
    strikes: strikes.length, mic_named_a_right_key: right, misheard: misheard.slice(0, 20), misheard_count: misheard.length, never_heard: unheard.slice(0, 20), never_heard_count: unheard.length,
    counted_but_not_pressed: invented, usual_ms_key_to_counted: usual, slow_to_count: lags.filter((l) => l.ms > usual * 1.8 && l.ms > usual + 150).sort((a, b) => b.ms - a.ms).slice(0, 8),
  };
}

export function strideReport(row, keyRows = []) {
  const d = row.detail || {}, notes = d.notes || [], attacks = d.attacks || [];
  const ok = notes.filter((n) => n.result === 'ok'), typical = middle(ok.map((n) => n.ms).filter(Number.isFinite));
  const spot = (n) => ({ bar: n.bar, want: n.want.join(' ') });
  // Strikes that came before the one that counted, where the mic did hear the right note: the mic's fault, not his.
  const late = notes.map((n) => {
    if (row.mode !== 'wait') return null;
    const wants = n.want.map(pitchClass), end = n.asked + n.ms - (n.lag ?? 0);
    const early = attacks.filter((a) => a.note === n.i && a.t >= n.asked && a.t < end - 60);
    const right = early.filter((a) => wants.includes(pitchClass(a.pitch)) || wants.includes(pitchClass(a.strongest))).length;
    return n.want.length === 1 && right ? { ...spot(n), right_strikes_not_counted: right } : null;
  }).filter(Boolean);
  const caught = { expected_note_check: ok.filter((n) => n.by === 'expected').length, plain_pitch_backup: ok.filter((n) => n.by === 'pitch').length };
  return {
    ...strideSummary(row),
    setup: { method: d.method, learning: d.learning, ghost_check: d.ghost_check, went_easier_on: d.lifts && Object.keys(d.lifts).length ? d.lifts : undefined, hand: d.hand, tempo: d.tempo, settings: d.settings, mic: d.mic, device: d.device },
    typical_ms_per_note: typical,
    typical_mic_lag_ms: middle(ok.map((n) => n.lag).filter(Number.isFinite)),
    caught_by: caught,
    slowest: ok.filter((n) => n.ms > (typical || 0) * 1.5).sort((a, b) => b.ms - a.ms).slice(0, 6).map((n) => ({ ...spot(n), ms: n.ms, hint: n.hint })),
    wrong: notes.filter((n) => n.wrong?.length).map((n) => ({ ...spot(n), heard: n.wrong.map((w) => w.heard) })),
    not_played: notes.filter((n) => ['skipped', 'off', 'missed', 'unplayed'].includes(n.result)).map((n) => ({ ...spot(n), result: n.result, ...(n.want.length > 1 && row.mode === 'wait' && { mic_caught: n.got?.join(' ') || 'none of it' }) })),
    timing: row.mode === 'flow' ? ok.map((n) => ({ ...spot(n), ms_late: n.off })) : undefined,
    mic_may_have_missed: late,
    against_real_keys: keyRows.length ? againstKeys(row, keyRows) ?? 'Key presses were recorded, but they could not be lined up with this play-through.' : 'No key recording for this one.',
  };
}
