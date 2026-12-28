import { useRef, useState } from 'react';
import { SIZES, WIDTH_CM, blackAfter, canMeasure, depth, getSetup, measureTilt, nearKey, saveSetup, whites } from './setup.js';

const W = 1040; // the drawing, seen from above: body at the top, keys along the front edge
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function Dial({ value, onChange }) {
  const ref = useRef(null);
  const last = useRef(0);
  // 0 to 10 over 270 degrees, with the gap at the bottom like a real knob
  const point = (e) => {
    const r = ref.current.getBoundingClientRect();
    let a = (Math.atan2(e.clientX - r.x - r.width / 2, r.y + r.height / 2 - e.clientY) * 180) / Math.PI;
    a = clamp(a, -135, 135);
    if (Math.abs(a - last.current) > 180) return; // don't jump from full to zero across the gap
    last.current = a;
    onChange(Math.round(((a + 135) / 27) * 2) / 2);
  };
  const angle = value * 27 - 135;
  const step = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5 };
  return (
    <div className="knob" ref={ref} role="slider" tabIndex={0} aria-label="Piano volume" aria-valuemin={0} aria-valuemax={10} aria-valuenow={value}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = angle; point(e); }}
      onPointerMove={(e) => { if (e.buttons) point(e); }}
      onKeyDown={(e) => { if (step[e.key]) { e.preventDefault(); onChange(clamp(value + step[e.key], 0, 10)); } }}>
      <svg viewBox="-60 -60 120 120" aria-hidden="true">
        {Array.from({ length: 11 }, (_, i) => <line key={i} x1="0" x2="0" y1="-56" y2="-49" transform={`rotate(${i * 27 - 135})`} stroke={i <= value ? 'var(--honey)' : 'var(--line2)'} strokeWidth="3" strokeLinecap="round" />)}
        <circle r="42" fill="var(--panel2)" stroke="var(--line2)" strokeWidth="1.5" />
        <line x1="0" x2="0" y1="-37" y2="-20" transform={`rotate(${angle})`} stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

// From the low end of the keyboard, looking along it. The back of the piano is on the left, he sits on the right.
function SideView({ s, upd }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const cm = 16, left = 330, top = 420, deep = 25.8 * cm, high = 8.3 * cm;
  const px = left + (s.y / 100) * deep, len = (s.upright ? 24.8 : 17.9) * cm;
  const spot = (e) => { const r = ref.current.getBoundingClientRect(); return [((e.clientX - r.x) / r.width) * 800, ((e.clientY - r.y) / r.height) * 570]; };
  const move = (e) => {
    if (!drag.current) return;
    const [x, y] = spot(e);
    if (drag.current === 'slide') return upd({ y: Math.round(clamp(((x - left) / deep) * 100, 0, 100)) });
    const a = (Math.atan2(top - 8 - y, px - x) * 180) / Math.PI;
    upd({ tilt: Math.round(a < -90 ? 90 : clamp(a, 0, 90)), measured: false });
  };
  const grab = (what) => ({
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = what; },
    onPointerMove: move, onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
  });
  const nudge = (steps, act) => (e) => { const d = steps[e.key]; if (d) { e.preventDefault(); act(d); } };
  return (
    <svg ref={ref} className="piano side" viewBox="0 0 800 570" role="group" aria-label="Your piano from the side. The back is on the left, you sit on the right.">
      <rect width="800" height="570" rx="14" fill="var(--bg2)" />
      <path d={`M${left} ${top} H${left + deep} V${top + high * 0.72} Q${left + deep} ${top + high} ${left + deep - 20} ${top + high} H${left + 12} Q${left} ${top + high} ${left} ${top + high - 12} Z`} fill="var(--panel2)" stroke="var(--line)" />
      <rect x={left + deep - 14 * cm} y={top - 5} width={14 * cm} height="22" rx="3" fill="var(--key)" />
      <rect x={left + deep - 14 * cm} y={top - 16} width={9 * cm} height="13" rx="3" fill="var(--keyb)" stroke="var(--line)" />
      <text x={left - 16} y={top + 80} textAnchor="end" fontSize="24" fill="var(--ink3)">Back</text>
      <text x={left + deep + 14} y={top + 80} fontSize="24" fill="var(--ink3)">You</text>
      <g transform={`translate(${px} ${top - 8})`}>
        <path d={`M-70 0 A70 70 0 0 1 ${-70 * Math.cos((s.tilt * Math.PI) / 180)} ${-70 * Math.sin((s.tilt * Math.PI) / 180)}`} fill="none" stroke="var(--honey)" strokeWidth="3" strokeDasharray="6 6" />
        <g className="ipad" tabIndex={0} role="slider" aria-label="iPad tilt in degrees" aria-valuemin={0} aria-valuemax={90} aria-valuenow={s.tilt} transform={`rotate(${s.tilt})`} {...grab('tilt')}
          onKeyDown={nudge({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }, (d) => upd({ tilt: clamp(s.tilt + d, 0, 90), measured: false }))}>
          <rect x={-len} y="-40" width={len} height="80" fill="transparent" style={{ stroke: 'none' }} />
          <rect x={-len} y="-8" width={len} height="16" rx="7" fill="var(--panel)" stroke="var(--honey)" strokeWidth="3" />
        </g>
        <g className="ipad" tabIndex={0} role="slider" aria-label="iPad bottom edge, from the back of the piano to you" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.y} {...grab('slide')}
          onKeyDown={nudge({ ArrowLeft: -1, ArrowRight: 1 }, (d) => upd({ y: clamp(s.y + d, 0, 100) }))}>
          <circle r="34" fill="transparent" /><circle r="15" fill="var(--honey)" />
        </g>
      </g>
    </svg>
  );
}

export default function Setup() {
  const [s, setS] = useState(getSetup);
  const [side, setSide] = useState(false);
  const [note, setNote] = useState('');
  const svg = useRef(null);
  const grab = useRef(null);
  const upd = (p) => setS((old) => { const next = { ...old, ...p, set: true }; saveSetup(next); return next; });
  const keys = whites(s.keys), kw = W / keys.length;
  const cm = W / WIDTH_CM[s.keys], H = 25.8 * cm, KEYS_Y = H - 14 * cm, long = 24.8 * cm, short = 17.9 * cm;
  const [iw, ih] = s.upright ? [short, long] : [long, short];
  const foot = Math.max(ih * Math.cos((s.tilt * Math.PI) / 180), cm * 1.2); // leaning up, it covers less of the piano from above
  async function measure() {
    setNote('Hold still…');
    try { const tilt = await measureTilt(); upd({ tilt, measured: true, upright: window.innerHeight > window.innerWidth }); setNote(`Measured ${tilt}°.`); }
    catch { setNote('Couldn’t read the tilt sensor here. Set it by hand in the side view.'); }
  }
  const at = (e) => { const r = svg.current.getBoundingClientRect(); return [((e.clientX - r.x) / r.width) * 100, ((e.clientY - r.y) / r.height) * 100]; };
  const move = (x, y) => upd({ x: Math.round(clamp(x, 0, 100)), y: Math.round(clamp(y, 0, 100)) });
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };

  return (
    <section className="setup" aria-label="Your setup">
      <h3>Your setup</h3>
      <p className="fine">{s.set ? 'Saved with every take. Change it whenever something moves.' : 'Drag the iPad to where it really sits, then set the rest. Takes aren’t stamped until you do.'}</p>
      <div className="seg viewseg" role="group" aria-label="View">
        <button className={side ? '' : 'on'} aria-pressed={!side} onClick={() => setSide(false)}>From above</button>
        <button className={side ? 'on' : ''} aria-pressed={side} onClick={() => setSide(true)}>From the side</button>
      </div>
      {side ? <SideView s={s} upd={upd} /> : <svg ref={svg} className="piano" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Your piano from above. The back is at the top, your side is at the bottom.">
        <rect width={W} height={H} rx="14" fill="var(--bg2)" />
        {keys.map((m, i) => <rect key={m} x={i * kw + 0.8} y={KEYS_Y} width={kw - 1.6} height={H - KEYS_Y - 6} rx="2.5" fill={m === 60 ? 'var(--honey)' : 'var(--key)'} />)}
        {keys.slice(0, -1).map((m, i) => blackAfter(m) && <rect key={m} x={(i + 1) * kw - kw * 0.3} y={KEYS_Y} width={kw * 0.6} height={9 * cm} rx="2" fill="var(--keyb)" />)}
        <g className="ipad" tabIndex={0} role="button" aria-label={`iPad, near ${nearKey(s)}, ${depth(s.y)}. Use the arrow keys to move it.`} transform={`translate(${(s.x / 100) * W} ${(s.y / 100) * H})`}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = at(e); grab.current = [x - s.x, y - s.y]; }}
          onPointerMove={(e) => { if (!grab.current) return; const [x, y] = at(e); move(x - grab.current[0], y - grab.current[1]); }}
          onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }}
          onKeyDown={(e) => { const d = arrows[e.key]; if (d) { e.preventDefault(); move(s.x + d[0], s.y + d[1]); } }}>
          <rect x={-iw / 2} y={-foot} width={iw} height={foot} rx={Math.min(12, foot / 3)} fill="rgba(52, 41, 34, .82)" stroke="var(--honey)" strokeWidth="3" />
          {foot > 44 && <text textAnchor="middle" y={9 - foot / 2} fontSize="27" fill="var(--ink)">iPad</text>}
          <rect x={-iw / 2} y={-foot - 24} width={iw} height={foot + 48} fill="transparent" style={{ stroke: 'none' }} />
        </g>
      </svg>}
      <p className="where" role="status">{s.upright ? 'Vertical' : 'Horizontal'}, near {nearKey(s)}, {depth(s.y)}, tilted {s.tilt}°{s.measured ? ' (measured)' : ''}. {side ? 'Drag the iPad to lean it, or the gold dot to slide it.' : 'Middle C is the gold key.'}</p>
      {canMeasure() && <div className="row tight"><button className="chip" onClick={measure}>Use this iPad’s real tilt</button><span className="look" role="status">{note}</span></div>}
      <div className="setuprow">
        <div className="knobbox"><Dial value={s.volume} onChange={(volume) => upd({ volume })} /><span>Volume <b>{s.volume}</b> of 10</span></div>
        <div className="setupopts">
          <div className="seg" role="group" aria-label="iPad position">
            <button className={s.upright ? '' : 'on'} aria-pressed={!s.upright} onClick={() => upd({ upright: false })}>Horizontal</button>
            <button className={s.upright ? 'on' : ''} aria-pressed={s.upright} onClick={() => upd({ upright: true })}>Vertical</button>
          </div>
          <div className="seg" role="group" aria-label="Number of keys">
            {Object.keys(SIZES).reverse().map((n) => <button key={n} className={s.keys === +n ? 'on' : ''} aria-pressed={s.keys === +n} onClick={() => upd({ keys: +n })}>{n} keys</button>)}
          </div>
          <label className="tog"><input type="checkbox" checked={s.surround} onChange={(e) => upd({ surround: e.target.checked })} /> Surround on</label>
          <input className="pianoname" type="text" maxLength="60" placeholder="Piano make and model" aria-label="Piano make and model" value={s.piano} onChange={(e) => upd({ piano: e.target.value })} />
        </div>
      </div>
    </section>
  );
}
