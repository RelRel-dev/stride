import { useEffect, useMemo, useRef, useState } from 'react';
import { SONGS, CATEGORIES } from '../music/songs.js';
import { buildPiece } from '../music/piece.js';
import { changesPiece, warmupPiece, arpeggioPiece, chordPiece, PROGRESSIONS, progressionPiece, progressionChords, TECHNIQUES, techniquePiece, rootVoicing } from '../music/builders.js';
import {
  keyLabel, keySig, keyCircleIdx, keyColor, pretty, parseChordSym, chordCirclePos, QUALITIES, Q, chordFingers,
  INTERVAL_NAMES, keysContaining, CIRCLE_MAJ, CIRCLE_MIN, diatonic, scale, relMinor, relMajor, pcName, midiLabel, spell,
} from '../music/theory.js';
import Staff from '../components/Staff.jsx';
import Circle from '../components/Circle.jsx';
import Keyboard from '../components/Keyboard.jsx';
import * as A from '../audio/engine.js';
import { getBest, getSettings, setSettings, resetStats } from '../store.js';

export function Page({ title, nav, children, right, className = '' }) {
  return (
    <div className={'page ' + className}>
      <header className="topbar">
        <button className="icon" onClick={nav.back} aria-label="Back">←</button>
        <h1>{title}</h1>
        <div className="spacer" />
        {right}
      </header>
      <div className="scroll">{children}</div>
    </div>
  );
}

export function playPiece(piece, mul = 1) {
  const c = A.getCtx();
  const spb = 60 / (piece.tempo * mul);
  const t0 = c.currentTime + 0.1;
  for (const s of piece.slices) for (const e of [s.rh, s.lh]) if (e && !e.rest) e.notes.forEach((n, k) => A.playNote(n.midi, t0 + s.t * spb + k * 0.01, e.dur * spb * 0.95, e.voice === 'lh' ? 0.4 : 0.5));
  return piece.length * spb;
}

const uniq = (a) => [...new Set(a)];
const songChords = (song) => song.changes ? uniq(song.changes.flat()) : uniq([...(song.rh || '').matchAll(/@(\S+)/g), ...(song.lh || '').matchAll(/@(\S+)/g)].map((m) => m[1]));
const sigText = (key) => {
  const s = keySig(key);
  if (!s) return 'No sharps or flats';
  const order = s > 0 ? ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯', 'B♯'] : ['B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭', 'F♭'];
  const n = Math.abs(s);
  return `${n} ${s > 0 ? 'sharp' : 'flat'}${n > 1 ? 's' : ''}: ${order.slice(0, n).join(' ')}`;
};

/* ---------------- Home ---------------- */
const TILES = [
  { id: 'library', name: 'Songs', sub: 'Gospel, soul, swing, classical', icon: 'song' },
  { id: 'chords', name: 'Chords', sub: 'Every chord, every key', icon: 'chord' },
  { id: 'arps', name: 'Arpeggios', sub: 'Hand position with fingering', icon: 'arp' },
  { id: 'flash', name: 'Flashcards', sub: 'Learns which notes trip you up', icon: 'card' },
  { id: 'circle', name: 'Circle of fifths', sub: 'See how keys connect', icon: 'circle' },
  { id: 'prog', name: 'Progressions', sub: 'Gospel, soul and jazz changes', icon: 'prog' },
  { id: 'tech', name: 'Techniques', sub: 'Thumb crossing, stride, slides', icon: 'tech' },
];
function Icon({ kind }) {
  const h = (x, y, f = 'currentColor') => <ellipse cx={x} cy={y} rx="5" ry="3.6" transform={`rotate(-22 ${x} ${y})`} fill={f} />;
  const lines = [10, 16, 22, 28, 34].map((y) => <line key={y} x1="0" x2="60" y1={y} y2={y} stroke="currentColor" opacity=".25" />);
  const k = {
    song: <>{lines}{h(16, 31)}<line x1="20.5" x2="20.5" y1="31" y2="8" stroke="currentColor" strokeWidth="1.5" />{h(38, 25)}<line x1="42.5" x2="42.5" y1="25" y2="4" stroke="currentColor" strokeWidth="1.5" /><path d="M20.5 8 L42.5 4 L42.5 8 L20.5 12Z" fill="currentColor" /></>,
    chord: <>{lines}{h(30, 34)}{h(30, 28)}{h(30, 22)}{h(30, 16)}</>,
    arp: <>{lines}{h(10, 34)}{h(22, 28)}{h(34, 22)}{h(46, 16)}</>,
    card: <><rect x="12" y="6" width="36" height="30" rx="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><rect x="8" y="10" width="36" height="30" rx="5" fill="var(--panel)" stroke="currentColor" strokeWidth="1.5" />{h(26, 25)}</>,
    circle: <>{[...Array(12)].map((_, i) => <circle key={i} cx={30 + 15 * Math.cos((i * Math.PI) / 6)} cy={21 + 15 * Math.sin((i * Math.PI) / 6)} r="3.2" fill={keyColor(i, 68, 40)} />)}</>,
    prog: <><path d="M8 30 C 18 8, 30 8, 34 22 S 48 34, 54 12" fill="none" stroke="currentColor" strokeWidth="1.6" />{[8, 34, 54].map((x, i) => <circle key={i} cx={x} cy={[30, 22, 12][i]} r="3.4" fill="currentColor" />)}</>,
    tech: <><path d="M14 36 v-16 a3 3 0 0 1 6 0 v-6 a3 3 0 0 1 6 0 v-2 a3 3 0 0 1 6 0 v4 a3 3 0 0 1 6 0 v14 c0 6 -4 8 -9 8 h-6 c-5 0 -9 -2 -9 -2z" fill="none" stroke="currentColor" strokeWidth="1.5" /></>,
  }[kind];
  return <svg viewBox="0 0 60 42" className="ticon" aria-hidden="true">{k}</svg>;
}

export function Home({ nav }) {
  return (
    <div className="page home">
      <div className="scroll">
        <section className="hero">
          <div className="brand">
            <h1>Stride</h1>
            <p>Read music at the piano. Prop your phone on the stand, play what glows, and the music follows you.</p>
            <div className="row">
              <button className="primary" onClick={() => nav.go('library')}>Pick a song</button>
              <button className="ghost" onClick={() => nav.go('settings')}>Mic check</button>
            </div>
          </div>
          <HeroStaff />
        </section>
        <section className="tiles">
          {TILES.map((t) => (
            <button key={t.id} className="tile" onClick={() => nav.go(t.id)}>
              <Icon kind={t.icon} />
              <b>{t.name}</b>
              <span>{t.sub}</span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
function HeroStaff() {
  const piece = useMemo(() => buildPiece({ id: 'hero', key: { tonic: 'D', mode: 'major' }, time: [3, 4], tempo: 66, rh: 'rq F#5q:3 A5q:5 | G5q:4 F#5q:3 C#5q:2 | B4q:1 C#5q:2 D5q:3 | A4h.:1', lh: '@Gmaj7 G2q:5 [B3 D4 F#4]h:3,2,1 | @Dmaj7 D2q [A3 C#4 F#4]h | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h' }), []);
  return <div className="herostaff"><Staff piece={piece} cur={4} status={{ 1: 'ok', 2: 'ok', 3: 'ok' }} focus={0.3} /></div>;
}

/* ---------------- Library ---------------- */
export function Library({ nav }) {
  return (
    <Page title="Songs" nav={nav}>
      {CATEGORIES.map((c) => (
        <section key={c.id} className="cat">
          <h2>{c.name} <span>{c.note}</span></h2>
          <div className="cards">
            {SONGS.filter((s) => s.cat === c.id).map((s) => <SongCard key={s.id} song={s} onClick={() => nav.go('song', { song: s })} />)}
          </div>
        </section>
      ))}
      <p className="fine">Arrangements are simplified for reading practice. Everything here is public domain.</p>
    </Page>
  );
}
function SongCard({ song, onClick }) {
  const ki = keyCircleIdx(song.key);
  const chords = songChords(song);
  const best = getBest('song:' + song.id);
  return (
    <button className="card song" onClick={onClick} style={{ '--kc': keyColor(ki, 66, 34) }}>
      <div className="sc-top">
        <div>
          <b>{song.title}</b>
          <span className="by">{song.by}</span>
          {song.draft && <span className="tag">Draft melody</span>}
          {song.changesOnly && <span className="tag soft">Chord changes</span>}
        </div>
        <div className="minic"><Circle sel={ki} selMinor={song.key.mode === 'minor'} hi={chords.map(chordCirclePos)} labels={false} /></div>
      </div>
      <div className="meta">
        <span className="kchip">{keyLabel(song.key)}</span>
        <span>{song.time[0]}/{song.time[1]}</span>
        <span>♩ {song.tempo}</span>
        <span className="lvl" aria-label={`Level ${song.level} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= song.level ? 'on' : ''} />)}</span>
      </div>
      <div className="chordrow">{chords.length ? chords.slice(0, 7).map((c) => <span key={c}>{pretty(c)}</span>) : <span className="muted">Melody only</span>}</div>
      {(best.wait || best.flow) && <div className="bestline">Best {best.wait ? `wait ${best.wait}%` : ''} {best.flow ? `flow ${best.flow}%` : ''}</div>}
    </button>
  );
}

export function SongDetail({ nav, song }) {
  const piece = useMemo(() => (song.changes ? changesPiece(song) : buildPiece({ ...song, id: 'song:' + song.id })), [song]);
  const warm = useMemo(() => warmupPiece(song, piece), [song, piece]);
  const chords = songChords(song);
  const ki = keyCircleIdx(song.key);
  const playSong = () => nav.go('play', { piece });
  const playWarm = () => nav.go('play', { piece: warm, next: { label: 'Start the song', go: () => nav.replace('play', { piece }) } });
  const rel = song.key.mode === 'minor' ? `Relative major: ${pretty(relMajor(song.key.tonic))}` : `Relative minor: ${pretty(relMinor(song.key.tonic))} minor`;
  return (
    <Page title={song.title} nav={nav} className="detail">
      <div className="split">
        <div className="col">
          <p className="lede">{song.blurb}</p>
          <dl className="facts">
            <div><dt>Key</dt><dd>{keyLabel(song.key)}<small>{sigText(song.key)} · {rel}</small></dd></div>
            <div><dt>Time</dt><dd>{song.time[0]}/{song.time[1]}<small>{song.time[0]} {song.time[1] === 8 ? 'eighth' : 'quarter'}-note beats per bar{song.pickup ? ` · starts with a ${song.pickup}-beat pickup` : ''}</small></dd></div>
            <div><dt>Tempo</dt><dd>♩ = {song.tempo}<small>Flow mode can slow this down</small></dd></div>
            <div><dt>By</dt><dd>{song.by}</dd></div>
          </dl>
          {chords.length > 0 && (
            <>
              <h3>Chords in this song</h3>
              <div className="chordrow big">{chords.map((c) => <button key={c} className="chordchip" style={{ '--kc': keyColor((chordCirclePos(c) || { idx: 0 }).idx, 66, 34) }} onClick={() => { const p = parseChordSym(c); if (p) A.playChord(rootVoicing(p.root, p.qid, 55).map((n) => n.midi), 0, 1.6, 0.03); }}>{pretty(c)}</button>)}</div>
            </>
          )}
          <div className="row">
            <button className="primary" onClick={playWarm}>Warm up first</button>
            <button className="ghost" onClick={playSong}>Straight to the song</button>
          </div>
          <p className="fine">The warm-up plays the {song.key.mode} arpeggio of the key with fingering, then each chord broken up and together.</p>
        </div>
        <div className="col circlecol">
          <Circle sel={ki} selMinor={song.key.mode === 'minor'} hi={chords.map(chordCirclePos)} path={chords.map(chordCirclePos)} center={pretty(song.key.tonic) + (song.key.mode === 'minor' ? 'm' : '')} />
          <p className="fine">The line traces the song’s chords around the circle. Close together means a simple, homey progression.</p>
        </div>
      </div>
    </Page>
  );
}

/* ---------------- Chords ---------------- */
const ROOTS_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const ROOTS_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'Gb', 'G', 'G#', 'A', 'A#', 'B'];

export function Chords({ nav }) {
  const [ri, setRi] = useState(0);
  const [sharp, setSharp] = useState(false);
  const [qid, setQid] = useState('maj');
  const root = (sharp ? ROOTS_SHARP : ROOTS_FLAT)[ri];
  const notes = rootVoicing(root, qid, 60);
  const fRh = chordFingers(notes.length > 5 ? notes.slice(0, 5) : notes, 'rh');
  const lhNotes = rootVoicing(root, qid, 48).slice(0, 4);
  const fLh = chordFingers(lhNotes, 'lh');
  const piece = useMemo(() => buildPiece({ id: 'cv', key: { tonic: 'C', mode: 'major' }, time: [4, 4], staves: 'treble', spacing: 0.4, rh: `@${root}${Q[qid].sym} [${notes.map((n) => spell(n) + n.oct).join(' ')}]w:${fRh.join(',')} | ${notes.map((n, i) => spell(n) + n.oct + 'q:' + fRh[i]).join(' ')}` }), [root, qid]);
  const keys = keysContaining(root, qid);
  const fingersMap = Object.fromEntries(notes.map((n, i) => [n.midi, fRh[i]]));
  const groups = uniq(QUALITIES.map((q) => q.group));
  return (
    <Page title="Chords" nav={nav} right={<button className={'chip' + (sharp ? ' on' : '')} onClick={() => setSharp(!sharp)}>{sharp ? '♯ spelling' : '♭ spelling'}</button>}>
      <div className="pick roots">{(sharp ? ROOTS_SHARP : ROOTS_FLAT).map((r, i) => <button key={r} className={'kbtn' + (i === ri ? ' on' : '')} style={{ '--kc': keyColor((i * 7) % 12, 64, 34) }} onClick={() => setRi(i)}>{pretty(r)}</button>)}</div>
      {groups.map((g) => (
        <div key={g} className="pick quals"><span className="glabel">{g}</span>{QUALITIES.filter((q) => q.group === g).map((q) => <button key={q.id} className={'chip' + (q.id === qid ? ' on' : '')} onClick={() => setQid(q.id)}>{q.name}</button>)}</div>
      ))}
      <div className="chordview">
        <div className="cv-staff"><Staff piece={piece} cur={-1} status={{}} focus={0.08} /></div>
        <div className="cv-info">
          <h2>{pretty(root)}{pretty(Q[qid].sym)} <span>{pretty(root)} {Q[qid].name.toLowerCase()}</span></h2>
          <ul className="tones">
            {notes.map((n, i) => <li key={i}><b>{pcName(n)}</b><span>{INTERVAL_NAMES[Q[qid].iv[i].join(',')]}</span><em>RH {fRh[i] ?? '–'} · LH {fLh[i] ?? '–'}</em></li>)}
          </ul>
          <div className="row">
            <button className="primary" onClick={() => nav.go('play', { piece: chordPiece(root, qid, 'rh') })}>Practice right hand</button>
            <button className="ghost" onClick={() => nav.go('play', { piece: chordPiece(root, qid, 'lh') })}>Left hand</button>
            <button className="ghost" onClick={() => { A.playChord(notes.map((n) => n.midi), 0, 1.6, 0.0); notes.forEach((n, i) => A.playNote(n.midi, A.getCtx().currentTime + 1.4 + i * 0.32, 0.5)); }}>Hear it</button>
          </div>
        </div>
      </div>
      <Keyboard from={notes[0].midi - (notes[0].midi % 12)} to={Math.max(notes[0].midi - (notes[0].midi % 12) + 23, notes[notes.length - 1].midi + 1)} lit={notes.map((n) => n.midi)} fingers={fingersMap} />
      <h3>Keys this chord lives in</h3>
      {keys.length ? (
        <div className="keylist">{keys.map(({ key, numeral }) => <span key={key.tonic + key.mode} className="kchip2" style={{ '--kc': keyColor(keyCircleIdx(key), 64, 34) }}><b>{numeral}</b> in {keyLabel(key)}</span>)}</div>
      ) : <p className="fine">This one isn’t built from a plain major or natural minor scale. It shows up as a borrowed or passing chord, which is exactly why it sounds spicy.</p>}
    </Page>
  );
}

/* ---------------- Arpeggios ---------------- */
export function Arpeggios({ nav }) {
  const [minor, setMinor] = useState(false);
  const [i, setI] = useState(0);
  const [hand, setHand] = useState('rh');
  const [oct, setOct] = useState(1);
  const key = { tonic: (minor ? CIRCLE_MIN : CIRCLE_MAJ)[i], mode: minor ? 'minor' : 'major' };
  const piece = useMemo(() => arpeggioPiece(key, hand, oct), [key.tonic, key.mode, hand, oct]);
  return (
    <Page title="Arpeggios" nav={nav}>
      <div className="pick">
        <div className="seg"><button className={!minor ? 'on' : ''} onClick={() => setMinor(false)}>Major</button><button className={minor ? 'on' : ''} onClick={() => setMinor(true)}>Minor</button></div>
        <div className="seg"><button className={hand === 'rh' ? 'on' : ''} onClick={() => setHand('rh')}>Right hand</button><button className={hand === 'lh' ? 'on' : ''} onClick={() => setHand('lh')}>Left hand</button></div>
        <div className="seg"><button className={oct === 1 ? 'on' : ''} onClick={() => setOct(1)}>1 octave</button><button className={oct === 2 ? 'on' : ''} onClick={() => setOct(2)}>2 octaves</button></div>
      </div>
      <div className="pick roots">{(minor ? CIRCLE_MIN : CIRCLE_MAJ).map((k, j) => <button key={k} className={'kbtn' + (j === i ? ' on' : '')} style={{ '--kc': keyColor(j, 64, 34) }} onClick={() => setI(j)}>{pretty(k)}{minor ? 'm' : ''}</button>)}</div>
      <div className="arpview"><Staff piece={piece} cur={-1} status={{}} focus={0.04} /></div>
      <div className="row">
        <button className="primary" onClick={() => nav.go('play', { piece })}>Practice {keyLabel(key)}</button>
        <button className="ghost" onClick={() => playPiece(piece, 1.4)}>Hear it</button>
      </div>
      <p className="fine">Finger numbers sit above (right hand) or below (left hand) each note. Keys are in circle-of-fifths order, so each one adds a sharp or flat. Black-key starts use the common fingering, but if your hand prefers another, go with comfort.</p>
    </Page>
  );
}

/* ---------------- Circle of fifths ---------------- */
export function CircleScreen({ nav }) {
  const [sel, setSel] = useState({ idx: 0, minor: false });
  const [sev, setSev] = useState(false);
  const [hi, setHi] = useState(null);
  const key = { tonic: (sel.minor ? CIRCLE_MIN : CIRCLE_MAJ)[sel.idx], mode: sel.minor ? 'minor' : 'major' };
  const chords = diatonic(key, sev);
  const sc = scale(key);
  const cw = CIRCLE_MAJ[(sel.idx + 1) % 12], ccw = CIRCLE_MAJ[(sel.idx + 11) % 12];
  const songs = SONGS.filter((s) => s.key.tonic === key.tonic && s.key.mode === key.mode);
  const prog = { id: 'diatonic', name: `Chords of ${keyLabel(key)}`, style: 'Circle', rn: sel.minor ? null : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°', 'I'] };
  return (
    <Page title="Circle of fifths" nav={nav} className="circlepage">
      <div className="split">
        <div className="col circlecol big">
          <Circle sel={sel.idx} selMinor={sel.minor} hi={[hi]} onPick={(idx, minor) => { setSel({ idx, minor }); setHi(null); const k = (minor ? CIRCLE_MIN : CIRCLE_MAJ)[idx]; const p = rootVoicing(k, minor ? 'min' : 'maj', 55); A.playChord(p.map((n) => n.midi), 0, 1.4, 0.02); }} />
          <p className="fine">Tap a key. Outside ring is major, inside is its relative minor (same notes, different home).</p>
        </div>
        <div className="col">
          <h2 className="keyname" style={{ '--kc': keyColor(sel.idx, 72, 40) }}>{keyLabel(key)}</h2>
          <p className="lede">{sigText(key)}. {sel.minor ? `Shares every note with ${pretty(relMajor(key.tonic))} major.` : `Shares every note with ${pretty(relMinor(key.tonic))} minor.`}</p>
          <div className="scale">{sc.map((n, i) => <span key={i}>{pcName(n)}</span>)}</div>
          <p className="fine">One step clockwise is {pretty(cw)} (one more sharp, or one fewer flat). One step counter-clockwise is {pretty(ccw)}. Neighbours share six of seven notes, which is why songs move between them so easily.</p>
          <div className="rowh"><h3>Chords in this key</h3><button className={'chip' + (sev ? ' on' : '')} onClick={() => setSev(!sev)}>7ths</button></div>
          <div className="diatonic">
            {chords.map((c) => {
              const pos = chordCirclePos(c.sym);
              return (
                <button key={c.numeral} className="dchip" style={{ '--kc': keyColor(pos?.idx ?? 0, 66, 34) }} onClick={() => { setHi(pos); A.playChord(rootVoicing(c.root, c.qid, 55).map((n) => n.midi), 0, 1.5, 0.02); }}>
                  <small>{c.numeral}</small>{pretty(c.sym)}
                </button>
              );
            })}
          </div>
          <p className="fine">Tap a chord and watch where it lands. I, IV and V always sit side by side, and their minors (vi, ii, iii) sit just inside them.</p>
          <div className="row">
            {prog.rn && <button className="primary" onClick={() => nav.go('play', { piece: progressionPiece({ ...prog, rn: sev ? ['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7', 'Imaj7'] : prog.rn }, key.tonic) })}>Practice these chords</button>}
            <button className="ghost" onClick={() => nav.go('play', { piece: arpeggioPiece(key, 'rh', 1) })}>{keyLabel(key)} arpeggio</button>
          </div>
          {songs.length > 0 && (<><h3>Songs in {keyLabel(key)}</h3><div className="chordrow big">{songs.map((s) => <button key={s.id} className="chordchip" onClick={() => nav.go('song', { song: s })}>{s.title}</button>)}</div></>)}
        </div>
      </div>
    </Page>
  );
}

/* ---------------- Progressions ---------------- */
export function Progressions({ nav }) {
  const [ki, setKi] = useState(0);
  const tonic = CIRCLE_MAJ[ki];
  return (
    <Page title="Progressions" nav={nav}>
      <div className="pick roots"><span className="glabel">Key</span>{CIRCLE_MAJ.map((k, j) => <button key={k} className={'kbtn' + (j === ki ? ' on' : '')} style={{ '--kc': keyColor(j, 64, 34) }} onClick={() => setKi(j)}>{pretty(k)}</button>)}</div>
      <div className="cards progs">
        {PROGRESSIONS.map((p) => {
          const ch = progressionChords(p, tonic);
          return (
            <div key={p.id} className="card prog">
              <div className="sc-top">
                <div><b>{p.name}</b><span className="by">{p.style}</span></div>
                <div className="minic"><Circle sel={ki} hi={ch.map((c) => chordCirclePos(c.sym))} path={ch.map((c) => chordCirclePos(c.sym))} labels={false} /></div>
              </div>
              <p>{p.note}</p>
              <div className="numerals">{ch.map((c, i) => <span key={i}><small>{pretty(c.numeral)}</small>{pretty(c.sym)}</span>)}</div>
              <div className="row tight">
                <button className="primary sm" onClick={() => nav.go('play', { piece: progressionPiece(p, tonic) })}>Practice</button>
                <button className="ghost sm" onClick={() => playPiece(progressionPiece(p, tonic), 1.6)}>Hear it</button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="fine">Right hand plays the chords with smooth voice leading, left hand holds the root. The line on each little circle shows the path the chords take.</p>
    </Page>
  );
}

/* ---------------- Techniques ---------------- */
export function Techniques({ nav }) {
  return (
    <Page title="Techniques" nav={nav}>
      <div className="cards techs">
        {TECHNIQUES.map((t) => (
          <div key={t.id} className="card tech">
            <span className="by">{t.what}</span>
            <b>{t.name}</b>
            <p>{t.tip}</p>
            {t.piece ? (
              <div className="row tight">
                <button className="primary sm" onClick={() => nav.go('play', { piece: techniquePiece(t) })}>Practice</button>
                <button className="ghost sm" onClick={() => playPiece(techniquePiece(t))}>Hear it</button>
              </div>
            ) : (
              <div className="pedal" aria-label="Pedal markings">
                <span className="mus">𝆮</span><span className="arrow">press</span><span className="mus">𝆯</span><span className="arrow">release</span>
                <svg viewBox="0 0 220 26"><path d="M4 4 V20 H80 L88 10 L96 20 H170 L178 10 L186 20 H214 V4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
              </div>
            )}
          </div>
        ))}
      </div>
    </Page>
  );
}

/* ---------------- Settings / mic check ---------------- */
export function Settings({ nav }) {
  const [s, setS] = useState(getSettings());
  const [on, setOn] = useState(A.micActive());
  const [err, setErr] = useState(null);
  const noteRef = useRef(null), meterRef = useRef(null), centsRef = useRef(null);
  const upd = (p) => { setSettings(p); setS(getSettings()); if (p.sensitivity) A.micSettings.sensitivity = p.sensitivity; };
  useEffect(() => A.onFrame((f) => {
    if (meterRef.current) meterRef.current.style.transform = `scaleX(${f.level.toFixed(3)})`;
    if (f.midi != null && noteRef.current) { noteRef.current.textContent = midiLabel(f.midi); centsRef.current.textContent = (f.cents > 0 ? '+' : '') + f.cents + ' cents'; }
  }), []);
  return (
    <Page title="Mic check & settings" nav={nav}>
      <div className="split">
        <div className="col">
          <div className="miccheck">
            <b ref={noteRef}>–</b>
            <span ref={centsRef}>{on ? 'Play any note' : 'Mic is off'}</span>
            <div className="meter big"><i ref={meterRef} /></div>
            {!on && <button className="primary" onClick={async () => { try { await A.startMic(); setOn(true); } catch (e) { setErr('Couldn’t open the mic. Check that this site is allowed to use it.'); } }}>Turn on the mic</button>}
            {err && <p className="err">{err}</p>}
          </div>
          <p className="fine">Play single notes and check the name matches. Your piano might read a few cents sharp or flat; that’s fine, it rounds to the nearest note.</p>
        </div>
        <div className="col settings">
          <label>Mic sensitivity <input id="sens" type="range" min="0.5" max="2.5" step="0.1" value={s.sensitivity} onChange={(e) => upd({ sensitivity: +e.target.value })} /></label>
          <p className="fine">Turn it up if soft playing isn’t heard. Down if room noise triggers notes.</p>
          <label className="tog"><input id="oct" type="checkbox" checked={s.strictOctave} onChange={(e) => upd({ strictOctave: e.target.checked })} /> Exact octave</label>
          <p className="fine">Off: any C counts for a C. Phone mics sometimes hear the octave wrong, so leave this off at first.</p>
          <label className="tog"><input id="nm" type="checkbox" checked={s.names} onChange={(e) => upd({ names: e.target.checked })} /> Show note names on the staff</label>
          <label>Flow timing offset: {s.latency} ms <input id="lat" type="range" min="0" max="250" step="5" value={s.latency} onChange={(e) => upd({ latency: +e.target.value })} /></label>
          <p className="fine">If flow mode says you’re always late but you feel on the beat, nudge this up.</p>
          <button className="ghost" onClick={() => { resetStats(); setS(getSettings()); }}>Reset scores and flashcard history</button>
          <p className="fine">Tip: in Safari or Chrome, “Add to Home Screen” makes Stride open full-screen like an app.</p>
        </div>
      </div>
    </Page>
  );
}
