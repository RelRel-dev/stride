import { useEffect, useMemo, useRef, useState } from 'react';
import { StaffBody, StaffHeader, geometry, headerWidth } from '../components/Staff.jsx';
import { keyLabel } from '../music/theory.js';
import * as A from '../audio/engine.js';
import { getSettings, setSettings } from '../store.js';

// Split a laid-out piece into systems (lines of music) that fill a given width,
// stretching each line so its bars reach the right edge, like printed music.
function makeSystems(piece, availUnits) {
  const first = piece.slices[0]?.x ?? 0;
  const edges = [first - 22, ...piece.barX, piece.endX];
  const bars = [];
  for (let i = 0; i + 1 < edges.length; i++) bars.push([edges[i], edges[i + 1]]);
  const systems = [];
  let i = 0;
  while (i < bars.length) {
    let j = i, w = 0;
    while (j < bars.length && (j === i || w + (bars[j][1] - bars[j][0]) <= availUnits)) { w += bars[j][1] - bars[j][0]; j++; }
    const x0 = bars[i][0], x1 = bars[j - 1][1];
    const last = j >= bars.length;
    const k = last && w < availUnits * 0.6 ? 1.15 : Math.min(1.8, availUnits / w);
    const map = (x) => 14 + (x - x0) * k;
    const slices = piece.slices.filter((s) => s.x >= x0 && s.x < x1).map((s) => ({ ...s, x: map(s.x) }));
    const barX = piece.barX.filter((b) => b > x0 + 1 && b < x1 - 1).map(map);
    systems.push({
      first: i === 0, last,
      piece: { ...piece, slices, barX, endX: map(x1), width: availUnits + 20 },
      endBar: last ? null : map(x1),
    });
    i = j;
  }
  return systems;
}

export default function Sheet({ nav, piece, title }) {
  const box = useRef(null);
  const [size, setSize] = useState({ w: 900, h: 600 });
  const [zoom, setZoom] = useState(getSettings().sheetZoom || 1);
  const [names, setNames] = useState(false);
  const [page, setPage] = useState(0);
  const g = useMemo(() => geometry(piece.staves), [piece.staves]);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(box.current);
    A.keepAwake(true);
    return () => { ro.disconnect(); A.keepAwake(false); };
  }, []);

  // each line of music is cropped to what it draws: chord names and fingering above, left-hand fingering below
  const topStaff = g.staffs.includes('t') ? g.T0 : g.B0;
  const botStaff = g.staffs.includes('b') ? g.B0 + 40 : g.T0 + 40;
  const yTop = topStaff - 56, yBot = botStaff + 28, contentH = yBot - yTop;
  // staff size: as big as fits three lines a page on a tablet, two on a phone (or by width), then the zoom buttons adjust
  const lines = size.h > 500 ? 3 : 2;
  const base = Math.max(0.5, Math.min(1.25, size.w / 1100, (size.h - 12) / (lines * contentH)));
  const scale = base * zoom;
  const hwFirst = headerWidth(piece.key, true) + 10, hw = headerWidth(piece.key, false) + 10;
  const availUnits = Math.max(200, size.w / scale - hwFirst - 8);
  const systems = useMemo(() => makeSystems(piece, availUnits), [piece, availUnits]);
  const sysH = contentH * scale;
  const perPage = Math.max(1, Math.floor((size.h - 8) / sysH));
  const pages = [];
  for (let i = 0; i < systems.length; i += perPage) pages.push(systems.slice(i, i + perPage));
  const pg = Math.min(page, pages.length - 1);

  const flip = (d) => setPage((p) => Math.max(0, Math.min(pages.length - 1, Math.min(p, pages.length - 1) + d)));
  useEffect(() => {
    // arrow keys, space, Page Up/Down: works with Bluetooth page-turner pedals
    const onKey = (e) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); flip(1); }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); flip(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const drag = useRef(null);
  const onDown = (e) => { drag.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return flip(dx < 0 ? 1 : -1);
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      const r = box.current.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      if (fx > 0.72) flip(1); else if (fx < 0.28) flip(-1);
    }
  };
  const setZ = (z) => { const v = Math.max(0.6, Math.min(1.8, z)); setZoom(v); setSettings({ sheetZoom: v }); setPage(0); };

  return (
    <div className="page sheet">
      <header className="topbar">
        <button className="icon" onClick={nav.back} aria-label="Back">←</button>
        <div className="ptitle"><b>{title}</b><span>{keyLabel(piece.key)} · {piece.time[0]}/{piece.time[1]} · ♩ {piece.tempo}</span></div>
        <div className="spacer" />
        <button className={'chip' + (names ? ' on' : '')} onClick={() => setNames(!names)}>Names</button>
        <div className="seg" role="group" aria-label="Size">
          <button onClick={() => setZ(zoom / 1.15)} aria-label="Smaller">A−</button>
          <button onClick={() => setZ(zoom * 1.15)} aria-label="Bigger">A+</button>
        </div>
      </header>
      <div className="sheetbox" ref={box} onPointerDown={onDown} onPointerUp={onUp} style={{ touchAction: 'pan-y' }}>
        <div className="pages" style={{ transform: `translate3d(${-pg * 100}%,0,0)` }}>
          {pages.map((sys, pi) => (
            <div className="sheetpage" key={pi} aria-hidden={pi !== pg}>
              {sys.map((s, k) => {
                const hW = s.first ? hwFirst : hw;
                return (
                  <div className="system" key={k} style={{ height: sysH }}>
                    <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', position: 'absolute', left: 0, top: -yTop * scale }}>
                      <StaffHeader g={g} keyObj={piece.key} time={piece.time} width={hW} showTime={s.first} />
                    </div>
                    <div className="sysbody" style={{ left: hW * scale, width: size.w - hW * scale, top: -yTop * scale, height: g.H * scale }}>
                      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: s.piece.width }}>
                        <StaffBody piece={s.piece} g={g} cur={-1} status={{}} names={names} noFinal={!s.last} />
                      </div>
                    </div>
                    {s.endBar != null && <span className="sysend" style={{ left: hW * scale + s.endBar * scale - 1, top: (topStaff - yTop) * scale, height: (botStaff - topStaff) * scale }} />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <footer className="sheetfoot">
        <button className="ghost sm" onClick={() => flip(-1)} disabled={pg === 0}>‹ Back</button>
        <span>Page {pg + 1} of {pages.length}</span>
        <button className="ghost sm" onClick={() => flip(1)} disabled={pg >= pages.length - 1}>Next ›</button>
      </footer>
    </div>
  );
}
