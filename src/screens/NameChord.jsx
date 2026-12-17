import { useEffect, useRef, useState } from 'react';
import { Page } from './Screens.jsx';
import Keyboard from '../components/Keyboard.jsx';
import { identify, ROOT_NAMES } from '../music/identify.js';
import { pretty, pc } from '../music/theory.js';
import * as A from '../audio/engine.js';

// Play notes (together or one at a time) and Stride names the chord.
export default function NameChord({ nav }) {
  const [pcs, setPcs] = useState([]);
  const [bass, setBass] = useState(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState(null);
  const R = useRef({ pcs: new Set(), low: null, quietSince: 0, ev: {}, lows: {}, mono: {}, manual: new Set() }).current;

  const reset = () => { R.pcs = new Set(); R.low = null; R.ev = {}; R.lows = {}; R.mono = {}; R.manual = new Set(); setPcs([]); setBass(null); };

  useEffect(() => {
    A.setChordMode(true);
    const off = A.onFrame((f) => {
      if (f.muted) return;
      const loud = f.rms > f.gate;
      if (!loud) { if (!R.quietSince) R.quietSince = f.t; return; }
      // a new attack after more than 1.8 s of quiet starts a fresh chord
      if (R.quietSince && f.t - R.quietSince > 1800 && R.pcs.size) reset();
      R.quietSince = 0;
      // evidence per pitch class: steady pitch frames plus chord-detector frames
      // with several notes sounding, the single-pitch tracker can lock onto a phantom low note, so only trust it alone
      const poly = f.chord && new Set(f.chord).size >= 2;
      if (f.midi != null && !poly) { const p = pc(f.midi); R.ev[p] = (R.ev[p] || 0) + 2; R.mono[f.midi] = (R.mono[f.midi] || 0) + 1; }
      if (f.chord) for (const p of f.chord) R.ev[p] = (R.ev[p] || 0) + 1;
      if (poly && f.chordLow != null) R.lows[f.chordLow] = (R.lows[f.chordLow] || 0) + 1;
      const max = Math.max(0, ...Object.values(R.ev));
      const keep = new Set([...R.manual, ...Object.keys(R.ev).map(Number).filter((p) => R.ev[p] >= 5 && R.ev[p] >= max * 0.22)]);
      // bass: lowest note heard on its own (a rolled chord), else the chord detector's lowest note
      const lowOf = (o) => Object.keys(o).map(Number).filter((m) => o[m] >= 3 && keep.has(pc(m))).sort((a, b) => a - b)[0];
      const lowM = lowOf(R.mono) ?? lowOf(R.lows);
      const changed = keep.size !== R.pcs.size || [...keep].some((p) => !R.pcs.has(p)) || lowM !== R.low;
      R.pcs = keep;
      R.low = lowM ?? null;
      if (changed) { setPcs([...R.pcs]); setBass(R.low == null ? null : pc(R.low)); }
    });
    return () => { off(); A.setChordMode(false); };
  }, []);

  const start = async () => { try { await A.startMic(); setOn(true); setErr(null); } catch { setErr('Couldn’t open the mic. You can still tap the notes below.'); } };
  useEffect(() => { if (A.micActive()) setOn(true); }, []);
  const toggle = (p) => { if (R.pcs.has(p)) { R.pcs.delete(p); R.manual.delete(p); delete R.ev[p]; } else { R.pcs.add(p); R.manual.add(p); } setPcs([...R.pcs]); };

  const res = identify(pcs, bass);
  const best = res.guesses[0];
  const ordered = [...pcs].sort((a, b) => ((a - (bass ?? 0) + 12) % 12) - ((b - (bass ?? 0) + 12) % 12));

  return (
    <Page title="What chord is this?" nav={nav} className="namechord">
      <div className="split">
        <div className="col">
          <div className="namebox">
            {res.kind === 'chord' && best && (
              <>
                <b>{pretty(best.sym)}</b>
                <span>{pretty(best.name)}</span>
                {res.guesses.length > 1 && <p className="also">Could also be read as {res.guesses.slice(1).map((g) => pretty(g.sym)).join(', ')}</p>}
              </>
            )}
            {res.kind === 'interval' && <><b>{res.power ? pretty(res.power) : '2 notes'}</b><span>{pretty(res.text)}{res.power ? ' (a power chord)' : ''}. Add a third note for a full chord.</span></>}
            {res.kind === 'none' && <><b>?</b><span>Those notes don’t make a chord in the list. Check for a stray note, or tap Clear and try again.</span></>}
            {res.kind === 'few' && <><b className="muted">…</b><span>{on ? 'Play a chord, all together or one note at a time.' : 'Turn on the mic, then play a chord.'}</span></>}
          </div>
          <div className="pills">{ordered.map((p) => <span key={p} className={'pill on' + (p === bass ? ' bassp' : '')}>{pretty(ROOT_NAMES[p])}{p === bass ? ' (bass)' : ''}</span>)}</div>
          <div className="row">
            {!on && <button className="primary" onClick={start}>Turn on the mic</button>}
            <button className="ghost" onClick={reset}>Clear</button>
            {best && <button className="ghost" onClick={() => nav.go('chords', { init: { root: best.root, qid: best.qid } })}>Open in Chords</button>}
          </div>
          {err && <p className="err">{err}</p>}
          <p className="fine">Hold the pedal or roll the chord slowly; every note it hears gets added. Pause for two seconds and the next chord starts fresh. The lowest note decides inversions, like C/E.</p>
        </div>
        <div className="col">
          <Keyboard from={48} to={71} lit={pcs.flatMap((p) => [48 + p, 60 + p])} />
          <span className="glabel">No piano handy? Tap the notes</span>
          <div className="pcpick">{ROOT_NAMES.map((n, p) => <button key={n} className={'chip' + (pcs.includes(p) ? ' on' : '')} onClick={() => toggle(p)}>{pretty(n)}</button>)}</div>
        </div>
      </div>
    </Page>
  );
}
