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

export async function send(take) {
  const { error } = await db.from('stride_sessions').upsert(take, { onConflict: 'user_id,client_id', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
