import { useEffect, useRef, useState } from 'react';
import { Page } from '../screens/Screens.jsx';
import * as A from '../audio/engine.js';
import { METHODS } from '../audio/striker.js';
import { getSettings, setSettings } from '../store.js';
import { midiLabel } from '../music/theory.js';
import { STATUS, useDev } from './DevCorner.jsx';
import { canReadKeys } from './keys.js';
import { setOn, signOut } from './saver.js';
import { pickRoom } from './setup.js';
import { forget, heardCount, lifts } from '../audio/ears.js';
import { flip, switches } from '../audio/switches.js';
import Setup from './Setup.jsx';
import { TESTS, makeTest } from './tests.js';

// What the mic has learned about this setup, in plain sight, with a way to wipe it.
function Ears() {
  const [, again] = useState(0);
  pickRoom();
  const on = switches(), n = heardCount(), up = Object.entries(lifts()).sort((a, b) => b[1] - a[1]);
  return (
    <section aria-label="What the mic has learned">
      <h3>Mic experiments</h3>
      <label className="tog"><input type="checkbox" checked={on.learning} onChange={(e) => { flip('learning', e.target.checked); again((x) => x + 1); }} /> Learn weak keys</label>
      <p className="fine">Off: it doesn’t learn and doesn’t use what it learned before.</p>
      <label className="tog"><input type="checkbox" checked={on.ghosts} onChange={(e) => { flip('ghosts', e.target.checked); again((x) => x + 1); }} /> Block ghost notes</label>
      <p className="fine">A note that was just played only counts again after a real hit, not while it’s still ringing.</p>
      <h3>What the mic has learned here</h3>
      <p>{!on.learning ? `Learning is off.${n ? ' What it knew is kept for when you turn it back on.' : ''}` : up.length ? `Going easier on ${up.map(([m, db]) => `${midiLabel(+m)} (${Math.round(db)} dB weak)`).join(', ')}.` : n ? 'No key stands out as weak yet.' : 'Nothing yet for this setup. Play a test and it starts learning.'}</p>
      {n > 0 && <p className="fine">From {n} counted notes. Moving the iPad or changing the volume or surround starts a new lesson. <button className="linkish" onClick={() => { forget(); again((x) => x + 1); }}>Forget this one</button></p>}
    </section>
  );
}

export default function Diagnostics({ nav }) {
  const dev = useDev();
  const [test, setTest] = useState(null);
  const [heard, setHeard] = useState(null);
  const [err, setErr] = useState('');
  const [method, setMethod] = useState(() => (METHODS[getSettings().testMethod] ? getSettings().testMethod : 'both'));
  const meterRef = useRef(null);

  // One test note first: it lines the iPad's clock up with the laptop's.
  useEffect(() => {
    if (!test || err) return;
    const from = performance.now() + 300;
    let done = false, timer;
    const off = A.onFrame((f) => {
      if (meterRef.current) meterRef.current.style.transform = `scaleX(${f.level.toFixed(3)})`;
      if (done || f.muted || !f.tonal || f.onset < from || f.t - f.onset < 110 || !f.picks.length) return;
      done = true;
      const sync = { at: Math.round(Date.now() - (performance.now() - f.onset)), midi: f.picks[0], heard: midiLabel(f.picks[0]) };
      setHeard(sync.heard);
      timer = setTimeout(() => nav.replace('play', { piece: makeTest(test, method), sync }), 1200);
    });
    return () => { off(); clearTimeout(timer); };
  }, [test, err, nav, method]);

  async function start(t) {
    setErr(''); setHeard(null);
    pickRoom();
    try { A.getCtx(); await A.startMic(); setTest(t); } catch { setErr('Couldn’t open the mic. Check that this site is allowed to use it.'); }
  }

  if (!dev.email) return <Page title="Diagnostics" nav={nav}><p>Sign in with Dev on the home screen first.</p></Page>;
  return (
    <Page title="Diagnostics" nav={nav}>
      {test ? (
        <div className="miccheck">
          <b>{heard || 'Test note'}</b>
          <span role="status">{heard ? 'Got it. Here comes the music.' : 'Play the A above middle C once.'}</span>
          <div className="meter big"><i ref={meterRef} /></div>
          <button className="ghost" onClick={() => setTest(null)}>Cancel</button>
        </div>
      ) : (
        <>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="seg" role="group" aria-label="How the mic checks notes">
            {Object.entries(METHODS).map(([id, m]) => <button key={id} className={method === id ? 'on' : ''} aria-pressed={method === id} onClick={() => { setMethod(id); setSettings({ testMethod: id }); }}>{m.name}</button>)}
          </div>
          <p className="fine">{method === 'pitch' ? 'Pitch only hears one note at a time, so use it with the Simple test. Chords will likely get stuck.' : 'How the mic checks notes in these tests. Songs always use both.'}</p>
          <section className="tiles">
            {TESTS.map((t) => <button key={t.id} className="tile" onClick={() => start(t)}><b>{t.name}</b><span>{t.sub}</span></button>)}
            <button className="tile" onClick={() => nav.go('results')}><b>Results</b><span>Graphs of each take, with the FFT, to look at or export</span></button>
            {canReadKeys() && <button className="tile" onClick={() => nav.go('keys')}><b>Record piano keys</b><span>On the laptop, with the piano plugged in by USB</span></button>}
          </section>
          <Setup />
          <p className="fine">Before each take: check the surround light, since it may reset when the piano is switched off, and keep headphones unplugged.</p>
          <Ears />
          <p>{dev.on ? 'Saving is on. Every play-through goes to Rel OS.' : 'Saving is off. Nothing is kept.'}{STATUS[dev.status] ? ' ' + STATUS[dev.status] : ''}</p>
          <div className="row">
            <button className="ghost" onClick={() => setOn(!dev.on)}>{dev.on ? 'Stop saving' : 'Start saving'}</button>
            <button className="ghost" onClick={() => { signOut().catch(() => {}); nav.home(); }}>Sign out</button>
          </div>
        </>
      )}
    </Page>
  );
}
