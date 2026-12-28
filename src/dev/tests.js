// The fixed test set. Keep these the same between runs so results can be compared.
import { SONGS } from '../music/songs.js';
import { buildPiece } from '../music/piece.js';

const song = (id, title) => { const s = SONGS.find((x) => x.id === id); return () => buildPiece({ ...s, id: 'test:' + id, title }); };
export const TESTS = [
  { id: 'ode', name: 'Simple', sub: 'Ode to Joy, one note at a time', make: song('ode', 'Test: Ode to Joy'), },
  { id: 'gymno', name: 'Medium', sub: 'Gymnopédie, both hands, old notes still ringing', both: true, make: song('gymno', 'Test: Gymnopédie') },
  {
    id: 'lush', name: 'Stress test', sub: 'Low, close ninth chords, gospel style', both: true,
    make: () => buildPiece({
      id: 'test:lush', title: 'Test: low ninth chords', key: { tonic: 'Ab', mode: 'major' }, time: [4, 4], tempo: 60, staves: 'grand',
      rh: '[G3 Bb3 C4]_w | [Eb3 G3 Ab3]_w | [C3 Eb3 F3]_w | [F3 G3 Db4]_w | [G3 Bb3 C4]_w',
      lh: '@Abmaj9 [Ab2 Eb3]w | @Fm9 [F2 C3]w | @Dbmaj9 [Db2 Ab2]w | @Eb9 [Eb2 Bb2]w | @Abmaj9 [Ab2 Eb3]w',
    }),
  },
];
export const makeTest = (t, method = 'both') => { const p = t.make(); return { ...p, method, listen: t.both ? 'both' : 'rh', mode: 'wait' }; };
