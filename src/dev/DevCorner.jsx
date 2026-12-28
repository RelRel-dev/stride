import { useState, useSyncExternalStore } from 'react';
import { available, getDev, signIn, subscribe } from './saver.js';

export const useDev = () => useSyncExternalStore(subscribe, getDev);
export const STATUS = { sending: 'Sending to Rel OS…', saved: 'Saved to Rel OS', waiting: 'Not sent yet. It’s kept here and will retry.' };

export default function DevCorner({ nav }) {
  const dev = useDev();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!available) return null;

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr('');
    try { await signIn(f.get('email').trim(), f.get('password')); setOpen(false); nav.go('dev'); } catch (x) { setErr(x.message); }
    setBusy(false);
  }

  return (
    <>
      <button className={'devdot' + (dev.email && dev.on ? ' on' : '')} onClick={() => { if (dev.email) return nav.go('dev'); setErr(''); setOpen(true); }}>{dev.email ? (dev.on ? 'Dev · saving' : 'Dev · off') : 'Dev'}</button>
      {open && (
        <div className="overlay devlogin" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
            <form className="card start" role="dialog" aria-label="Dev sign in" onSubmit={submit}>
              <h2>Dev sign in</h2>
              <p>For building Stride. You don’t need this to play.</p>
              <input name="email" type="email" autoComplete="username" placeholder="Email" aria-label="Email" required />
              <input name="password" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" required />
              {err && <p className="err" role="alert">{err}</p>}
              <div className="row">
                <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
                <button type="button" className="ghost" onClick={() => setOpen(false)}>Cancel</button>
              </div>
            </form>
        </div>
      )}
    </>
  );
}
