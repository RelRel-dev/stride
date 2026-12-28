import { useEffect, useState } from 'react';
import { Page } from '../screens/Screens.jsx';
import { STATUS, useDev } from './DevCorner.jsx';
import { recordKeys } from './keys.js';

export default function Keys({ nav }) {
  const dev = useDev();
  const [s, setS] = useState({ pianos: [], total: 0, waiting: 0 });
  const [err, setErr] = useState('');
  useEffect(() => {
    let stop, gone = false;
    recordKeys((next) => { if (!gone) setS((old) => ({ ...old, ...next })); })
      .then((f) => { if (gone) f(); else stop = f; })
      .catch(() => setErr('Couldn’t read the piano. Allow MIDI for this site, then come back to this page.'));
    return () => { gone = true; stop?.(); };
  }, []);
  return (
    <Page title="Piano keys" nav={nav}>
      <div className="miccheck">
        <b>{s.last || '–'}</b>
        <span>{s.pianos.length ? `Listening to ${s.pianos.join(', ')}` : 'No piano found. Plug it in by USB and turn it on.'}</span>
        <span>{s.total} {s.total === 1 ? 'key' : 'keys'} recorded{s.waiting ? ` · sends after 8 quiet seconds` : ''}</span>
        {err && <p className="err" role="alert">{err}</p>}
        {!(dev.email && dev.on) && <p className="err" role="alert">Dev saving is off, so these keys won’t be kept.</p>}
        {STATUS[dev.status] && <span>{STATUS[dev.status]}</span>}
      </div>
      <p className="fine">Leave this open on the laptop while you play into Stride on the iPad. It records which keys you press and when, never sound.</p>
    </Page>
  );
}
