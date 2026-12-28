// Mic experiments that can be turned on and off in Diagnostics, on this device only.
const KEY = 'stride.mic';
export const START = { learning: true, ghosts: false };
let now = { ...START };
try { now = { ...START, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* private mode */ }
export const switches = () => now;
export function flip(name, on) { now = { ...now, [name]: on }; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* ignore */ } }
