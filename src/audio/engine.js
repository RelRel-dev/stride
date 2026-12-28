// Audio: one shared AudioContext, a soft Rhodes-style synth, a metronome, and the mic listener.

let ctx = null;
let master = null;
let chainIn = null;

export function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    // Rhodes-ish chain: gentle lowpass + slow tremolo
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    lp.Q.value = 0.4;
    const trem = ctx.createGain();
    trem.gain.value = 0.9;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 4.6;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 0.09;
    lfo.connect(lfoAmt).connect(trem.gain);
    lfo.start();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(lp).connect(trem).connect(ctx.destination);
    chainIn = lp;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const listeners = new Set();
let muteUntilPerf = 0;
// Keep the mic from hearing our own playback.
function muteFor(whenCtx, durSec) {
  const c = getCtx();
  const end = performance.now() + (whenCtx - c.currentTime + durSec) * 1000;
  if (end > muteUntilPerf) muteUntilPerf = end;
}

export function playNote(midi, when = 0, dur = 1, vel = 0.55) {
  const c = getCtx();
  const t = Math.max(when, c.currentTime + 0.005);
  const f = 440 * 2 ** ((midi - 69) / 12);
  const car = c.createOscillator();
  car.frequency.value = f;
  const mod = c.createOscillator();
  mod.frequency.value = f;
  const modG = c.createGain();
  modG.gain.setValueAtTime(f * 1.4 * vel, t);
  modG.gain.exponentialRampToValueAtTime(f * 0.12 + 1, t + 0.7);
  mod.connect(modG).connect(car.frequency);
  // the little "tine" bark at the start
  const tine = c.createOscillator();
  tine.frequency.value = f * 4;
  const tineG = c.createGain();
  tineG.gain.setValueAtTime(0.06 * vel, t);
  tineG.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  const amp = c.createGain();
  const lowBoost = midi < 55 ? 1.25 : 1;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(0.28 * vel * lowBoost, t + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.12 * vel * lowBoost, t + 0.4);
  amp.gain.setTargetAtTime(0.0001, t + Math.max(0.15, dur * 0.92), 0.06);
  car.connect(amp);
  tine.connect(tineG).connect(amp);
  amp.connect(master);
  const stop = t + dur + 0.6;
  for (const o of [car, mod, tine]) { o.start(t); o.stop(stop); }
  muteFor(t, dur + 0.5);
}

// Stop everything that is playing (fades out in a few ms).
export function hush() {
  if (!ctx || !master) return;
  const old = master;
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  setTimeout(() => old.disconnect(), 300);
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(chainIn);
  muteUntilPerf = performance.now() + 150;
}

export function playChord(midis, when = 0, dur = 1.4, strum = 0.012) {
  midis.forEach((m, i) => playNote(m, when + i * strum, dur, 0.45));
}

export function click(when, accent = false) {
  const c = getCtx();
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.value = accent ? 1760 : 1320;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(accent ? 0.22 : 0.13, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);
  o.connect(g).connect(c.destination);
  o.start(when);
  o.stop(when + 0.05);
  muteFor(when, 0.07);
}

/* ---------------- mic listener ---------------- */

let stream = null;
let src = null;
let timeAn = null;
let freqAn = null;
let timer = null;
let wantChroma = false;
const state = {
  rmsHist: [], floor: 0.003, lastMidi: null, stableMidi: null, stableCount: 0,
  onset: 0, onsetPeak: 0, prevRms: 0, recentMin: 1, chordHits: new Map(),
};
export const micSettings = { sensitivity: 1 }; // 0.5 … 2

export function onFrame(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function setChordMode(on) { wantChroma = on; }
export const micActive = () => !!stream;
// What the browser really gave us. Safari can ignore some of what startMic asks for.
export function micInfo() {
  const s = stream?.getAudioTracks()[0]?.getSettings?.();
  return s ? { echoCancellation: s.echoCancellation, noiseSuppression: s.noiseSuppression, autoGainControl: s.autoGainControl, sampleRate: ctx?.sampleRate } : null;
}

export async function startMic() {
  if (stream) return true;
  const c = getCtx();
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  src = c.createMediaStreamSource(stream);
  timeAn = c.createAnalyser();
  timeAn.fftSize = 2048;
  timeAn.smoothingTimeConstant = 0;
  freqAn = c.createAnalyser();
  freqAn.fftSize = 8192;
  freqAn.smoothingTimeConstant = 0;
  // cut deep rumble (table/stand thumps live mostly below the piano's lowest notes we read)
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 55;
  hp.Q.value = 0.7;
  src.connect(hp);
  hp.connect(timeAn);
  hp.connect(freqAn);
  const buf = new Float32Array(timeAn.fftSize);
  const spec = new Float32Array(freqAn.frequencyBinCount);
  state.mag = new Float32Array(freqAn.frequencyBinCount);
  timer = setInterval(() => tick(buf, spec), 30);
  return true;
}
export function stopMic() {
  clearInterval(timer);
  timer = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  state.frames = 0;
  state.salFloor = 0;
}

export function yin(buf, sr) {
  const tauMin = Math.floor(sr / 2200);
  const tauMax = Math.min(Math.floor(sr / 50), buf.length >> 1);
  const W = buf.length - tauMax;
  const d = new Float32Array(tauMax + 1);
  for (let tau = tauMin; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
    d[tau] = s;
  }
  // cumulative mean normalized difference
  let run = 0;
  const cm = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    if (tau < tauMin) { cm[tau] = 1; continue; }
    run += d[tau];
    cm[tau] = run ? (d[tau] * (tau - tauMin + 1)) / run : 1;
  }
  let tau = -1;
  for (let t = tauMin + 1; t < tauMax; t++) {
    if (cm[t] < 0.15) {
      while (t + 1 < tauMax && cm[t + 1] < cm[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  const a = cm[tau - 1], b = cm[tau], c = cm[tau + 1];
  const shiftT = (a - c) / (2 * (a - 2 * b + c) || 1);
  const f = sr / (tau + (Number.isFinite(shiftT) ? shiftT : 0));
  return { f, clarity: 1 - b };
}

// Harmonic salience: how strongly each piano key (MIDI 28..100) is sounding, from a magnitude spectrum.
const SAL_W = [1, 0.7, 0.5, 0.35, 0.28, 0.2];
function makeSalience(mag, sr, n) {
  const binHz = sr / n;
  const peakAt = (f) => {
    const b = f / binHz, w = Math.max(1, b * 0.025);
    let m = 0;
    for (let i = Math.max(0, Math.floor(b - w)); i <= Math.ceil(b + w) && i < mag.length; i++) if (mag[i] > m) m = mag[i];
    return m;
  };
  return (m) => {
    const f = 440 * 2 ** ((m - 69) / 12);
    let s = 0;
    for (let h = 1; h <= 6; h++) { if (f * h > sr / 2 - 50) break; s += peakAt(f * h) * SAL_W[h - 1]; }
    return s;
  };
}

// Analyse one spectrum: salience of every key, strongest per pitch class, and the notes actually sounding
// (picked one at a time, removing each pick's overtones so they aren't mistaken for notes).
export function analyse(specDb, sr, n, mag) {
  mag = mag || new Float32Array(specDb.length);
  for (let i = 0; i < specDb.length; i++) mag[i] = 10 ** (specDb[i] / 20);
  const salOf = makeSalience(mag, sr, n);
  const sal = new Float32Array(101);
  const pcSal = new Float32Array(12);
  let peak = 0;
  for (let m = 28; m <= 100; m++) { const v = salOf(m); sal[m] = v; if (v > pcSal[m % 12]) pcSal[m % 12] = v; if (v > peak) peak = v; }
  // iterative picks on a copy
  const work = mag.slice();
  const salW = makeSalience(work, sr, n);
  const binHz = sr / n;
  const picks = [];
  let first = 0;
  for (let iter = 0; iter < 6; iter++) {
    let best = -1, bs = 0;
    for (let m = 28; m <= 100; m++) { const v = salW(m); if (v > bs) { bs = v; best = m; } }
    if (best < 0) break;
    if (!first) first = bs;
    if (bs < first * 0.2) break;
    picks.push(best);
    const f = 440 * 2 ** ((best - 69) / 12);
    for (let h = 1; h <= 10; h++) {
      const b = (f * h) / binHz, w = Math.max(1.5, b * 0.03);
      for (let i = Math.max(0, Math.floor(b - w)); i <= Math.ceil(b + w) && i < work.length; i++) work[i] *= h === 1 ? 0.08 : h % 2 ? 0.55 : 0.3;
    }
  }
  // How "musical" a key is: each harmonic's peak against the average of the band around it
  // (about a semitone either side). A struck string gives sharp peaks; a bump or knock gives a flat smear.
  const harm = (m) => {
    const f0 = 440 * 2 ** ((m - 69) / 12);
    let ex = 0, pr = 0, wsum = 0, own = 0, most = 0;
    for (let h = 1; h <= 6; h++) {
      const f = f0 * h;
      if (f > sr / 2 - 200) break;
      const b = f / binHz, core = Math.max(1.2, b * 0.012), wide = Math.max(4, b * 0.06);
      let pk = 0, sum = 0, cnt = 0;
      for (let i = Math.max(0, Math.floor(b - wide)); i <= Math.ceil(b + wide) && i < mag.length; i++) {
        if (Math.abs(i - b) <= core) { if (mag[i] > pk) pk = mag[i]; } else { sum += mag[i]; cnt++; }
      }
      const bg = cnt ? sum / cnt : 0;
      const w = SAL_W[h - 1];
      if (h === 1) { // a hump with a dip on both sides; an average of the surroundings fails down low, where humps are wide
        const at = Math.round(b);
        let left = Infinity, right = Infinity;
        for (let i = 2; i <= 6; i++) { left = Math.min(left, mag[at - i] ?? Infinity); right = Math.min(right, mag[at + i] ?? Infinity); }
        if (pk > 2.5 * Math.max(left, right)) own = pk;
      }
      if (pk > most) most = pk;
      ex += w * Math.max(0, pk - 2.5 * bg);
      pr += w * (pk / Math.max(bg, 1e-12));
      wsum += w;
    }
    return { ex, pr: wsum ? pr / wsum : 0, own: most ? own / most : 0 };
  };
  const ex = new Float32Array(101);
  const own = new Float32Array(101); // the key's own frequency against its strongest overtone: 0 means it isn't there
  const pr = new Float32Array(101); // how sharp each key's peaks are: 1 is flat noise
  const pcEx = new Float32Array(12);
  for (let m = 28; m <= 100; m++) {
    const h = harm(m), v = h.ex;
    pr[m] = h.pr;
    own[m] = h.own;
    ex[m] = v;
    if (v > pcEx[m % 12]) pcEx[m % 12] = v;
  }
  const tone = picks.length ? harm(picks[0]).pr : 0;
  const clean = tone >= 4 ? picks.filter((m, i) => i === 0 || harm(m).pr >= 3) : [];
  return { sal, pcSal, peak, picks: clean, tone, ex, pcEx, pr, own };
}

// Kept for older callers: pitch classes of the notes sounding.
export function chordPcs(specDb, sr, n) {
  const a = analyse(specDb, sr, n);
  const out = a.picks.map((m) => m % 12);
  out.low = a.picks.length ? Math.min(...a.picks) : null;
  return out;
}

// A chord swells: its notes land up to ~50 ms apart and keep getting louder, which used to read as a second strike
// about 100 ms later. Within this window only something much louder is a new one.
const ONE_STRIKE = 150;
function strike(at, rms) {
  const since = at - state.onset;
  if (since <= 90 || (since < ONE_STRIKE && rms < state.onsetPeak * 1.8)) return;
  state.onset = at;
  state.onsetPeak = rms;
}

function tick(buf, spec) {
  const c = ctx;
  timeAn.getFloatTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  const now = performance.now();
  const muted = now < muteUntilPerf;

  // room noise: a slow-moving minimum of loudness
  state.floor = Math.min(Math.max(state.floor * 1.003, 0.0004), Math.max(rms, 0.0004));
  const sens = micSettings.sensitivity;
  // anything clearly above the room counts as sound; sensitivity lowers the bar further
  // The first number only matters in a very quiet room. A soft C4 on Rel's piano reached the iPad at about 0.001.
  const gate = Math.max(0.0006, state.floor * 2.2) / sens;

  // onset: a sharp rise in loudness (backup for the per-note check below)
  state.rmsHist.push(rms);
  if (state.rmsHist.length > 8) state.rmsHist.shift();
  const recentMin = Math.min(...state.rmsHist.slice(0, -1));
  const prev = state.rmsHist[state.rmsHist.length - 2] ?? 0;
  if (!muted && rms > gate && rms > recentMin * 1.4 && rms > prev * 1.15) strike(now, rms);
  state.onsetPeak = Math.max(state.onsetPeak * (now - state.onset > ONE_STRIKE ? 0 : 1), rms);

  // spectrum: every key's strength, plus the notes sounding
  freqAn.getFloatFrequencyData(spec);
  const an = analyse(spec, c.sampleRate, freqAn.fftSize, state.mag);
  // spectral noise floor: how strong the strongest "note" is when nothing is being played
  const pk = an.peak;
  state.frames = (state.frames || 0) + 1;
  if (state.frames < 12) state.salFloor = Math.max(state.salFloor || 0, pk); // first ~0.35 s: learn the room
  else if ((rms <= gate && an.tone < 3) || pk < state.salFloor) state.salFloor = state.salFloor * 0.96 + pk * 0.04; // learn the room only from moments with no note in them
  const tonal = !muted && state.frames >= 12 && rms > gate * 0.8 && pk > state.salFloor * (3.5 / sens) && an.tone >= 4;

  let midi = null, cents = 0, clarity = 0;
  if (!muted && rms > gate) {
    const r = yin(buf, c.sampleRate);
    if (r && r.clarity > 0.82 && r.f > 40 && r.f < 2200) {
      const exact = 69 + 12 * Math.log2(r.f / 440);
      midi = Math.round(exact);
      cents = Math.round((exact - midi) * 100);
      clarity = r.clarity;
    }
  }
  if (midi !== null && midi === state.lastMidi) state.stableCount++;
  else state.stableCount = midi === null ? 0 : 1;
  state.lastMidi = midi;
  const stable = state.stableCount >= 3;
  if (stable && midi !== state.stableMidi) {
    if (state.stableMidi !== null && Math.abs(midi - state.stableMidi) % 12 !== 0) strike(now - 60, rms);
    state.stableMidi = midi;
  }
  if (!stable && midi === null && rms < gate) state.stableMidi = null;

  const picks = tonal ? an.picks : [];
  const chord = wantChroma && tonal ? Object.assign(picks.map((m) => m % 12), { low: picks.length ? Math.min(...picks) : null }) : null;
  const level = Math.min(1, Math.sqrt(rms / 0.12));
  const frame = {
    t: now, rms, level, gate, midi: stable ? midi : null, raw: midi, cents, clarity, onset: state.onset, muted,
    chord, chordLow: chord?.low ?? null,
    tonal: !!tonal, tone: an.tone, picks, sal: an.sal, pcSal: an.pcSal, ex: an.ex, pcEx: an.pcEx, pr: an.pr, own: an.own, peak: pk, db: spec, binHz: c.sampleRate / freqAn.fftSize,
  };
  for (const fn of listeners) fn(frame);
}

/* ---------- screen wake lock: the phone sits on the stand ---------- */
let lock = null;
export async function keepAwake(on) {
  try {
    if (on && !lock && navigator.wakeLock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => (lock = null));
    } else if (!on && lock) { await lock.release(); lock = null; }
  } catch { /* not supported */ }
}
