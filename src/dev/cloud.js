// The dev login and the one table Stride writes to. Loaded on demand by saver.js.
import { createClient } from '@supabase/supabase-js';

const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { storageKey: 'stride.dev.login', detectSessionInUrl: false } });

export async function signIn(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.status === 400 ? 'That email and password didn’t match.' : 'Couldn’t reach the login. Try again.');
  return data.user.email;
}
export async function current() { return (await db.auth.getSession()).data.session?.user.email ?? null; }
// Only this device. The default would sign Rel OS out everywhere too.
export async function signOut() { await db.auth.signOut({ scope: 'local' }); }

const rows = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };
export const listTakes = () => rows(db.from('stride_sessions').select('id,title,mode,started_at,finished,score').neq('mode', 'keys').is('deleted_at', null).order('started_at', { ascending: false }).limit(40));
// One take, plus the piano key recordings around it.
export async function loadTake(id) {
  const [row] = await rows(db.from('stride_sessions').select('*').eq('id', id));
  const start = Date.parse(row.started_at), end = start + ((row.detail.seconds || 0) + 5) * 1000, sync = row.detail.sync?.at ?? start;
  const keys = await rows(db.from('stride_sessions').select('started_at,detail').eq('mode', 'keys').is('deleted_at', null).gte('started_at', new Date(Math.min(start, sync) - 3600000).toISOString()).lte('started_at', new Date(end).toISOString()).order('started_at', { ascending: false }).limit(50));
  const spans = (k, a, z) => Date.parse(k.started_at) <= z && Date.parse(k.started_at) + (k.detail.presses?.at(-1)?.t ?? 0) >= a;
  return { row, keys: keys.filter((k) => spans(k, start - 5000, end) || spans(k, sync - 5000, sync + 5000)) };
}

export async function send(take) {
  const { error } = await db.from('stride_sessions').upsert(take, { onConflict: 'user_id,client_id', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
