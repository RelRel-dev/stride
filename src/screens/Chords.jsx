import { useMemo, useState } from 'react';
import { Page } from './Screens.jsx';
import Staff from '../components/Staff.jsx';
import Keyboard from '../components/Keyboard.jsx';
import { buildPiece } from '../music/piece.js';
import { chordPiece, rootVoicing } from '../music/builders.js';
import { QUALITIES, Q, chordFingers, INTERVAL_NAMES, keysContaining, keyColor, keyCircleIdx, keyLabel, pretty, pcName, spell, circleIdx, parseNote } from '../music/theory.js';
import * as A from '../audio/engine.js';

const COMMON = ['maj', 'min', '7', 'maj7', 'm7'];
const SHORT = { maj: 'Major', min: 'Minor', 7: '7', maj7: 'Maj 7', m7: 'Minor 7' };
const KEYS = [
  { pc: 0, n: ['C'] }, { pc: 1, n: ['C#', 'Db'], b: 1 }, { pc: 2, n: ['D'] }, { pc: 3, n: ['D#', 'Eb'], b: 2 }, { pc: 4, n: ['E'] },
  { pc: 5, n: ['F'] }, { pc: 6, n: ['F#', 'Gb'], b: 4 }, { pc: 7, n: ['G'] }, { pc: 8, n: ['G#', 'Ab'], b: 5 }, { pc: 9, n: ['A'] },
  { pc: 10, n: ['A#', 'Bb'], b: 6 }, { pc: 11, n: ['B'] },
];
const ALIAS = {
  '': 'maj', maj: 'maj', major: 'maj', m: 'min', mi: 'min', min: 'min', minor: 'min', '-': 'min', dim: 'dim', o: 'dim', '°': 'dim',
  aug: 'aug', '+': 'aug', sus2: 'sus2', sus4: 'sus4', sus: 'sus4', 7: '7', dom7: '7', maj7: 'maj7', ma7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7',
  m7: 'm7', min7: 'm7', '-7': 'm7', m7b5: 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', dim7: 'dim7', o7: 'dim7', '°7': 'dim7', '7sus4': '7sus4', '7sus': '7sus4',
  6: '6', m6: 'm6', min6: 'm6', add9: 'add9', add2: 'add9', 9: '9', maj9: 'maj9', m9: 'm9', min9: 'm9',
};
export function parseTyped(text) {
  const t = text.trim().replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\s+/g, '');
  const m = /^([a-gA-G])([#b]?)(.*)$/.exec(t);
  if (!m) return null;
  const root = m[1].toUpperCase() + m[2];
  let q = m[3];
  if (/^M(7|9)?$/.test(q) && q !== 'm') q = q === 'M' ? 'maj' : 'maj' + q.slice(1);
  const qid = ALIAS[q] ?? ALIAS[q.toLowerCase()];
  if (!qid) return null;
  return { root, qid };
}

// Five fingers of one hand; fingers in use are filled with the note they play.
function Hand({ hand, fingerNotes }) {
  const xs = [34, 72, 104, 136, 166];
  const tips = [78, 34, 24, 34, 58];
  const X = (x) => (hand === 'rh' ? x : 200 - x);
  return (
    <svg viewBox="0 0 200 182" className="hand" role="img" aria-label={(hand === 'rh' ? 'Right' : 'Left') + ' hand fingering'}>
      <path d={`M${X(22)} 120 Q ${X(20)} 176 ${X(70)} 178 L ${X(160)} 178 Q ${X(184)} 176 ${X(182)} 120 Z`} fill="var(--panel2)" />
      {xs.map((x, i) => {
        const f = i + 1, note = fingerNotes[f], on = !!note;
        const w = f === 1 ? 26 : 24;
        return (
          <g key={f} transform={f === 1 ? `rotate(${hand === 'rh' ? -24 : 24} ${X(x)} 130)` : undefined}>
            <rect x={X(x) - w / 2} y={tips[i]} width={w} height={136 - tips[i]} rx={w / 2} fill={on ? 'var(--honey)' : 'var(--panel2)'} stroke="var(--bg)" strokeWidth="2" />
            <text x={X(x)} y={tips[i] + 18} textAnchor="middle" className="hfn" fill={on ? '#2a1d12' : 'var(--ink3)'}>{f}</text>
            {on && <text x={X(x)} y={tips[i] - 6} textAnchor="middle" className="hnote">{note}</text>}
          </g>
        );
      })}
      <text x="100" y="166" textAnchor="middle" className="hlabel">{hand === 'rh' ? 'Right hand' : 'Left hand'}</text>
    </svg>
  );
}

export default function Chords({ nav, init }) {
  const [root, setRoot] = useState(init?.root || 'C');
  const [qid, setQid] = useState(init?.qid || 'maj');
  const [sharp, setSharp] = useState(false);
  const [more, setMore] = useState(false);
  const [hand, setHand] = useState('rh');
  const [typed, setTyped] = useState('');
  const [miss, setMiss] = useState(false);

  const notes = rootVoicing(root, qid, hand === 'rh' ? 60 : 40);
  const shown = hand === 'lh' ? notes.slice(0, 4) : notes;
  const fingers = chordFingers(shown, hand);
  const fingerNotes = Object.fromEntries(shown.map((n, i) => [fingers[i], pcName(n)]));
  const fingerByMidi = Object.fromEntries(shown.map((n, i) => [n.midi, fingers[i]]));
  const sym = root + Q[qid].sym;
  const piece = useMemo(() => buildPiece({
    id: 'cv', key: { tonic: 'C', mode: 'major' }, time: [4, 4], staves: hand === 'rh' ? 'treble' : 'bass', spacing: 0.4,
    [hand]: `@${sym} [${shown.map((n) => spell(n) + n.oct).join(' ')}]w:${fingers.join(',')} | ${shown.map((n, i) => spell(n) + n.oct + 'q:' + fingers[i]).join(' ')}`,
  }), [sym, hand]);
  const keys = keysContaining(root, qid);
  const rootPc = parseNote(root + '4').midi % 12;
  const pick = (k) => setRoot(k.n.length > 1 ? (sharp ? k.n[0] : k.n[1]) : k.n[0]);
  const onType = (v) => {
    setTyped(v);
    const r = v.trim() ? parseTyped(v) : null;
    setMiss(!!v.trim() && !r);
    if (r) { setRoot(r.root); setQid(r.qid); if (!COMMON.includes(r.qid)) setMore(true); }
  };
  const play = () => {
    const c = A.getCtx();
    A.playChord(shown.map((n) => n.midi), 0, 1.4, 0);
    shown.forEach((n, i) => A.playNote(n.midi, c.currentTime + 1.5 + i * 0.3, 0.45));
  };
  const from = shown[0].midi - (shown[0].midi % 12);

  return (
    <Page title="Chords" nav={nav} className="chordspage" right={<button className="chip" onClick={() => nav.go('namechord')}>What chord is this?</button>}>
      <div className="finder">
        <label className="search">
          <span className="glabel">Find a chord</span>
          <input id="chord-search" type="text" inputMode="text" autoComplete="off" autoCapitalize="off" spellCheck="false" placeholder="Type it: Cm7, F#dim, Bbmaj9" value={typed} onChange={(e) => onType(e.target.value)} />
          {miss && <small className="err">Not sure what chord that is. Try something like Ebm7.</small>}
        </label>
        <div className="pianopick" role="group" aria-label="Root note">
          {KEYS.filter((k) => !k.b).map((k) => (
            <button key={k.pc} className={'wk' + (k.pc === rootPc ? ' on' : '')} style={{ '--kc': keyColor(circleIdx(k.pc), 66, 34) }} onClick={() => pick(k)}>{k.n[0]}</button>
          ))}
          {KEYS.filter((k) => k.b).map((k) => (
            <button key={k.pc} className={'bk' + (k.pc === rootPc ? ' on' : '')} style={{ left: `calc(${(k.b / 7) * 100}% - 6.4%)`, '--kc': keyColor(circleIdx(k.pc), 66, 34) }} onClick={() => pick(k)}>{pretty(sharp ? k.n[0] : k.n[1])}</button>
          ))}
        </div>
        <div className="typerow">
          {COMMON.map((id) => <button key={id} className={'chip' + (id === qid ? ' on' : '')} onClick={() => setQid(id)}>{SHORT[id]}</button>)}
          <button className={'chip' + (more ? ' on' : '')} onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Fewer types' : 'More types'}</button>
          <button className="chip" onClick={() => setSharp(!sharp)}>{sharp ? 'Spell with ♯' : 'Spell with ♭'}</button>
        </div>
        {more && (
          <div className="moretypes">
            {['Triads', 'Sevenths', 'Color'].map((g) => (
              <div key={g} className="typerow"><span className="glabel">{g}</span>
                {QUALITIES.filter((q) => q.group === g && !COMMON.includes(q.id)).map((q) => <button key={q.id} className={'chip' + (q.id === qid ? ' on' : '')} onClick={() => setQid(q.id)}>{q.name}</button>)}
              </div>
            ))}
          </div>
        )}
      </div>

      <section className="chordcard">
        <div className="cc-left">
          <h2>{pretty(sym)} <span>{pretty(root)} {Q[qid].name.toLowerCase()}</span></h2>
          <div className="cv-staff"><Staff piece={piece} cur={-1} status={{}} focus={0.08} /></div>
          <Keyboard from={from} to={Math.max(from + 23, shown[shown.length - 1].midi + 1)} lit={shown.map((n) => n.midi)} fingers={fingerByMidi} />
        </div>
        <div className="cc-right">
          <div className="seg" role="group" aria-label="Hand">
            <button className={hand === 'rh' ? 'on' : ''} onClick={() => setHand('rh')}>Right hand</button>
            <button className={hand === 'lh' ? 'on' : ''} onClick={() => setHand('lh')}>Left hand</button>
          </div>
          <Hand hand={hand} fingerNotes={fingerNotes} />
          <ul className="tones">
            {shown.map((n, i) => <li key={i}><b>{pcName(n)}</b><span>{INTERVAL_NAMES[Q[qid].iv[i].join(',')]}</span><em>finger {fingers[i]}</em></li>)}
          </ul>
          {hand === 'lh' && notes.length > 4 && <p className="fine">The left hand plays the bottom four notes; the right hand adds the 9th on top.</p>}
          <div className="row">
            <button className="primary" onClick={() => nav.go('play', { piece: chordPiece(root, qid, hand) })}>Practice it</button>
            <button className="ghost" onClick={play}>Hear it</button>
          </div>
        </div>
      </section>

      <h3>Keys this chord lives in</h3>
      {keys.length ? (
        <div className="keylist">{keys.map(({ key, numeral }) => <span key={key.tonic + key.mode} className="kchip2" style={{ '--kc': keyColor(keyCircleIdx(key), 64, 34) }}><b>{numeral}</b> in {keyLabel(key)}</span>)}</div>
      ) : <p className="fine">This one isn’t built from a plain major or natural minor scale. It shows up as a borrowed or passing chord, which is exactly why it sounds spicy.</p>}
    </Page>
  );
}
