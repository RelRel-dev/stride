// Dev saving. Off for everyone; only a signed-in dev can switch it on.
// The database code loads only when someone signs in, or already has on this device.
const FLAG = 'stride.dev';
const QUEUE = 'stride.dev.queue';
export const available = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

const read = (k, otherwise) => { try { return JSON.parse(localStorage.getItem(k)) ?? otherwise; } catch { return otherwise; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode or full */ } };

let state = { email: null, on: false, status: '' };
let queue = read(QUEUE, []);
const subs = new Set();
const set = (patch) => { state = { ...state, ...patch }; for (const fn of subs) fn(); };
export const getDev = () => state;
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const saving = () => !!state.email && state.on;

const cloud = () => import('./cloud.js');

export async function signIn(email, password) {
  const who = await (await cloud()).signIn(email, password);
  write(FLAG, { on: true });
  set({ email: who, on: true, status: '' });
  flush();
}
export async function signOut() {
  write(FLAG, null);
  write(QUEUE, null);
  queue = [];
  set({ email: null, on: false, status: '' });
  await (await cloud()).signOut();
}
export function setOn(on) { write(FLAG, { on }); set({ on, status: '' }); }

export async function restore() {
  const flag = available && read(FLAG, null);
  if (!flag) return;
  try {
    const who = await (await cloud()).current();
    if (who) { set({ email: who, on: !!flag.on }); flush(); }
  } catch { /* offline: stays off until the next open */ }
}

// Unsent takes wait on this device and go out with the next one.
export function save(take) {
  if (!take || !saving()) return;
  queue = [...queue, take].slice(-20);
  write(QUEUE, queue);
  flush();
}
let sending = null;
export function flush() {
  if (sending || !state.email || !queue.length) return sending;
  set({ status: 'sending' });
  sending = (async () => {
    try {
      const { send } = await cloud();
      while (queue.length) {
        const first = queue[0];
        await send(first);
        queue = queue.filter((q) => q !== first);
        write(QUEUE, queue);
      }
      set({ status: 'saved' });
    } catch (e) {
      console.warn('Take not sent:', e.message);
      set({ status: 'waiting' });
    } finally { sending = null; }
  })();
  return sending;
}
