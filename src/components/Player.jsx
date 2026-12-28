import { useEffect, useMemo, useRef, useState } from 'react';
import Staff from './Staff.jsx';
import Circle from './Circle.jsx';
import { targetFor, xAt } from '../music/piece.js';
import { pc, midiLabel, noteLabel, keyLabel, pretty, chordCirclePos, keyCircleIdx, PC_NAMES } from '../music/theory.js';
import * as A from '../audio/engine.js';
import { learn, lifts } from '../audio/ears.js';
import { switches } from '../audio/switches.js';
import { METHODS, Striker, sounding } from '../audio/striker.js';
import { Take } from '../dev/take.js';
import { setupStamp } from '../dev/setup.js';
import { save, saving } from '../dev/saver.js';
import { STATUS, useDev } from '../dev/DevCorner.jsx';
import { getSettings, setSettings, recordBest, getBest, getOff, setOff } from '../store.js';

const RINGS = 6000; // ms a played note may still be heard for
const EARLY = 260, LATE = 330; // ms timing window in flow mode

export default function Player({ piece, onExit, next, sync }) {
  const method = METHODS[piece.method] ? piece.method : 'both'; // only Diagnostics sets it
  const settings = useMemo(getSettings, []);
  const dev = useDev();
  const hasRh = piece.slices.some((s) => s.rh && !s.rh.rest);
  const hasLh = piece.slices.some((s) => s.lh && !s.lh.rest);
  const [mode, setMode] = useState(piece.mode || 'wait');
  const [listen, setListen] = useState(piece.listen && (piece.listen === 'rh' ? hasRh : hasLh) ? piece.listen : hasRh ? 'rh' : 'lh');
  const [phase, setPhase] = useState('ready');
  const [cur, setCur] = useState(-1);
  const [status, setStatus] = useState({});
  const [names, setNames] = useState(settings.names);
  const [speed, setSpeed] = useState(settings.speed);
  const [micErr, setMicErr] = useState(null);
  const [result, setResult] = useState(null);
  const [demo, setDemo] = useState(false);
  const [seen, setSeen] = useState([]);
  const [hint, setHint] = useState(false);
  const [count, setCount] = useState(0);
  const [browse, setBrowse] = useState(false);
  const [off, setOffState] = useState(() => getOff(piece.id));
  const staffRef = useRef(null);
  const heardRef = useRef(null);
  const meterRef = useRef(null);
  const R = useRef({ phase: 'ready', striker: new Striker() }).current;

  const targets = useMemo(() => piece.slices.map((s, i) => (off.has(i) ? null : targetFor(s, listen))), [piece, listen, off]);
  const order = useMemo(() => targets.map((t, i) => (t ? i : -1)).filter((i) => i >= 0), [targets]);
  const symAt = useMemo(() => { let s = null; return piece.slices.map((x) => (s = x.sym || s)); }, [piece]);
  R.targets = targets; R.order = order;

  useEffect(() => {
    const leave = () => endTake(false); // closing Stride mid-song still keeps the take
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); stopAll(); endTake(false); };
  }, []);

  /* ---------- dev saving: R.take exists only while a signed-in dev has saving on ---------- */
  function noteInfo(i) {
    const s = piece.slices[i];
    return { i, bar: Math.floor((s.t - piece.pickup) / piece.barLen + 1e-6) + 1, want: R.targets[i].notes.map(noteLabel) };
  }
  function startTake(m) {
    const { sensitivity, strictOctave, latency } = getSettings();
    R.take = saving() ? new Take({ song: piece.id, title: piece.title, mode: m, method: METHODS[method].label, sync, room: setupStamp(), learning: switches().learning, ghost_check: switches().ghosts, lifts: switches().learning ? lifts() : {}, hand: listen, tempo: Math.round(piece.tempo * (m === 'flow' ? speed : 1)), settings: { sensitivity, strictOctave, latency }, mic: A.micInfo(), device: navigator.userAgent }) : null;
  }
  function endTake(finished, score) {
    const take = R.take;
    R.take = null;
    if (take) save(take.finish({ finished, score, wrongs: R.wrongs }));
  }

  /* ---------- live mic frames ---------- */
  useEffect(() => A.onFrame((f) => {
    if (meterRef.current) meterRef.current.style.transform = `scaleX(${f.level.toFixed(3)})`;
    const tg = R.phase === 'play' && R.mode === 'wait' ? R.targets[R.cur] : null;
    const shown = f.picks?.length ? f.picks[0] : f.midi;
    if (heardRef.current && shown != null && !f.muted) {
      heardRef.current.textContent = midiLabel(shown);
      const good = tg ? tg.pcs.includes(pc(shown)) : null;
      heardRef.current.dataset.state = good === null ? '' : good ? 'ok' : 'bad';
    }
    if (R.phase !== 'play' || R.demo) return;
    R.take?.frame(f, R.cur, midiLabel);
    if (R.mode === 'wait') waitFrame(f); else flowFrame(f);
  }), []);

  function octOk(f, tg) {
    if (!getSettings().strictOctave) return true;
    return tg.midis.includes(f.midi);
  }

  function waitFrame(f) {
    const i = R.cur, tg = R.targets[i];
    if (!tg) return;
    if (R.striker.update(f)) {
      if (tg.chord) { setSeen([...R.striker.struck]); R.take?.got(tg.notes.filter((n) => R.striker.struck.has(pc(n.midi))).map(noteLabel)); }
      if (R.striker.done) {
        learnFrom(tg, f);
        return advance('ok', { t: f.t, onset: f.onset, by: R.striker.by, level: f.rms });
      }
    }
    // count a wrong note: a fresh, clear note that isn't wanted (and isn't the last one still ringing)
    const wrong = f.tonal && f.picks[0] != null ? pc(f.picks[0]) : null;
    if (wrong != null && !tg.pcs.includes(wrong) && !R.prevPcs.has(wrong) && f.onset > R.advAt + 120 && f.onset !== R.lastWrong && f.t - f.onset < 200) {
      R.lastWrong = f.onset;
      R.wrongs++;
      R.take?.wrong(midiLabel(f.picks[0]), f.t);
      R.missed[tg.pcs[0]] = (R.missed[tg.pcs[0]] || 0) + 1;
    }
  }

  // How strong each counted key came through, for ears.js. Skips a key sitting on a lower one's overtone, since that
  // strength isn't its own.
  function learnFrom(tg, f) {
    if (!f.pr) return;
    const keys = [...new Set(tg.midis.map((m) => sounding(f, m)).filter((m) => m !== null))];
    for (const m of keys) if (!keys.some((q) => [12, 19, 24, 28, 31].includes(m - q))) learn(m, f.ex[m]);
  }

  function goTo(i) {
    R.cur = i;
    R.advAt = performance.now();
    R.striker.reset(R.targets[i]?.midis || [], { strict: getSettings().strictOctave, prevPcs: R.prevPcs || new Set(), ringing: new Set(R.played.filter((x) => R.advAt - x.at < RINGS).map((x) => x.p)), method });
    setSeen([]);
    setHint(false);
    setCur(i);
    A.setChordMode(!!R.targets[i]?.chord);
    R.take?.ask(noteInfo(i), R.advAt);
  }
  function advance(how = 'skipped', heard) {
    const i = R.cur;
    R.take?.close(how, heard);
    R.prevPcs = new Set(R.targets[i].pcs);
    const at = performance.now();
    R.played = [...R.played.filter((x) => at - x.at < RINGS), ...R.targets[i].pcs.map((p) => ({ p, at }))];
    setStatus((s) => ({ ...s, [i]: 'ok' }));
    const k = R.order.indexOf(i);
    if (k + 1 >= R.order.length) finish();
    else goTo(R.order[k + 1]);
  }

  async function ensureMic() {
    try { await A.startMic(); setMicErr(null); return true; }
    catch (e) {
      setMicErr(e?.name === 'NotAllowedError' ? 'Microphone is blocked. Allow it in your browser settings, or tap the music to step through by hand.' : 'No microphone found. Tap the music to step through by hand.');
      return false;
    }
  }

  async function begin(m = mode) {
    stopAll();
    A.getCtx();
    setResult(null);
    setStatus(Object.fromEntries([...off].map((i) => [i, 'off'])));
    setDemo(false);
    R.demo = false;
    R.mode = m;
    setMode(m);
    R.wrongs = 0; R.missed = {}; R.played = sync ? [{ p: pc(sync.midi), at: performance.now() }] : []; R.prevPcs = new Set(sync ? [pc(sync.midi)] : []); R.lastWrong = 0;
    R.start = performance.now();
    if (!order.length) return;
    await ensureMic();
    A.keepAwake(true);
    startTake(m);
    if (m === 'wait') {
      R.phase = 'play';
      setPhase('play');
      goTo(order[0]);
    } else startFlow(false);
  }

  function startFlow(isDemo) {
    const c = A.getCtx();
    const sp = isDemo ? 1 : speed;
    const spb = 60 / (piece.tempo * sp);
    const bl = piece.barLen, pk = piece.pickup;
    const tC = isDemo ? -0.5 : pk - bl * (pk > 0 ? 2 : 1);
    const startAt = c.currentTime + 0.3 - tC * spb;
    const F = {
      startAt, spb, nextClick: Math.ceil(tC), step: piece.time[1] === 8 ? 0.5 : 1, nextNote: 0,
      perf0: performance.now() + (startAt - c.currentTime) * 1000, judge: 0, hit: {}, open: {}, lastOnset: 0, isDemo,
    };
    if (piece.time[1] === 8) F.nextClick = Math.ceil(tC * 2) / 2;
    R.F = F;
    R.demo = isDemo;
    R.mode = 'flow';
    setDemo(isDemo);
    R.phase = 'play';
    setPhase('play');
    setCur(-1);
    R.cur = -1;
    A.setChordMode(R.targets.some((t) => t?.chord));
    const track = document.querySelector('.track');
    if (track) track.dataset.flow = '1';
    const endT = piece.length;
    R.sched = setInterval(() => {
      const now = c.currentTime;
      if (!isDemo) {
        while (startAt + F.nextClick * spb < now + 0.15 && F.nextClick <= endT + 0.001) {
          const isBar = Math.abs((((F.nextClick - pk) % bl) + bl) % bl) < 1e-6;
          A.click(startAt + F.nextClick * spb, isBar);
          F.nextClick += F.step;
        }
      } else {
        while (F.nextNote < piece.slices.length && startAt + piece.slices[F.nextNote].t * spb < now + 0.2) {
          const s = piece.slices[F.nextNote++];
          for (const e of [s.rh, s.lh]) if (e && !e.rest) e.notes.forEach((n, k) => A.playNote(n.midi, startAt + s.t * spb + k * 0.008, e.dur * spb * 0.95, e.voice === 'lh' ? 0.4 : 0.55));
        }
      }
    }, 25);
    const loop = () => {
      const t = (c.currentTime - startAt) / spb;
      const cnt = !isDemo && t < 0 ? Math.ceil(-t) : 0;
      if (cnt !== R.count) { R.count = cnt; setCount(cnt); }
      staffRef.current?.place(xAt(piece, Math.max(t, piece.slices[0].t - 0.5)), false);
      // current slice
      let k = R.curK ?? 0;
      while (k + 1 < R.order.length && piece.slices[R.order[k + 1]].t <= t + 0.02) k++;
      const ci = t >= piece.slices[R.order[0]]?.t - 0.02 ? R.order[k] : -1;
      R.curK = k;
      if (ci !== R.cur) { R.cur = ci; setCur(ci); }
      // judge expired windows
      if (!isDemo) {
        const nowP = performance.now();
        const lat = getSettings().latency;
        while (F.judge < R.order.length) {
          const i = R.order[F.judge];
          const tMs = F.perf0 + piece.slices[i].t * spb * 1000 + lat;
          if (nowP > tMs + LATE) {
            if (F.hit[i] === undefined) { setStatus((s) => ({ ...s, [i]: 'miss' })); R.take?.judged(noteInfo(i), 'missed'); }
            F.judge++;
          } else break;
        }
      }
      if (t > endT + bl * 0.4) { finish(); return; }
      R.raf = requestAnimationFrame(loop);
    };
    R.curK = 0;
    R.raf = requestAnimationFrame(loop);
  }

  function flowFrame(f) {
    const F = R.F;
    if (!F) return;
    const lat = getSettings().latency;
    for (let k = F.judge; k < R.order.length; k++) {
      const i = R.order[k];
      const tMs = F.perf0 + piece.slices[i].t * F.spb * 1000 + lat;
      if (tMs - EARLY > f.t) break;
      if (F.hit[i] !== undefined) continue;
      const st = (F.open[i] ||= Object.assign(new Striker(), {}));
      if (!st.armed) { st.reset(R.targets[i].midis, { strict: getSettings().strictOctave, at: Math.max(tMs - EARLY, F.after || 0), method }); st.armed = true; }
      if (st.update(f) && st.done) {
        F.hit[i] = Math.max(-EARLY, Math.min(LATE, f.t - tMs - 40));
        setStatus((s) => ({ ...s, [i]: 'ok' }));
        R.take?.judged(noteInfo(i), 'ok', F.hit[i], st.by);
        // one strike counts once: later notes start listening fresh from here
        for (let j = k + 1; j < R.order.length; j++) { const o = F.open[R.order[j]]; if (o) o.armed = false; }
        F.after = f.t + 1;
        break;
      }
    }
  }

  function stopAll() {
    R.count = 0;
    setCount(0);
    clearInterval(R.sched);
    cancelAnimationFrame(R.raf);
    const track = document.querySelector('.track');
    if (track) track.dataset.flow = '0';
    A.keepAwake(false);
  }

  function finish() {
    stopAll();
    R.phase = 'done';
    if (R.demo) {
      R.demo = false;
      setDemo(false);
      setPhase('ready');
      setCur(-1);
      return;
    }
    const total = R.order.length;
    let res;
    if (R.mode === 'wait') {
      const acc = total / (total + R.wrongs);
      const secs = Math.round((performance.now() - R.start) / 1000);
      const worst = Object.entries(R.missed).sort((a, b) => b[1] - a[1])[0];
      res = { mode: 'wait', score: Math.round(acc * 100), line: `${total} ${R.targets[R.order[0]]?.chord ? 'chords' : 'notes'} read · ${R.wrongs} wrong ${R.wrongs === 1 ? 'note' : 'notes'} · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, tip: worst && worst[1] > 1 ? `You hunted for ${PC_NAMES[worst[0]]} the most. It’s worth a flashcard round.` : null };
    } else {
      const hits = Object.values(R.F.hit);
      const singles = hits.filter((h) => h !== 0);
      const avg = singles.length ? singles.reduce((a, b) => a + b, 0) / singles.length : 0;
      const acc = hits.length / total;
      res = {
        mode: 'flow', score: Math.round(acc * 100), line: `${hits.length} of ${total} on time at ${Math.round(speed * 100)}% speed`,
        tip: singles.length > 3 ? (Math.abs(avg) < 45 ? 'Your timing sits right in the pocket.' : avg > 0 ? `You tend to land about ${Math.round(avg)} ms late. Try reading one note further ahead.` : `You tend to rush by about ${Math.round(-avg)} ms. Let the click lead.`) : null,
      };
    }
    res.best = recordBest(piece.id, res.mode, res.score);
    endTake(true, res.score);
    setResult(res);
    setPhase('done');
  }

  function listenDemo() {
    stopAll();
    if (demo) { A.hush(); finish(); return; }
    setResult(null);
    setStatus({});
    startFlow(true);
  }
  function hearTarget() {
    const tg = targets[cur];
    if (!tg) return;
    A.playChord(tg.midis, 0, 1.2, tg.chord ? 0.09 : 0);
  }
  function turnOff() {
    const i = R.cur;
    if (i < 0) return;
    R.take?.close('off');
    const next = new Set(off);
    next.add(i);
    setOffState(next);
    setOff(piece.id, next);
    R.targets = R.targets.map((t, k) => (k === i ? null : t));
    const k = R.order.indexOf(i);
    R.order = R.order.filter((x) => x !== i);
    setStatus((s) => ({ ...s, [i]: 'off' }));
    if (k >= R.order.length) finish(); else goTo(R.order[k]);
  }
  function manualStep() {
    if (phase === 'play' && mode === 'wait' && !demo) advance();
  }
  // A diagnostic run goes straight in after its test note.
  useEffect(() => {
    if (!sync) return;
    const id = setTimeout(() => begin('wait'), 600);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); manualStep(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const tg = targets[cur];
  const chordNow = symAt[Math.max(cur, 0)];
  const keyIdx = keyCircleIdx(piece.key);
  const progress = phase === 'done' ? 1 : mode === 'wait' && cur >= 0 ? (order.indexOf(cur) / order.length) : cur >= 0 ? order.indexOf(cur) / order.length : 0;
  const best = getBest(piece.id);

  return (
    <div className="player">
      <header className="pbar">
        <button className="icon" onClick={() => { stopAll(); if (R.demo) A.hush(); onExit(); }} aria-label="Back">←</button>
        <div className="ptitle">
          <b>{piece.title}</b>
          <span>{keyLabel(piece.key)} · {piece.time[0]}/{piece.time[1]} · ♩ {Math.round(piece.tempo * (mode === 'flow' ? speed : 1))}{piece.sub ? ' · ' + piece.sub : ''}{dev.email && dev.on ? ' · saving' : ''}</span>
        </div>
        <div className="seg" role="group" aria-label="Mode">
          <button className={mode === 'wait' ? 'on' : ''} onClick={() => { if (phase !== 'play') setMode('wait'); }}>Wait</button>
          <button className={mode === 'flow' ? 'on' : ''} onClick={() => { if (phase !== 'play') setMode('flow'); }}>Flow</button>
        </div>
        {hasRh && hasLh && (
          <div className="seg" role="group" aria-label="Listen for">
            {[['rh', 'Right'], ['lh', 'Left'], ['both', 'Both']].map(([v, l]) => (
              <button key={v} className={listen === v ? 'on' : ''} onClick={() => { if (phase !== 'play') setListen(v); }}>{l}</button>
            ))}
          </div>
        )}
        <button className={'chip' + (names ? ' on' : '')} onClick={() => { setNames(!names); setSettings({ names: !names }); }}>Names</button>
        <div className="pprog"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
      </header>

      <main className="stage" onClick={micErr ? manualStep : undefined}>
        <Staff ref={staffRef} piece={piece} cur={cur} status={status} names={names} />
        {count > 0 && phase === 'play' && <div className="countin" aria-live="polite">{count}</div>}
        {phase === 'ready' && !demo && !browse && (
          <div className="overlay">
            <div className="card start">
              <h2>{piece.title}</h2>
              <p>{mode === 'wait'
                ? 'The music waits for you. Play the glowing note and it moves on.'
                : 'A click counts you in, and the music keeps moving. Timing gets scored.'}</p>
              {mode === 'flow' && (
                <label className="speed">Speed {Math.round(speed * 100)}%
                  <input id="speed" type="range" min="0.4" max="1.2" step="0.05" value={speed} onChange={(e) => { setSpeed(+e.target.value); setSettings({ speed: +e.target.value }); }} />
                </label>
              )}
              <div className="row">
                <button className="primary" onClick={() => begin(mode)}>{mode === 'wait' ? 'Start' : 'Count me in'}</button>
                <button className="ghost" onClick={listenDemo}>Listen first</button>
                <button className="ghost" onClick={() => setBrowse(true)}>Look through it</button>
              </div>
              {off.size > 0 && <small>{off.size} note{off.size > 1 ? 's' : ''} switched off · <button className="linkish" onClick={() => { setOffState(new Set()); setOff(piece.id, new Set()); }}>turn back on</button></small>}
              {(best.wait || best.flow) && <small>Best: {best.wait ? `wait ${best.wait}%` : ''}{best.wait && best.flow ? ' · ' : ''}{best.flow ? `flow ${best.flow}%` : ''}</small>}
            </div>
          </div>
        )}
        {phase === 'done' && result && (
          <div className="overlay">
            <div className="card start">
              <div className="score">{result.score}<small>%</small></div>
              <div className="stars">{[0.6, 0.8, 0.95].map((t, i) => <span key={i} className={result.score >= t * 100 ? 'on' : ''}>●</span>)}</div>
              <p>{result.line}{result.best ? ' · new best' : ''}</p>
              {result.tip && <p className="tip">{result.tip}</p>}
              {dev.email && dev.on && STATUS[dev.status] && <small>{STATUS[dev.status]}</small>}
              <div className="row">
                {next && <button className="primary" onClick={() => { stopAll(); next.go(); }}>{next.label} →</button>}
                <button className={next ? 'ghost' : 'primary'} onClick={() => begin(result.mode)}>Again</button>
                <button className="ghost" onClick={() => { setPhase('ready'); setMode(result.mode === 'wait' ? 'flow' : 'wait'); setStatus({}); setCur(-1); }}>{result.mode === 'wait' ? 'Try flow mode' : 'Back to wait mode'}</button>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="pfoot">
        <div className="heard">
          <span className="lbl">Heard</span>
          <b ref={heardRef}>–</b>
          <div className="meter"><i ref={meterRef} /></div>
        </div>
        <div className="want">
          {micErr && <p className="err">{micErr}</p>}
          {!micErr && phase === 'play' && mode === 'wait' && tg && (
            tg.chord ? (
              <div className="pills">
                {(names || hint) && chordNow && <span className="csym">{pretty(chordNow)}</span>}
                {tg.notes.map((n, i) => (
                  <span key={i} className={'pill' + (seen.includes(pc(n.midi)) ? ' on' : '')}>{names || hint ? noteLabel(n) : '●'}</span>
                ))}
                <span className="sub">Roll it or play it together</span>
              </div>
            ) : (
              <p className="look">{names || hint ? <>Looking for <b>{noteLabel(tg.top)}</b></> : 'Read the glowing note'}</p>
            )
          )}
          {!micErr && phase === 'play' && mode === 'flow' && !demo && <p className="look">Keep going, don’t stop for misses</p>}
          {phase === 'ready' && browse && !demo && (
            <div className="row tight">
              <span className="look">Swipe the music to look ahead</span>
              <button className="primary sm" onClick={() => { setBrowse(false); begin(mode); }}>{mode === 'wait' ? 'Start' : 'Count me in'}</button>
              <button className="ghost sm" onClick={listenDemo}>Listen</button>
            </div>
          )}
          {demo && <p className="look">Listening… <button className="chip" onClick={listenDemo}>Stop</button></p>}
          {phase === 'play' && mode === 'wait' && !demo && (
            <div className="row tight">
              <button className="chip" onClick={() => { setHint(true); R.take?.hint(); }}>Hint</button>
              <button className="chip" onClick={hearTarget}>Hear it</button>
              <button className="chip" onClick={manualStep}>Skip</button>
              <button className="chip" onClick={turnOff} title="Switch this note off for good">Note’s wrong? Turn off</button>
            </div>
          )}
        </div>
        <div className="mini">
          <Circle sel={keyIdx} selMinor={piece.key.mode === 'minor'} hi={[chordNow ? chordCirclePos(chordNow) : null]} labels={false} center={chordNow ? pretty(chordNow) : ''} />
        </div>
      </footer>
    </div>
  );
}
