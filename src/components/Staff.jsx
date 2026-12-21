import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { keySig, SIG_STEPS, LETTERS, accPretty, pretty } from '../music/theory.js';

export const SP = 10;
const T0 = 66;

export function geometry(staves) {
  if (staves === 'grand') { const B0 = T0 + 40 + 74; return { T0, B0, H: B0 + 40 + 58, staffs: ['t', 'b'] }; }
  if (staves === 'bass') return { T0: null, B0: T0, H: T0 + 40 + 58, staffs: ['b'] };
  return { T0, B0: null, H: T0 + 40 + 58, staffs: ['t'] };
}
const stepY = (g, staff, step) => (staff === 't' ? g.T0 + 40 - (step - 30) * 5 : g.B0 + 40 - (step - 18) * 5);
const MID = { t: 34, b: 22 };
const ACC_GLYPH = { '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' };
const ACC_DY = { '-2': -6, '-1': -9, 0: -6, 1: -6, 2: -6 };
const REST = { w: '𝄻', h: '𝄼', q: '𝄽', e: '𝄾', s: '𝄿', t: '𝅀' };

function ledgers(staff, step) {
  const out = [];
  const lo = staff === 't' ? 28 : 16, hi = staff === 't' ? 40 : 28;
  for (let s = lo; s >= step; s -= 2) out.push(s);
  for (let s = hi; s <= step; s += 2) out.push(s);
  return out;
}

function Event({ ev, x, g, color, fingerColor, names, single, hideRests }) {
  const staff = ev.staff;
  if (!g.staffs.includes(staff)) return null;
  const top = staff === 't' ? g.T0 : g.B0;
  if (ev.rest) {
    if (hideRests) return null;
    if (single && ev.voice === 'lh' && g.staffs.length === 1) return null;
    const y = top + (ev.kind === 'w' ? 10 : 20);
    return <text x={x} y={y} className="mus" fontSize="40" fill="var(--ink3)" textAnchor="middle" dominantBaseline="central">{REST[ev.kind]}{ev.dotted ? '.' : ''}</text>;
  }
  const notes = ev.notes;
  const ys = notes.map((n) => stepY(g, staff, n.step));
  const far = notes.reduce((a, n) => (Math.abs(n.step - MID[staff]) > Math.abs(a - MID[staff]) ? n.step : a), notes[0].step);
  const up = notes.length > 1 ? (notes[0].step + notes[notes.length - 1].step) / 2 < MID[staff] : far < MID[staff];
  const hollow = ev.kind === 'w' || ev.kind === 'h';
  // seconds displacement
  const dx = notes.map(() => 0);
  for (let i = 1; i < notes.length; i++) if (notes[i].step - notes[i - 1].step === 1 && dx[i - 1] === 0) dx[i] = up ? 11.5 : -11.5;
  // accidental columns (top down)
  const accX = notes.map(() => null);
  const cols = [];
  for (let i = notes.length - 1; i >= 0; i--) {
    if (ev.show?.[i] == null) continue;
    let c = 0;
    while (cols[c] !== undefined && cols[c] - notes[i].step < 6) c++;
    cols[c] = notes[i].step;
    accX[i] = x - 15 - c * 10 + Math.min(0, dx[i]);
  }
  const els = [];
  notes.forEach((n, i) => {
    for (const ls of ledgers(staff, n.step)) {
      const ly = stepY(g, staff, ls);
      els.push(<line key={'l' + i + ls} x1={x - 10 + Math.min(0, dx[i])} x2={x + 10 + Math.max(0, dx[i])} y1={ly} y2={ly} stroke="var(--ink2)" strokeWidth="1.2" />);
    }
  });
  notes.forEach((n, i) => {
    const y = ys[i], hx = x + dx[i];
    els.push(
      <ellipse key={'h' + i} cx={hx} cy={y} rx="6.3" ry="4.5" transform={`rotate(-22 ${hx} ${y})`}
        fill={hollow ? 'none' : color} stroke={color} strokeWidth={hollow ? 1.9 : 0.5} />,
    );
    if (ev.kind === 'w' && hollow) { /* whole: no stem */ }
    if (ev.dotted) els.push(<circle key={'d' + i} cx={hx + 11} cy={n.step % 2 === 0 ? y - 5 : y} r="1.9" fill={color} />);
    if (accX[i] != null) els.push(<text key={'a' + i} x={accX[i]} y={y + ACC_DY[ev.show[i]]} className="mus" fontSize="22" fill={color} textAnchor="middle" dominantBaseline="central">{ACC_GLYPH[ev.show[i]]}</text>);
    if (names) els.push(<text key={'n' + i} x={hx + (ev.dotted ? 17 : 10)} y={y + 1} fontSize="10.5" fill="var(--ink2)" dominantBaseline="central">{LETTERS[n.L]}{accPretty(n.acc)}</text>);
  });
  if (ev.kind !== 'w') {
    const sx = up ? x + 5.7 : x - 5.7;
    const y1 = up ? Math.max(...ys) : Math.min(...ys);
    const y2 = up ? Math.min(...ys) - 34 : Math.max(...ys) + 34;
    els.push(<line key="stem" x1={sx} x2={sx} y1={y1} y2={y2} stroke={color} strokeWidth="1.4" />);
    const flags = ev.kind === 'e' ? 1 : ev.kind === 's' ? 2 : ev.kind === 't' ? 3 : 0;
    for (let f = 0; f < flags; f++) {
      const fy = up ? y2 + f * 7 : y2 - f * 7;
      const d = up
        ? `M${sx},${fy} q 1.5,8 8.5,12.5 q 2.5,5 -1,11 q 1.5,-6.5 -7.5,-11 z`
        : `M${sx},${fy} q 1.5,-8 8.5,-12.5 q 2.5,-5 -1,-11 q 1.5,6.5 -7.5,11 z`;
      els.push(<path key={'f' + f} d={d} fill={color} />);
    }
  }
  if (ev.fingers) {
    const fs = ev.fingers.slice(0, notes.length);
    if (staff === 't' || (g.staffs.length === 1)) {
      const base = Math.min(Math.min(...ys) - (up && ev.kind !== 'w' ? 40 : 12), top - 9);
      [...fs].reverse().forEach((f, k) => els.push(<text key={'fg' + k} x={x} y={base - k * 11} className="fing" fill={fingerColor} textAnchor="middle">{f}</text>));
    } else {
      const base = Math.max(Math.max(...ys) + (!up && ev.kind !== 'w' ? 44 : 18), top + 40 + 17);
      fs.slice().reverse().forEach((f, k) => els.push(<text key={'fg' + k} x={x} y={base + k * 11} className="fing" fill={fingerColor} textAnchor="middle">{f}</text>));
    }
  }
  return <g>{els}</g>;
}

export function StaffHeader({ g, keyObj, time, width, showTime = true }) {
  const sig = keySig(keyObj);
  const steps = sig > 0 ? SIG_STEPS.sharp.slice(0, sig) : SIG_STEPS.flat.slice(0, -sig);
  const glyph = sig > 0 ? '♯' : '♭';
  return (
    <svg width={width} height={g.H} viewBox={`0 0 ${width} ${g.H}`} className="hdr">
      {g.staffs.map((s) => {
        const top = s === 't' ? g.T0 : g.B0;
        return (
          <g key={s}>
            {[0, 1, 2, 3, 4].map((l) => <line key={l} x1="0" x2={width} y1={top + l * SP} y2={top + l * SP} stroke="var(--line)" strokeWidth="1.1" />)}
            {s === 't'
              ? <text x="6" y={top + 30} className="mus" fontSize="40" fill="var(--ink)">𝄞</text>
              : <text x="6" y={top + 30} className="mus" fontSize="40" fill="var(--ink)">𝄢</text>}
            {steps.map((st, i) => (
              <text key={i} x={42 + i * 10} y={stepY(g, s, s === 't' ? st : st - 14) + (sig > 0 ? -9 : -12)} className="mus" fontSize="30" fill="var(--ink)" textAnchor="middle" dominantBaseline="central">{glyph}</text>
            ))}
            {showTime && time && (
              <g className="tsig" fill="var(--ink)">
                <text x={54 + steps.length * 10} y={top + 10} textAnchor="middle" dominantBaseline="central">{time[0]}</text>
                <text x={54 + steps.length * 10} y={top + 30} textAnchor="middle" dominantBaseline="central">{time[1]}</text>
              </g>
            )}
          </g>
        );
      })}
      {g.staffs.length === 2 && <line x1="1" x2="1" y1={g.T0} y2={g.B0 + 40} stroke="var(--line)" strokeWidth="1.4" />}
    </svg>
  );
}
export const headerWidth = (keyObj, showTime = true) => 56 + Math.abs(keySig(keyObj)) * 10 + (showTime ? 18 : 0);

// The scrolling body of notes.
export function StaffBody({ piece, g, cur, status, names, noFinal = false }) {
  const W = piece.width + 400;
  const bottom = g.staffs.includes('b') ? g.B0 + 40 : g.T0 + 40;
  const topY = g.staffs.includes('t') ? g.T0 : g.B0;
  return (
    <svg width={W} height={g.H} viewBox={`0 0 ${W} ${g.H}`} className="body">
      {g.staffs.map((s) => {
        const top = s === 't' ? g.T0 : g.B0;
        return [0, 1, 2, 3, 4].map((l) => <line key={s + l} x1="-3000" x2={W} y1={top + l * SP} y2={top + l * SP} stroke="var(--line)" strokeWidth="1.1" />);
      })}
      {piece.barX.map((bx, i) => <line key={'b' + i} x1={bx} x2={bx} y1={topY} y2={bottom} stroke="var(--line2)" strokeWidth="1.3" />)}
      {!noFinal && <line x1={piece.endX} x2={piece.endX} y1={topY} y2={bottom} stroke="var(--line2)" strokeWidth="1.3" />}
      {!noFinal && <line x1={piece.endX + 5} x2={piece.endX + 5} y1={topY} y2={bottom} stroke="var(--line2)" strokeWidth="3.5" />}
      {cur >= 0 && piece.slices[cur] && (
        <rect x={piece.slices[cur].x - 19} y={topY - 30} width="38" height={bottom - topY + 60} rx="14" fill="var(--honey)" opacity="0.14" className="hi" />
      )}
      {piece.slices.map((s) => {
        const st = status[s.i];
        const isCur = s.i === cur;
        const color = isCur ? 'var(--honey)' : st === 'ok' ? 'var(--sage)' : st === 'miss' ? 'var(--rose)' : st === 'off' ? 'var(--ink3)' : 'var(--ink)';
        const fc = isCur ? 'var(--honey)' : 'var(--ink2)';
        return (
          <g key={s.i} className={isCur ? 'cur' : ''}>
            {s.sym && <text x={s.x - 6} y={topY - 46 - Math.max(0, ((s.rh?.fingers?.length || (g.staffs.length === 1 ? s.lh?.fingers?.length : 0) || 0) - 1) * 11)} className="sym" fill={isCur ? 'var(--honey)' : 'var(--ink2)'}>{pretty(s.sym)}</text>}
            {s.rh && <Event ev={s.rh} x={s.x} g={g} color={color} fingerColor={fc} names={names} hideRests={piece.hideRests} />}
            {s.lh && <Event ev={s.lh} x={s.x} g={g} color={color} fingerColor={fc} names={names} single hideRests={piece.hideRests} />}
          </g>
        );
      })}
    </svg>
  );
}

// Full staff with fixed header and a track that slides left.
export default function Staff({ piece, cur, status, names, ref, focus = 0.24, pannable = true }) {
  const box = useRef(null);
  const track = useRef(null);
  const [size, setSize] = useState({ w: 600, h: 300 });
  const [pan, setPan] = useState(0);
  const drag = useRef(null);
  const g = useMemo(() => geometry(piece.staves), [piece.staves]);
  const hw = headerWidth(piece.key);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const scale = Math.min(size.h / g.H, 2.6);
  const playX = (hw + 30) * scale + (size.w - (hw + 30) * scale) * focus;
  const curX = piece.slices[Math.max(cur, 0)]?.x ?? 0;
  const place = (x, animate, extra = 0) => {
    if (!track.current) return;
    track.current.style.transition = animate ? 'transform 520ms cubic-bezier(.3,.7,.3,1)' : 'none';
    track.current.style.transform = `translate3d(${playX - x * scale + extra}px,0,0)`;
  };
  useImperativeHandle(ref, () => ({ place }), [playX, scale]);
  // whenever the music moves on, snap back to where you are
  useEffect(() => { setPan(0); }, [cur]);
  useEffect(() => {
    if (track.current && track.current.dataset.flow !== '1') place(curX, !drag.current?.moving, pan);
  });
  const clamp = (v) => Math.max(-(piece.endX - curX) * scale - 40, Math.min(curX * scale + 20, v));
  const flowing = () => track.current?.dataset.flow === '1';
  const onDown = (e) => {
    if (!pannable || flowing()) return;
    drag.current = { x: e.clientX, start: pan, moving: false, id: e.pointerId };
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moving && Math.abs(dx) > 8) { d.moving = true; box.current.setPointerCapture?.(d.id); }
    if (d.moving) setPan(clamp(d.start + dx));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moving) { box.current.dataset.swallow = '1'; setTimeout(() => { if (box.current) box.current.dataset.swallow = ''; }, 50); }
  };
  const onClickCapture = (e) => { if (box.current?.dataset.swallow === '1') { e.stopPropagation(); e.preventDefault(); } };
  const onWheel = (e) => {
    if (!pannable || flowing()) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (d) setPan((p) => clamp(p - d));
  };
  return (
    <div className="staff" ref={box} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={onClickCapture} onWheel={onWheel} style={pannable ? { touchAction: 'pan-y', cursor: 'grab' } : undefined}>
      <div className="track" ref={track} style={{ transformOrigin: '0 0' }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: (piece.width + 400) }}>
          <StaffBody piece={piece} g={g} cur={cur} status={status} names={names} />
        </div>
      </div>
      <div className="hdrwrap" style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        <StaffHeader g={g} keyObj={piece.key} time={piece.time} width={hw + 30} />
      </div>
      {pan !== 0 && <button className="backbtn" onClick={(e) => { e.stopPropagation(); setPan(0); }}>{cur >= 0 ? 'Back to where I was' : 'Back to the start'}</button>}
    </div>
  );
}
