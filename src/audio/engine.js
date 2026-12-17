// Audio: one shared AudioContext, a soft Rhodes-style synth, a metronome, and the mic listener.

let ctx = null;
let master = null;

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
  onset: 0, prevRms: 0, recentMin: 1, chordHits: new Map(),
};
export const micSettings = { sensitivity: 1 }; // 0.5 … 2

export function onFrame(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function setChordMode(on) { wantChroma = on; }
export const micActive = () => !!stream;

export async function startMic() {
  if (stream) return true;
  const c = getCtx();
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  src = c.createMediaStreamSource(stream);
  timeAn = c.createAnalyser();
  timeAn.fftSize = 2048;
  freqAn = c.createAnalyser();
  freqAn.fftSize = 16384;
  freqAn.smoothingTimeConstant = 0;
  src.connect(timeAn);
  src.connect(freqAn);
  const buf = new Float32Array(timeAn.fftSize);
  const spec = new Float32Array(freqAn.frequencyBinCount);
  timer = setInterval(() => tick(buf, spec), 30);
  return true;
}
export function stopMic() {
  clearInterval(timer);
  timer = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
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

// Iterative harmonic-salience note picker for chords → set of pitch classes.
export function chordPcs(spec, sr, n) {
  const binHz = sr / n;
  const mag = new Float32Array(spec.length);
  let peak = 0;
  for (let i = 0; i < spec.length; i++) { mag[i] = 10 ** (spec[i] / 20); if (mag[i] > peak) peak = mag[i]; }
  if (peak <= 0) return [];
  const bin = (f) => f / binHz;
  const peakAt = (f) => {
    const b = bin(f), w = Math.max(1, b * 0.028);
    let m = 0;
    for (let i = Math.floor(b - w); i <= Math.ceil(b + w); i++) if (mag[i] > m) m = mag[i];
    return m;
  };
  const sal = (m) => {
    const f = 440 * 2 ** ((m - 69) / 12);
    let s = 0;
    for (let h = 1; h <= 5; h++) { if (f * h > sr / 2) break; s += peakAt(f * h) * [1, 0.6, 0.4, 0.3, 0.25][h - 1]; }
    return s;
  };
  const out = [];
  let first = 0, low = 999;
  for (let iter = 0; iter < 5; iter++) {
    let best = -1, bs = 0;
    for (let m = 36; m <= 96; m++) { const s = sal(m); if (s > bs) { bs = s; best = m; } }
    if (best < 0) break;
    if (!first) first = bs;
    if (bs < first * 0.28) break;
    out.push(best % 12);
    if (best < low) low = best;
    // remove its harmonics
    const f = 440 * 2 ** ((best - 69) / 12);
    for (let h = 1; h <= 8; h++) {
      const b = bin(f * h), w = Math.max(1.5, b * 0.03);
      for (let i = Math.floor(b - w); i <= Math.ceil(b + w); i++) if (i >= 0 && i < mag.length) mag[i] *= h === 1 ? 0.1 : h % 2 ? 0.6 : 0.35;
    }
  }
  out.low = low < 999 ? low : null;
  return out;
}

function tick(buf, spec) {
  const c = ctx;
  timeAn.getFloatTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  const now = performance.now();
  const muted = now < muteUntilPerf;

  // noise floor: slow-moving minimum
  state.floor = Math.min(Math.max(state.floor * 1.002, 0.0015), Math.max(rms, 0.0015));
  const gate = Math.max(0.006, state.floor * 3) / micSettings.sensitivity;

  // onset: sharp rise in loudness
  state.rmsHist.push(rms);
  if (state.rmsHist.length > 8) state.rmsHist.shift();
  // catches a fresh strike, including the same key played again while the last one is still ringing
  const recentMin = Math.min(...state.rmsHist.slice(0, -1));
  const prev = state.rmsHist[state.rmsHist.length - 2] ?? 0;
  if (!muted && rms > gate && rms > recentMin * 1.4 && rms > prev * 1.15 && rms - recentMin > gate * 0.3 && now - state.onset > 90) state.onset = now;

  let midi = null, cents = 0, clarity = 0;
  if (!muted && rms > gate) {
    const r = yin(buf, c.sampleRate);
    if (r && r.clarity > 0.75 && r.f > 26 && r.f < 2200) {
      const exact = 69 + 12 * Math.log2(r.f / 440);
      midi = Math.round(exact);
      cents = Math.round((exact - midi) * 100);
      clarity = r.clarity;
    }
  }
  if (midi !== null && midi === state.lastMidi) state.stableCount++;
  else state.stableCount = midi === null ? 0 : 1;
  state.lastMidi = midi;
  const stable = state.stableCount >= 2;
  if (stable && midi !== state.stableMidi) {
    // a new pitch counts as a fresh attack even when loudness didn't jump (legato)
    if (state.stableMidi !== null && Math.abs(midi - state.stableMidi) % 12 !== 0) state.onset = Math.max(state.onset, now - 60);
    state.stableMidi = midi;
  }
  if (!stable && midi === null && rms < gate) state.stableMidi = null;

  let chord = null;
  if (wantChroma && !muted && rms > gate) {
    freqAn.getFloatFrequencyData(spec);
    chord = chordPcs(spec, c.sampleRate, freqAn.fftSize);
  }

  const level = Math.min(1, Math.sqrt(rms / 0.15));
  const frame = { t: now, rms, level, gate, midi: stable ? midi : null, raw: midi, cents, clarity, onset: state.onset, chord, chordLow: chord?.low ?? null, muted };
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
