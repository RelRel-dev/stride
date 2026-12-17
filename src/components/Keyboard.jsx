// A small piano keyboard diagram with lit keys and optional finger numbers.
const BLACK = [1, 3, 6, 8, 10];
export default function Keyboard({ from = 48, to = 72, lit = [], fingers = {}, color = 'var(--honey)' }) {
  const whites = [];
  for (let m = from; m <= to; m++) if (!BLACK.includes(m % 12)) whites.push(m);
  const W = 22, H = 86;
  const xOfWhite = (m) => whites.indexOf(m) * W;
  const keys = [];
  for (const m of whites) {
    const on = lit.includes(m);
    keys.push(
      <g key={m}>
        <rect x={xOfWhite(m) + 0.5} y="0.5" width={W - 1} height={H} rx="3" fill={on ? color : 'var(--key)'} stroke="var(--bg)" />
        {m % 12 === 0 && <text x={xOfWhite(m) + W / 2} y={H - 8} className="kbl" textAnchor="middle">C{Math.floor(m / 12) - 1}</text>}
        {on && fingers[m] && <text x={xOfWhite(m) + W / 2} y={H - 24} className="kbf" textAnchor="middle">{fingers[m]}</text>}
      </g>,
    );
  }
  for (let m = from; m <= to; m++) {
    if (!BLACK.includes(m % 12)) continue;
    const x = xOfWhite(m - 1) + W - 7;
    const on = lit.includes(m);
    keys.push(
      <g key={m}>
        <rect x={x} y="0" width="14" height={H * 0.6} rx="2.5" fill={on ? color : 'var(--keyb)'} />
        {on && fingers[m] && <text x={x + 7} y={H * 0.6 - 7} className="kbf dark" textAnchor="middle">{fingers[m]}</text>}
      </g>,
    );
  }
  return <svg className="kb" viewBox={`0 0 ${whites.length * W} ${H + 1}`} role="img" aria-label="Keyboard diagram">{keys}</svg>;
}
