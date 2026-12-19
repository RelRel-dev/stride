import { useEffect, useMemo, useRef, useState } from 'react';
import { Page } from './Screens.jsx';
import Staff from '../components/Staff.jsx';
import { buildPiece } from '../music/piece.js';
import { notePool, tok } from '../music/builders.js';
import { LETTERS, pc, noteLabel, midiLabel } from '../music/theory.js';
import * as A from '../audio/engine.js';
import { Striker } from '../audio/striker.js';
import { flashStats, recordFlash, getSettings } from '../store.js';

const weight = (s) => Math.min(6, Math.max(0.25, 1 + 2 * (s?.m || 0) - 0.45 * (s?.h || 0)));

function pickCard(pool, last) {
  const stats = flashStats();
  const ws = pool.map((c) => (c.id === last ? 0 : weight(stats[c.id])));
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
  return pool[0];
}

export default function Flashcards({ nav }) {
  const [clef, setClef] = useState('both');
  const [ledger, setLedger] = useState(false);
  const [acc, setAcc] = useState(false);
  const [input, setInput] = useState('tap');
  const pool = useMemo(() => notePool({ clef, ledger, accidentals: acc }), [clef, ledger, acc]);
  const [card, setCard] = useState(() => pickCard(pool));
  const [fb, setFb] = useState(null); // 'ok' | 'bad'
  const [reveal, setReveal] = useState(false);
  const [mod, setMod] = useState(0);
  const [tally, setTally] = useState({ ok: 0, n: 0, streak: 0 });
  const [micOn, setMicOn] = useState(false);
  const R = useRef({}).current;
  R.card = card;

  useEffect(() => { next(); }, [pool]);

  function next() {
    const c = pickCard(pool, R.card?.id);
    R.shownAt = performance.now();
    R.missed = false;
    R.wrongs = 0;
    R.busy = false;
    setCard(c);
    setFb(null);
    setReveal(false);
    setMod(0);
  }
  function answer(ok) {
    if (R.busy) return;
    const c = R.card;
    if (ok) {
      R.busy = true;
      if (!R.missed) recordFlash(c.id, true);
      setTally((t) => ({ ok: t.ok + (R.missed ? 0 : 1), n: t.n + 1, streak: R.missed ? 0 : t.streak + 1 }));
      setFb('ok');
      setTimeout(next, 480);
    } else {
      if (!R.missed) recordFlash(c.id, false);
      R.missed = true;
      R.wrongs++;
      setTally((t) => ({ ...t, streak: 0 }));
      setFb('bad');
      if (R.wrongs >= 2) setReveal(true);
      setTimeout(() => setFb((f) => (f === 'bad' ? null : f)), 600);
    }
  }

  useEffect(() => A.onFrame((f) => {
    if (input !== 'mic' || R.busy || !R.card) return;
    if (!R.st || R.stFor !== R.card.id + R.shownAt) {
      R.st = new Striker();
      R.st.reset([R.card.note.midi], { strict: getSettings().strictOctave, at: R.shownAt + 120 });
      R.stFor = R.card.id + R.shownAt;
    }
    if (R.st.update(f) && R.st.done) return answer(true);
    // a clear, freshly struck different note counts as a miss (once per strike)
    const top = f.tonal && f.picks[0] != null ? f.picks[0] : null;
    if (top != null && pc(top) !== pc(R.card.note.midi) && f.onset > R.shownAt + 150 && f.onset !== R.lastOnset && f.t - f.onset < 200) {
      R.lastOnset = f.onset;
      answer(false);
    }
  }), [input]);

  // Both staves are always shown, like real piano music: the note sits on whichever staff it belongs to.
  const piece = useMemo(() => {
    const t = tok(card.note) + 'w';
    return buildPiece({ id: 'fc', key: { tonic: 'C', mode: 'major' }, time: [4, 4], staves: 'grand', hideRests: true, rh: card.staff === 't' ? t : 'rw', lh: card.staff === 't' ? 'rw' : t });
  }, [card]);

  const stats = flashStats();
  const tricky = Object.entries(stats).filter(([, s]) => s.m > 0).sort((a, b) => (b[1].m - b[1].h * 0.5) - (a[1].m - a[1].h * 0.5)).slice(0, 5);
  const showName = (id) => { const [s, n] = id.split(':'); return n.replace('#', '♯').replace(/b(?=\d)/, '♭') + (s === 't' ? ' treble' : ' bass'); };

  return (
    <Page title="Flashcards" nav={nav} className="flash">
      <div className="pick">
        <div className="seg">{[['treble', 'Treble'], ['bass', 'Bass'], ['both', 'Both']].map(([v, l]) => <button key={v} className={clef === v ? 'on' : ''} onClick={() => setClef(v)}>{l}</button>)}</div>
        <button className={'chip' + (ledger ? ' on' : '')} onClick={() => setLedger(!ledger)}>Ledger lines</button>
        <button className={'chip' + (acc ? ' on' : '')} onClick={() => setAcc(!acc)}>Sharps & flats</button>
        <div className="seg">
          <button className={input === 'tap' ? 'on' : ''} onClick={() => setInput('tap')}>Tap</button>
          <button className={input === 'mic' ? 'on' : ''} onClick={async () => { setInput('mic'); try { await A.startMic(); setMicOn(true); } catch { setMicOn(false); } }}>Play it</button>
        </div>
      </div>
      <div className="fc">
        <div className={'fc-card ' + (fb || '')}>
          <Staff key={card.id} piece={piece} cur={0} status={{}} focus={0.35} pannable={false} />
          {reveal && <div className="reveal">{noteLabel(card.note)}</div>}
        </div>
        <div className="fc-side">
          <div className="tally"><b>{tally.streak}</b><span>streak</span></div>
          <div className="tally"><b>{tally.n ? Math.round((tally.ok / tally.n) * 100) : 0}%</b><span>first try</span></div>
          {tricky.length > 0 && <div className="tricky"><span>Showing you more of</span>{tricky.map(([id]) => <em key={id}>{showName(id)}</em>)}</div>}
        </div>
      </div>
      {input === 'tap' ? (
        <div className="answers">
          {acc && (
            <div className="seg">{[[-1, '♭'], [0, '♮'], [1, '♯']].map(([v, l]) => <button key={v} className={mod === v ? 'on' : ''} onClick={() => setMod(v)}>{l}</button>)}</div>
          )}
          <div className="letters">
            {LETTERS.map((L, i) => <button key={L} onClick={() => answer(card.note.L === i && card.note.acc === (acc ? mod : 0))}>{L}</button>)}
          </div>
        </div>
      ) : (
        <p className="look center">{micOn ? 'Play the note on your piano. Any octave counts unless “exact octave” is on in settings.' : 'Allow the microphone to answer by playing.'}</p>
      )}
      <p className="fine">Notes you miss come back more often, and ones you nail fade into the background. History stays on this device.</p>
    </Page>
  );
}
