// The Learn path: short lessons in the order a piano teacher would introduce them.
// Each lesson explains, shows labelled notes on the staff, then practises with endless random rounds.
import { buildPiece } from './piece.js';
import { parseNote, spell } from './theory.js';

const C = { tonic: 'C', mode: 'major' };

export const LESSONS = [
  {
    id: 'staff', unit: 'The staff', title: 'How the staff works',
    body: [
      'Music is written on a staff: five lines with four spaces between them. Every line and every space is one note.',
      'Higher on the staff means higher on the piano. Moving from a line to the very next space is one white key to the right.',
      'Notes are named with just seven letters, A B C D E F G, and then they start over. So the notes below climb C D E F G A B C, one white key at a time.',
    ],
    tip: 'Say the letter out loud as you play. Your eyes, your voice and your finger all learn the same note at once.',
    show: { staves: 'treble', notes: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'] },
    practice: { pool: ['C4', 'D4', 'E4', 'F4', 'G4'], fingers: { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 } },
    practiceNote: 'Right thumb on middle C, one finger per key. Only C to G for now.',
  },
  {
    id: 'landmarks', unit: 'The staff', title: 'Middle C and your landmarks',
    body: [
      'Middle C sits on its own little line between the two staves. It is the C nearest the middle of your piano, usually right under the brand name.',
      'The treble clef curls around the G line (second line up), so that line is G. The bass clef’s two dots sit around the F line (second line down), so that line is F.',
      'Readers don’t name every note from scratch. They jump to the nearest landmark and count a step or two. Learn these five and you can find anything: low C, bass F, middle C, treble G, high C.',
    ],
    tip: 'The two staves together cover the middle of the piano. Treble is mostly right hand, bass is mostly left hand.',
    show: { staves: 'grand', notes: ['C3', 'F3', 'C4', 'G4', 'C5'] },
    practice: { pool: ['C3', 'F3', 'C4', 'G4', 'C5'] },
    practiceNote: 'Five landmarks, both hands. Any octave counts unless “exact octave” is on in settings.',
  },
  {
    id: 'treble-lines', unit: 'Treble clef', title: 'Treble lines: Every Good Boy Does Fine',
    body: [
      'From the bottom up, the five lines of the treble staff are E, G, B, D, F.',
      'The classic way to remember them: Every Good Boy Does Fine.',
      'Notice they skip every other letter. Line to line is always a skip of one letter.',
    ],
    mnemonic: 'Every Good Boy Does Fine',
    show: { staves: 'treble', notes: ['E4', 'G4', 'B4', 'D5', 'F5'] },
    practice: { pool: ['E4', 'G4', 'B4', 'D5', 'F5'] },
  },
  {
    id: 'treble-spaces', unit: 'Treble clef', title: 'Treble spaces: F A C E',
    body: [
      'The four spaces of the treble staff, bottom to top, spell a word: F, A, C, E.',
      'FACE is in the space. Put the lines and spaces together and you get every white key from E up to F.',
    ],
    mnemonic: 'FACE is in the space',
    show: { staves: 'treble', notes: ['F4', 'A4', 'C5', 'E5'] },
    practice: { pool: ['F4', 'A4', 'C5', 'E5'] },
  },
  {
    id: 'treble-all', unit: 'Treble clef', title: 'The whole treble staff',
    body: [
      'Now mix lines and spaces. First ask: is it on a line or in a space? Then use the right rhyme.',
      'Faster still: use treble G (second line) and the top F as anchors and count from whichever is closer.',
    ],
    show: { staves: 'treble', notes: ['D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5'] },
    practice: { pool: ['D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5'] },
  },
  {
    id: 'bass-lines', unit: 'Bass clef', title: 'Bass lines: Good Boys Do Fine Always',
    body: [
      'The bass staff is not the treble staff moved down. Its lines, bottom up, are G, B, D, F, A.',
      'Remember it as Good Boys Do Fine Always. The F line is the one between the clef’s two dots.',
    ],
    mnemonic: 'Good Boys Do Fine Always',
    show: { staves: 'bass', notes: ['G2', 'B2', 'D3', 'F3', 'A3'] },
    practice: { pool: ['G2', 'B2', 'D3', 'F3', 'A3'], hand: 'lh' },
  },
  {
    id: 'bass-spaces', unit: 'Bass clef', title: 'Bass spaces: All Cows Eat Grass',
    body: [
      'The four bass spaces, bottom up, are A, C, E, G.',
      'All Cows Eat Grass. The top space G sits just under middle C’s ledger line.',
    ],
    mnemonic: 'All Cows Eat Grass',
    show: { staves: 'bass', notes: ['A2', 'C3', 'E3', 'G3'] },
    practice: { pool: ['A2', 'C3', 'E3', 'G3'], hand: 'lh' },
  },
  {
    id: 'bass-all', unit: 'Bass clef', title: 'The whole bass staff',
    body: [
      'Mix them up. Line or space first, then the rhyme.',
      'Anchors: bass F (between the dots) and low C (second space). Count up or down from the nearest one.',
    ],
    show: { staves: 'bass', notes: ['F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3'] },
    practice: { pool: ['F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3'], hand: 'lh' },
  },
  {
    id: 'ledger', unit: 'Beyond the staff', title: 'Ledger lines',
    body: [
      'When notes go past the staff, they get short extra lines called ledger lines. Middle C is the most famous one.',
      'Keep the pattern going: line, space, line, space. Above the treble staff come G, A, B, C. Below it come D, C, B, A.',
      'Count ledger lines from the staff, never from the note. One ledger line above treble is A; one below is C.',
    ],
    show: { staves: 'treble', notes: ['A3', 'B3', 'C4', 'D4', 'G5', 'A5', 'B5', 'C6'] },
    practice: { pool: ['A3', 'B3', 'C4', 'D4', 'G5', 'A5', 'B5', 'C6'] },
  },
  {
    id: 'intervals', unit: 'Reading like a pianist', title: 'Steps and skips',
    body: [
      'Good readers stop naming every note. They read the distance to the next one.',
      'A step goes line to the very next space (or space to line): the next key. A skip goes line to line or space to space: skip one key.',
      'Read the first note by name, then just follow the shape: up a step, down a skip, same note.',
    ],
    tip: 'This round is a melody, not random notes. Name only the first note, then follow the steps and skips.',
    show: { staves: 'treble', notes: ['C4', 'D4', 'E4', 'C4', 'E4', 'G4', 'F4', 'D4'] },
    practice: { walk: true, lo: 'C4', hi: 'G5' },
  },
  {
    id: 'accidentals', unit: 'Reading like a pianist', title: 'Sharps, flats and naturals',
    body: [
      'A sharp (♯) raises a note to the very next key on the right, usually a black key. A flat (♭) lowers it to the next key on the left.',
      'A natural (♮) cancels a sharp or flat. An accidental lasts until the next bar line, then it’s gone.',
      'One black key has two names: F♯ and G♭ are the same key. Which name you see depends on the key of the music.',
    ],
    show: { staves: 'treble', notes: ['C4', 'C#4', 'D4', 'Eb4', 'E4', 'F4', 'F#4', 'G4', 'Ab4', 'A4', 'Bb4', 'B4'] },
    practice: { pool: ['C4', 'C#4', 'D4', 'Eb4', 'E4', 'F4', 'F#4', 'G4', 'Ab4', 'A4', 'Bb4', 'B4'] },
  },
  {
    id: 'rhythm', unit: 'Rhythm', title: 'Note lengths and counting',
    body: [
      'The look of a note tells you how long to hold it. A whole note (hollow, no stem) gets 4 beats. A half note (hollow with a stem) gets 2. A quarter note (filled in) gets 1. An eighth note (with a flag) gets half a beat.',
      'A dot adds half again: a dotted half note is 3 beats.',
      'Count out loud: “1, 2, 3, 4” for each bar, and “1 and 2 and” when there are eighth notes.',
    ],
    tip: 'This practice runs in flow mode: a click keeps time and the music moves on its own. Hold each note for its full length.',
    show: { staves: 'treble', rh: 'C4w | C4h C4h | C4q C4q C4q C4q | C4e C4e C4e C4e C4h. rq' },
    practice: { rhythm: true },
  },
  {
    id: 'time', unit: 'Rhythm', title: 'Time signatures',
    body: [
      'The two numbers at the start are the time signature. The top number is how many beats are in each bar.',
      '4/4 means four beats a bar (most songs). 3/4 means three: the waltz feel of Amazing Grace and Gymnopédie. 6/8 is two big swaying beats, each split in three: the slow soul ballad feel.',
      'Bar lines split the music into those groups, so you always know where beat 1 is.',
    ],
    show: { staves: 'treble', time: [3, 4], rh: 'C4h. | E4q E4q E4q | G4h E4q | C4h.' },
    practice: { waltz: true },
  },
  {
    id: 'keysig', unit: 'Rhythm', title: 'Key signatures',
    body: [
      'Sharps or flats right after the clef are the key signature. They apply to every note with that letter, in every octave, for the whole piece.',
      'One sharp on the F line means every F is F♯: that’s G major. One flat on the B line means every B is B♭: that’s F major.',
      'Glance at the key signature before you play a single note. The circle of fifths shows which key has which.',
    ],
    show: { staves: 'treble', key: { tonic: 'G', mode: 'major' }, notes: ['G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5'] },
    practice: { pool: ['G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5', 'F#4'], key: { tonic: 'G', mode: 'major' } },
    practiceNote: 'Every F is sharp here, even though no ♯ appears beside the notes.',
  },
];

const tok = (n) => spell(n) + n.oct;
const isTreble = (name) => parseNote(name).step >= 28; // C4 and up read on treble

export function lessonShowPiece(l) {
  const s = l.show;
  const key = s.key || C;
  if (s.rh) return buildPiece({ id: 'show:' + l.id, key, time: s.time || [4, 4], staves: s.staves, rh: s.rh, spacing: 0.75 });
  if (s.staves === 'grand') {
    const rh = s.notes.map((n) => (isTreble(n) ? n + 'w' : 'rw')).join(' | ');
    const lh = s.notes.map((n) => (isTreble(n) ? 'rw' : n + 'w')).join(' | ');
    return buildPiece({ id: 'show:' + l.id, key, time: [4, 4], staves: 'grand', rh, lh, spacing: 0.4, hideRests: true });
  }
  const voice = s.staves === 'bass' ? 'lh' : 'rh';
  return buildPiece({ id: 'show:' + l.id, key, time: [4, 4], staves: s.staves, [voice]: s.notes.map((n) => n + 'w').join(' | '), spacing: 0.4 });
}

const pick = (arr, not) => {
  let x;
  do x = arr[Math.floor(Math.random() * arr.length)]; while (arr.length > 1 && x === not);
  return x;
};

// A fresh random round for a lesson.
export function lessonRound(l, count = 16) {
  const p = l.practice;
  const id = 'learn:' + l.id;
  const title = l.title;
  if (p.rhythm) {
    const bars = [];
    const patterns = ['C4w', 'C4h C4h', 'C4q C4q C4h', 'C4h C4q C4q', 'C4q C4q C4q C4q', 'C4h. C4q', 'C4q C4e C4e C4h', 'C4e C4e C4q C4h', 'G4q G4q G4h', 'G4h. G4q'];
    for (let i = 0; i < 8; i++) bars.push(pick(patterns));
    return buildPiece({ id, title, sub: 'Hold each note its full length', key: C, time: [4, 4], tempo: 66, staves: 'treble', rh: bars.join(' | '), mode: 'flow' });
  }
  if (p.waltz) {
    const patterns = ['C4h.', 'C4h E4q', 'E4q E4q E4q', 'G4h G4q', 'E4q G4h', 'D4h.', 'C4q E4q G4q', 'G4h.'];
    const bars = [];
    for (let i = 0; i < 8; i++) bars.push(pick(patterns));
    bars.push('C4h.');
    return buildPiece({ id, title, sub: 'Three beats a bar', key: C, time: [3, 4], tempo: 76, staves: 'treble', rh: bars.join(' | '), mode: 'flow' });
  }
  if (p.walk) {
    const lo = parseNote(p.lo).step, hi = parseNote(p.hi).step;
    let st = parseNote('E4').step;
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(st);
      const moves = [-2, -1, 1, 2, 0].filter((m) => st + m >= lo && st + m <= hi);
      st += pick(moves);
    }
    const names = out.map((s) => ['C', 'D', 'E', 'F', 'G', 'A', 'B'][s % 7] + Math.floor(s / 7));
    return buildPiece({ id, title, sub: 'Follow the steps and skips', key: C, time: [4, 4], tempo: 72, staves: 'treble', rh: names.map((n) => n + 'q').join(' ') });
  }
  const seq = [];
  let last = null;
  for (let i = 0; i < count; i++) seq.push((last = pick(p.pool, last)));
  const key = p.key || C;
  const treble = seq.every(isTreble), bass = seq.every((n) => !isTreble(n));
  const f = p.fingers || {};
  if (treble || bass) {
    const voice = treble ? 'rh' : 'lh';
    const v = seq.map((n) => n + 'q' + (f[n] ? ':' + f[n] : '')).join(' ');
    return buildPiece({ id, title, sub: l.practiceNote || 'Name it, then play it', key, time: [4, 4], tempo: 72, staves: treble ? 'treble' : 'bass', [voice]: v, listen: voice });
  }
  const rh = seq.map((n) => (isTreble(n) ? n + 'q' : 'rq')).join(' ');
  const lh = seq.map((n) => (isTreble(n) ? 'rq' : n + 'q')).join(' ');
  return buildPiece({ id, title, sub: l.practiceNote || 'Name it, then play it', key, time: [4, 4], tempo: 72, staves: 'grand', rh, lh, listen: 'both', hideRests: true });
}

export { tok };
