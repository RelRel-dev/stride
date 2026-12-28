// Records exactly which piano keys were pressed, over USB MIDI. This is the answer key for the mic tests.
// Chrome or Edge on a laptop; Safari and iPad can't read MIDI.
import { save } from './saver.js';
import { midiLabel } from '../music/theory.js';

const QUIET = 8000; // a pause this long closes the recording and sends it
export const canReadKeys = () => typeof navigator !== 'undefined' && !!navigator.requestMIDIAccess;

export function noteOn(data) { return (data[0] & 0xf0) === 0x90 && data[2] > 0 ? { midi: data[1], vel: data[2] } : null; }

export async function recordKeys(onChange) {
  const access = await navigator.requestMIDIAccess();
  let rec = null, timer = null, total = 0;
  const pianos = () => [...access.inputs.values()].filter((i) => i.state === 'connected').map((i) => i.name || 'MIDI piano');
  const send = () => {
    clearTimeout(timer);
    if (!rec) return;
    const { start, presses } = rec;
    rec = null;
    save({ client_id: crypto.randomUUID(), started_at: new Date(start).toISOString(), song: 'keys', title: 'Piano keys', mode: 'keys', finished: true, score: null, detail: { presses, device: navigator.userAgent } });
    onChange({ pianos: pianos(), total, waiting: 0 });
  };
  const hear = (e) => {
    const n = noteOn(e.data);
    if (!n) return;
    const at = Date.now() - (performance.now() - e.timeStamp);
    rec ||= { start: at, presses: [] };
    rec.presses.push({ t: Math.round(at - rec.start), midi: n.midi, key: midiLabel(n.midi), vel: n.vel });
    total++;
    onChange({ pianos: pianos(), total, waiting: rec.presses.length, last: midiLabel(n.midi) });
    clearTimeout(timer);
    if (rec.presses.length >= 2000) send(); else timer = setTimeout(send, QUIET);
  };
  const plug = () => { for (const i of access.inputs.values()) i.onmidimessage = hear; onChange({ pianos: pianos(), total, waiting: rec?.presses.length || 0 }); };
  access.onstatechange = plug;
  plug();
  window.addEventListener('pagehide', send);
  return () => { access.onstatechange = null; for (const i of access.inputs.values()) if (i.onmidimessage === hear) i.onmidimessage = null; window.removeEventListener('pagehide', send); send(); };
}
