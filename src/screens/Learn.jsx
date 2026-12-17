import { useMemo, useState } from 'react';
import { Page } from './Screens.jsx';
import Staff from '../components/Staff.jsx';
import Keyboard from '../components/Keyboard.jsx';
import { LESSONS, lessonShowPiece, lessonRound } from '../music/lessons.js';
import { parseNote, noteLabel } from '../music/theory.js';
import * as A from '../audio/engine.js';
import { getBest } from '../store.js';

const done = (l) => (getBest('learn:' + l.id).wait || getBest('learn:' + l.id).flow || 0) >= 80;

export default function Learn({ nav }) {
  const firstOpen = Math.max(0, LESSONS.findIndex((l) => !done(l)));
  const [i, setI] = useState(firstOpen);
  const l = LESSONS[i];
  const show = useMemo(() => lessonShowPiece(l), [l]);
  const notes = (l.show.notes || []).map(parseNote);
  const [lit, setLit] = useState(null);
  const units = [...new Set(LESSONS.map((x) => x.unit))];

  const startRound = (replace) => {
    const params = { piece: lessonRound(l), k: Date.now(), next: { label: 'New round', go: () => startRound(true) } };
    replace ? nav.replace('play', params) : nav.go('play', params);
  };
  const hear = (n) => { setLit(n.midi); A.playNote(n.midi, 0, 0.9); };
  const hearAll = () => {
    const c = A.getCtx();
    const list = notes.length ? notes : show.slices.flatMap((s) => (s.rh && !s.rh.rest ? s.rh.notes : []));
    list.forEach((n, k) => A.playNote(n.midi, c.currentTime + 0.1 + k * 0.45, 0.4));
  };
  const lo = notes.length ? Math.min(...notes.map((n) => n.midi)) : 60;
  const hi = notes.length ? Math.max(...notes.map((n) => n.midi)) : 72;
  const from = lo - (lo % 12), to = Math.max(hi + 1, from + 23);

  return (
    <Page title="Learn to read" nav={nav} className="learn">
      <div className="learnwrap">
        <nav className="lessonlist" aria-label="Lessons">
          {units.map((u) => (
            <div key={u}>
              <span className="glabel">{u}</span>
              {LESSONS.map((x, j) => x.unit !== u ? null : (
                <button key={x.id} className={'lesson' + (j === i ? ' on' : '') + (done(x) ? ' done' : '')} onClick={() => { setI(j); setLit(null); }}>
                  <span className="num">{done(x) ? '✓' : j + 1}</span>{x.title}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <article className="lessonbody">
          <span className="by">Lesson {i + 1} of {LESSONS.length} · {l.unit}</span>
          <h2>{l.title}</h2>
          {l.body.map((p, k) => <p key={k}>{p}</p>)}
          {l.mnemonic && <div className="mnemonic">{l.mnemonic}</div>}
          <div className="lessonstaff"><Staff key={l.id} piece={show} cur={-1} status={{}} names focus={0.04} /></div>
          {notes.length > 0 && (
            <>
              <div className="notechips">{notes.map((n, k) => <button key={k} className={'chip' + (lit === n.midi ? ' on' : '')} onClick={() => hear(n)}>{noteLabel(n)}</button>)}</div>
              <Keyboard from={from} to={to} lit={lit != null ? [lit] : notes.map((n) => n.midi)} color={lit != null ? 'var(--honey)' : 'color-mix(in srgb, var(--honey) 55%, var(--key))'} />
            </>
          )}
          {l.tip && <p className="tip2">{l.tip}</p>}
          <div className="row">
            <button className="primary" onClick={() => startRound(false)}>Practice</button>
            <button className="ghost" onClick={hearAll}>Hear them</button>
            {i + 1 < LESSONS.length && <button className="ghost" onClick={() => { setI(i + 1); setLit(null); }}>Next lesson →</button>}
          </div>
          <p className="fine">Practice deals out random notes from this lesson, as many rounds as you like. Score 80% or better and the lesson gets a check mark.</p>
        </article>
      </div>
    </Page>
  );
}
