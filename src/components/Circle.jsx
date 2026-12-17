import { CIRCLE_MAJ, CIRCLE_MIN, keyColor, pretty } from '../music/theory.js';

const rad = (d) => (d * Math.PI) / 180;
const pt = (r, a) => [100 + r * Math.cos(rad(a)), 100 + r * Math.sin(rad(a))];
function wedge(r1, r2, a1, a2) {
  const [x1, y1] = pt(r2, a1), [x2, y2] = pt(r2, a2), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r1, a1);
  return `M${x1},${y1} A${r2},${r2} 0 0 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 0 0 ${x4},${y4} Z`;
}

// Circle of fifths. Majors outside, relative minors inside. Each key has its own soft hue.
export default function Circle({ sel = null, selMinor = false, hi = [], path = [], onPick, labels = true, center }) {
  const isHi = (i, m) => hi.some((h) => h && h.idx === i && !!h.minor === m);
  const ang = (i) => -90 + i * 30;
  const pathPts = path.filter(Boolean).map((p) => pt(p.minor ? 51 : 80, ang(p.idx)));
  return (
    <svg viewBox="0 0 200 200" className="circle" role="img" aria-label="Circle of fifths">
      {CIRCLE_MAJ.map((k, i) => {
        const a1 = ang(i) - 15 + 0.8, a2 = ang(i) + 15 - 0.8;
        const s = sel === i && !selMinor, h = isHi(i, false);
        const sm = sel === i && selMinor, hm = isHi(i, true);
        const [tx, ty] = pt(81, ang(i));
        const [mx, my] = pt(51, ang(i));
        return (
          <g key={k}>
            <path d={wedge(65, 97, a1, a2)} fill={keyColor(i, s || h ? 68 : 30, s || h ? 42 : 22)} stroke={s ? 'var(--ink)' : 'none'} strokeWidth="1.2"
              className={onPick ? 'tap' : ''} onClick={onPick ? () => onPick(i, false) : undefined} />
            <path d={wedge(38, 64, a1, a2)} fill={keyColor(i, sm || hm ? 62 : 22, sm || hm ? 40 : 18)} stroke={sm ? 'var(--ink)' : 'none'} strokeWidth="1.2"
              className={onPick ? 'tap' : ''} onClick={onPick ? () => onPick(i, true) : undefined} />
            {labels && <text x={tx} y={ty} className={'cl' + (s || h ? ' on' : '')} textAnchor="middle" dominantBaseline="central">{pretty(k)}</text>}
            {labels && <text x={mx} y={my} className={'cl sm' + (sm || hm ? ' on' : '')} textAnchor="middle" dominantBaseline="central">{pretty(CIRCLE_MIN[i])}m</text>}
          </g>
        );
      })}
      {pathPts.length > 1 && (
        <polyline points={pathPts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" opacity="0.75" className="cpath" />
      )}
      {pathPts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === 0 ? 3.4 : 2.4} fill="var(--ink)" opacity="0.85" />)}
      {center && <text x="100" y="100" className="cc" textAnchor="middle" dominantBaseline="central">{center}</text>}
    </svg>
  );
}
