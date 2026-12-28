import { useEffect, useMemo, useState } from 'react';
import { Page } from '../screens/Screens.jsx';
import { useDev } from './DevCorner.jsx';
import { DARK, fftChart, lagChart, pitchChart, speedChart, strikesWithFft, telling, wantAt } from './charts.js';
import { giveFiles, headline, makeFiles, roomText, runText } from './export.js';

const when = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function Chart({ chart }) {
  const [tip, setTip] = useState(null);
  if (!chart) return null;
  const point = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
    let words = null;
    if (chart.read) words = chart.read((x / r.width) * chart.w);
    else { // the closest mark within a fingertip
      let best = 22;
      for (const m of e.currentTarget.querySelectorAll('[data-tip]')) {
        const b = m.getBoundingClientRect(), dx = Math.max(b.x - e.clientX, 0, e.clientX - b.right), dy = Math.max(b.y - e.clientY, 0, e.clientY - b.bottom), far = Math.hypot(dx, dy);
        if (far < best) { best = far; words = m.dataset.tip; }
      }
    }
    setTip(words ? { words, x: Math.min(Math.max(x, 90), r.width - 90), y } : null);
  };
  return (
    <div className="chart" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setTip(null)}>
      <div dangerouslySetInnerHTML={{ __html: chart.svg }} />
      {tip && <div className="tip" style={{ left: tip.x, top: tip.y }}>{tip.words}</div>}
    </div>
  );
}

function Take({ data }) {
  const { row, keys } = data;
  const strikes = useMemo(() => strikesWithFft(row), [row]);
  const [at, setAt] = useState(() => { const t = telling(row, 1)[0]; return Math.max(0, strikes.findIndex((a) => a.i === t?.i)); });
  const [files, setFiles] = useState(null);
  const [note, setNote] = useState('');
  const charts = useMemo(() => [pitchChart(DARK, row, keys), speedChart(DARK, row), lagChart(DARK, row)], [row, keys]);
  const strike = strikes[at];

  async function send() {
    setNote(files ? '' : 'Drawing the graphs…');
    try {
      const f = files || await makeFiles(row, keys);
      if (await giveFiles(f)) { setFiles(null); setNote('Exported.'); } else { setFiles(f); setNote('Ready. Tap once more to save them.'); }
    } catch { setNote('The export didn’t work. Try again.'); }
  }

  return (
    <>
      <div className="row tight">
        <button className="primary sm" onClick={send}>{files ? 'Save files' : 'Export'}</button>
        <span className="look" role="status">{note || 'A picture of these graphs, plus spreadsheets of the notes, strikes and FFTs'}</span>
      </div>
      <p className="fine">{roomText(row.detail.room)}<br />{runText(row.detail)}</p>
      <dl className="stats">{headline(row, keys).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {charts.map((c, i) => <Chart key={i} chart={c} />)}
      {strike ? (
        <section aria-label="FFT">
          <div className="row tight fftnav">
            <button className="chip" disabled={at === 0} onClick={() => setAt(at - 1)}>← Earlier</button>
            <input type="range" min="0" max={strikes.length - 1} value={at} onChange={(e) => setAt(+e.target.value)} aria-label="Which strike" aria-valuetext={`Strike ${at + 1} of ${strikes.length}, ${wantAt(row, strike)?.want.join(' ') || ''}`} />
            <button className="chip" disabled={at === strikes.length - 1} onClick={() => setAt(at + 1)}>Later →</button>
            <span className="look">Strike {at + 1} of {strikes.length}</span>
          </div>
          <Chart chart={fftChart(DARK, row, strike)} />
          <p className="fine">Each point is {row.detail.fft.bin_hz.toFixed(1)} Hz wide. Around the lowest C on a 61-key piano, neighboring notes are only about 4 Hz apart, so low close notes can blend into one bump.</p>
        </section>
      ) : <p className="fine">No FFT for this take. Takes played before this page existed didn’t save one.</p>}
      <details className="numbers">
        <summary>See the numbers</summary>
        <div className="tablewrap"><table>
          <thead><tr><th>Bar</th><th>Wanted</th><th>Result</th><th>{row.mode === 'flow' ? 'ms late' : 'ms to play'}</th><th>ms to count</th><th>Wrong notes heard</th></tr></thead>
          <tbody>{row.detail.notes.map((n, i) => <tr key={i}><td>{n.bar}</td><td>{n.want.join(' ')}</td><td>{n.result === 'ok' ? 'Counted' : n.result}</td><td>{row.mode === 'flow' ? n.off ?? '–' : n.ms}</td><td>{n.lag ?? '–'}</td><td>{n.wrong?.map((w) => w.heard).join(' ') || '–'}</td></tr>)}</tbody>
        </table></div>
      </details>
    </>
  );
}

export default function Results({ nav }) {
  const dev = useDev();
  const [takes, setTakes] = useState(null);
  const [id, setId] = useState(null);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!dev.email) return;
    let gone = false;
    import('./cloud.js').then((c) => c.listTakes()).then((t) => { if (!gone) { setTakes(t); setId((old) => old ?? t[0]?.id ?? null); } }).catch(() => { if (!gone) setErr('Couldn’t load your takes. Check the connection and open this page again.'); });
    return () => { gone = true; };
  }, [dev.email, dev.status]);
  useEffect(() => {
    if (!id) return;
    let gone = false;
    setErr('');
    import('./cloud.js').then((c) => c.loadTake(id)).then((d) => { if (!gone) setData(d); }).catch(() => { if (!gone) setErr('Couldn’t load that take. Try it again.'); });
    return () => { gone = true; };
  }, [id]);

  return (
    <Page title="Results" nav={nav} className="results">
      {!dev.email ? <p>Sign in with Dev on the home screen first.</p> : err ? <p className="err" role="alert">{err}</p> : !takes ? <p className="fine">Loading your takes…</p> : !takes.length ? <p>No takes yet. Play one of the tests, then come back.</p> : (
        <>
          <label className="pick">Take
            <select value={id ?? ''} onChange={(e) => setId(+e.target.value)}>{takes.map((t) => <option key={t.id} value={t.id}>{when(t.started_at)} · {t.title} · {t.finished ? `${t.score}%` : 'stopped early'}</option>)}</select>
          </label>
          {data ? <Take key={data.row.id} data={data} /> : <p className="fine">Loading…</p>}
        </>
      )}
    </Page>
  );
}
