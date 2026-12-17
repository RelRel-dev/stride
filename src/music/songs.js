// Public-domain song catalog. Arrangements are simplified for sight-reading practice.
// Fingering numbers: 1 = thumb … 5 = pinky. Left-hand chord fingers are listed bottom → top.

export const CATEGORIES = [
  { id: 'first', name: 'First steps', note: 'Right hand, five-finger positions' },
  { id: 'gospel', name: 'Gospel & spirituals', note: 'Hymns and spirituals, both hands' },
  { id: 'soul', name: 'Soul & swing', note: 'Stride left hand and ragtime' },
  { id: 'classical', name: 'Classical', note: 'Soft, slow and lovely' },
  { id: 'holiday', name: 'Holiday', note: 'It is December, after all' },
];

export const SONGS = [
  {
    id: 'mary', title: 'Mary Had a Little Lamb', by: 'Traditional', cat: 'first', level: 1,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 96,
    blurb: 'Three notes, C D E, plus one reach up to G. Your thumb sits on middle C.',
    rh: 'E4q:3 D4q:2 C4q:1 D4q:2 | E4q:3 E4q E4h | D4q:2 D4q D4h | E4q:3 G4q:5 G4h | E4q:3 D4q:2 C4q:1 D4q:2 | E4q:3 E4q E4q E4q | D4q:2 D4q E4q:3 D4q:2 | C4w:1',
  },
  {
    id: 'ode', title: 'Ode to Joy', by: 'Beethoven', cat: 'first', level: 1,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 92,
    blurb: 'All five fingers in C position. Mostly steps, so it trains your eye to see up and down.',
    rh: 'E4q:3 E4q F4q:4 G4q:5 | G4q F4q:4 E4q:3 D4q:2 | C4q:1 C4q D4q:2 E4q:3 | E4q.:3 D4e:2 D4h | E4q:3 E4q F4q:4 G4q:5 | G4q F4q:4 E4q:3 D4q:2 | C4q:1 C4q D4q:2 E4q:3 | D4q.:2 C4e:1 C4h',
  },
  {
    id: 'twinkle', title: 'Twinkle Twinkle', by: 'Traditional', cat: 'first', level: 1,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 92,
    blurb: 'Your first leap: C up to G. Watch the gap on the staff, then the hand shifts back down.',
    rh: 'C4q:1 C4q G4q:4 G4q | A4q:5 A4q G4h:4 | F4q:4 F4q E4q:3 E4q | D4q:2 D4q C4h:1 | G4q:5 G4q F4q:4 F4q | E4q:3 E4q D4h:2 | G4q:5 G4q F4q:4 F4q | E4q:3 E4q D4h:2 | C4q:1 C4q G4q:4 G4q | A4q:5 A4q G4h:4 | F4q:4 F4q E4q:3 E4q | D4q:2 D4q C4h:1',
  },
  {
    id: 'saints', title: 'When the Saints Go Marching In', by: 'Spiritual', cat: 'gospel', level: 2,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 108, pickup: 3,
    blurb: 'Starts on a pickup: three notes before the first bar line. Long held notes, so count.',
    rh: 'C4q:1 E4q:3 F4q:4 | G4w:5 | rq C4q:1 E4q:3 F4q:4 | G4w:5 | rq C4q E4q F4q | G4h E4h:3 | C4h:1 E4h:3 | D4w:2 | rq E4q:3 E4q D4q:2 | C4h.:1 C4q | E4h:3 G4q:5 G4q | F4w:4 | rh E4q:3 F4q:4 | G4h:5 E4h:3 | C4h:1 D4h:2 | C4w:1',
    lh: 'rq rq rq | @C [C3 E3 G3]w:5,3,1 | [C3 E3 G3]w | [C3 E3 G3]w | [C3 E3 G3]w | [C3 E3 G3]w | [C3 E3 G3]w | @G7 [B2 D3 F3 G3]w:5,3,2,1 | [B2 D3 F3 G3]w | @C [C3 E3 G3]w | @C7 [C3 E3 Bb3]w:5,3,1 | @F [C3 F3 A3]w:5,2,1 | @C [C3 E3 G3]w | [C3 E3 G3]w | @G7 [B2 D3 F3 G3]w | @C [C3 E3 G3]w',
  },
  {
    id: 'michael', title: 'Michael, Row the Boat Ashore', by: 'Spiritual', cat: 'gospel', level: 2,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 96,
    blurb: 'A calm call-and-response. The left hand holds whole-note chords, so read the bass first.',
    rh: 'C4q:1 E4q:2 G4h:4 | E4q.:2 G4e:4 A4h:5 | G4w:4 | E4q:2 G4q:4 A4h:5 | G4w:4 | E4q:3 G4q:5 G4h | E4q.:3 F4e:4 E4h:3 | D4w:2 | C4q:1 D4q:2 E4h:3 | D4h:2 C4h:1',
    lh: '@C [C3 E3 G3]w:5,3,1 | [C3 E3 G3]w | [C3 E3 G3]w | @F [C3 F3 A3]w:5,2,1 | @C [C3 E3 G3]w | [C3 E3 G3]w | @Dm [D3 F3 A3]w:5,3,1 | @G [B2 D3 G3]w:5,3,1 | @C [C3 E3 G3]w | @G7 [B2 D3 F3]h:5,3,1 @C [C3 E3 G3]h',
  },
  {
    id: 'grace', title: 'Amazing Grace', by: 'Hymn · J. Newton', cat: 'gospel', level: 3,
    key: { tonic: 'G', mode: 'major' }, time: [3, 4], tempo: 76, pickup: 1,
    blurb: 'Waltz time (3/4) and the key of G, so every F is sharp. Left hand plays dotted-half chords.',
    rh: 'D4q:1 | G4h:2 B4e:4 G4e:2 | B4h:4 A4q:3 | G4h:2 E4q:1 | D4h:1 D4q | G4h:2 B4e:4 G4e:2 | B4h:4 A4q:3 | D5h:5 B4q:3 | D5h:5 B4e:3 D5e:5 | B4h:3 G4q:1 | D4h:1 E4q:2 | G4h:3 D4q:1 | G4h:2 B4e:4 G4e:2 | B4h:4 A4q:3 | G4h.:2',
    lh: 'rq | @G [G2 B2 D3]h.:5,3,1 | [G2 B2 D3]h. | @C [G2 C3 E3]h.:5,2,1 | @G [G2 B2 D3]h. | [G2 B2 D3]h. | [G2 B2 D3]h. | @D [F#2 A2 D3]h.:5,3,1 | @G [G2 B2 D3]h. | @G7 [G2 B2 F3]h.:5,3,1 | @C [G2 C3 E3]h. | @G [G2 B2 D3]h. | [G2 B2 D3]h. | @D [F#2 A2 D3]h. | @G [G2 B2 D3]h.',
  },
  {
    id: 'stride', title: 'Stride Basics in C', by: 'Stride study', cat: 'soul', level: 3,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 84, listen: 'lh',
    blurb: 'The bouncing left hand: low bass note, then a chord, back and forth. Listening is set to left hand.',
    rh: 'E4h:3 G4h:5 | F4h:3 A4h:5 | E4h:3 G4h:5 | D4h:2 F4h:4 | E4h:3 G4h:5 | C#4h:2 E4h:3 | D4h:2 F4h:4 | E4w:3',
    lh: '@C C3q:5 [E3 G3 C4]q:3,2,1 G2q:5 [E3 G3 C4]q | @F F2q:5 [F3 A3 C4]q:3,2,1 C3q:5 [F3 A3 C4]q | @C C3q [E3 G3 C4]q G2q [E3 G3 C4]q | @G7 G2q:5 [F3 G3 B3]q:3,2,1 D3q:5 [F3 G3 B3]q | @C C3q [E3 G3 C4]q G2q [E3 G3 C4]q | @A7 A2q:5 [E3 G3 C#4]q:3,2,1 E2q:5 [E3 G3 C#4]q | @Dm7 D3q:5 [F3 A3 C4]q:3,2,1 @G7 G2q:5 [F3 G3 B3]q:3,2,1 | @C C3q [E3 G3 C4]q G2q [E3 G3 C4]q',
  },
  {
    id: 'entertainer', title: 'The Entertainer (opening)', by: 'Scott Joplin', cat: 'soul', level: 4,
    key: { tonic: 'C', mode: 'major' }, time: [2, 4], tempo: 66, pickup: 0.5,
    blurb: 'Ragtime: the right hand syncopates while the left hand strides. Lots of sixteenths, so read ahead.',
    rh: 'D4s:2 D#4s:3 | E4s:1 C5e:5 E4s:1 C5e:5 E4s:1 C5s:5 | C5q.:5 C5s:3 D5s:4 | D#5s:2 E5s:3 C5s:1 D5s:2 E5e:3 B4s:1 D5s:3 | C5q.:2 D4s:2 D#4s:3 | E4s:1 C5e:5 E4s:1 C5e:5 E4s:1 C5s:5 | C5q.:5 rs A4s:2 | G4s:1 F#4s:2 A4s:3 C5s:5 E5e:4 D5s:3 C5s:2 | D5h:3',
    lh: 're | @C C3q:5 [E3 G3 C4]q:3,2,1 | C3q [E3 G3 C4]q | @G7 G2q:5 [F3 G3 B3]q:3,2,1 | @C C3q [E3 G3 C4]q | C3q [E3 G3 C4]q | @A7 A2q:5 [E3 G3 C#4]q:3,2,1 | @D7 D3q:5 [F#3 A3 C4]q:3,2,1 | @G G2q:5 [B2 D3 G3]q:3,2,1',
  },
  {
    id: 'gymno', title: 'Gymnopédie No. 1', by: 'Erik Satie', cat: 'classical', level: 3,
    key: { tonic: 'D', mode: 'major' }, time: [3, 4], tempo: 66, listen: 'rh',
    blurb: 'Slow and dreamy. Four bars of left hand alone, rocking between two major-7th chords, then the melody floats in.',
    rh: 'rh. | rh. | rh. | rh. | rq F#5q:3 A5q:5 | G5q:4 F#5q:3 C#5q:2 | B4q:1 C#5q:2 D5q:3 | A4h.:1 | F#4h.:1 | F#4h. | rq F#5q:3 A5q:5 | G5q:4 F#5q:3 C#5q:2 | B4q:1 C#5q:2 D5q:3 | A4h.:1 | C#5h.:2 | F#5h.:4',
    lh: '@Gmaj7 G2q:5 [B3 D4 F#4]h:3,2,1 | @Dmaj7 D2q:5 [A3 C#4 F#4]h:3,2,1 | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h | @Gmaj7 G2q [B3 D4 F#4]h | @Dmaj7 D2q [A3 C#4 F#4]h',
  },
  {
    id: 'greensleeves', title: 'Greensleeves', by: 'Traditional English', cat: 'classical', level: 3,
    key: { tonic: 'A', mode: 'minor' }, time: [3, 4], tempo: 80, pickup: 1,
    blurb: 'Your first minor key. A minor has no sharps or flats, but watch for the G♯ that sneaks in.',
    rh: 'A4q:1 | C5h:2 D5q:3 | E5q.:4 F5e:5 E5q:4 | D5h:3 B4q:1 | G4q.:1 A4e:2 B4q:3 | C5h:4 A4q:2 | A4q.:2 G#4e:1 A4q:2 | B4h:3 G#4q:1 | E4h:1 A4q:1 | C5h:2 D5q:3 | E5q.:4 F5e:5 E5q:4 | D5h:3 B4q:1 | G4q.:1 A4e:2 B4q:3 | C5q.:4 B4e:3 A4q:2 | G#4q.:1 F#4e:1 G#4q:2 | A4h.:3',
    lh: 'rq | @Am [A2 C3 E3]h.:5,3,1 | @C [G2 C3 E3]h.:5,2,1 | @G [G2 B2 D3]h.:5,3,1 | @Em [G2 B2 E3]h.:5,3,1 | @Am [A2 C3 E3]h. | @E [G#2 B2 E3]h.:5,3,1 | [G#2 B2 E3]h. | @Am [A2 C3 E3]h. | [A2 C3 E3]h. | @C [G2 C3 E3]h. | @G [G2 B2 D3]h. | @Em [G2 B2 E3]h. | @Am [A2 C3 E3]h. | @E [G#2 B2 E3]h. | @Am [A2 C3 E3]h.',
  },
  {
    id: 'minuet', title: 'Minuet in G', by: 'Petzold (Bach notebook)', cat: 'classical', level: 4,
    key: { tonic: 'G', mode: 'major' }, time: [3, 4], tempo: 96,
    blurb: 'Eighth notes running up and down. The left hand is just single bass notes, so you can read both staves.',
    rh: 'D5q:5 G4e:1 A4e:2 B4e:3 C5e:4 | D5q:5 G4q:1 G4q | E5q:3 C5e:1 D5e:2 E5e:3 F#5e:4 | G5q:5 G4q:1 G4q | C5q:4 D5e:5 C5e:4 B4e:3 A4e:2 | B4q:3 C5e:4 B4e:3 A4e:2 G4e:1 | F#4q:1 G4e:2 A4e:3 B4e:4 G4e:2 | A4h.:3 | D5q:5 G4e:1 A4e:2 B4e:3 C5e:4 | D5q:5 G4q:1 G4q | E5q:3 C5e:1 D5e:2 E5e:3 F#5e:4 | G5q:5 G4q:1 G4q | C5q:4 D5e:5 C5e:4 B4e:3 A4e:2 | B4q:3 C5e:4 B4e:3 A4e:2 G4e:1 | A4q:3 B4e:4 A4e:3 G4e:2 F#4e:1 | G4h.:2',
    lh: '@G G3h.:1 | @G/B B2h.:3 | @C C3h.:2 | @G/B B2h.:3 | @Am A2h.:4 | @G G2h.:5 | @D D3h.:1 | D3h. | @G G3h.:1 | @G/B B2h.:3 | @C C3h.:2 | @G/B B2h.:3 | @Am A2h.:4 | @G G2h.:5 | @D7 D3h.:1 | @G G2h.:5',
  },
  {
    id: 'elise', title: 'Für Elise (opening)', by: 'Beethoven', cat: 'classical', level: 4,
    key: { tonic: 'A', mode: 'minor' }, time: [3, 8], tempo: 60, pickup: 0.5,
    blurb: '3/8 time, sixteenth notes, and hands passing the line back and forth. Slow it right down in flow mode.',
    rh: 'E5s:5 D#5s:4 | E5s:5 D#5s:4 E5s:5 B4s:2 D5s:4 C5s:3 | A4e:1 rs C4s:1 E4s:2 A4s:3 | B4e:4 rs E4s:1 G#4s:3 B4s:4 | C5e:5 rs E4s:1 E5s:5 D#5s:4 | E5s:5 D#5s:4 E5s:5 B4s:2 D5s:4 C5s:3 | A4e:1 rs C4s:1 E4s:2 A4s:3 | B4e:4 rs E4s:1 C5s:4 B4s:3 | A4e:2 rq',
    lh: 're | rq. | @Am A2s:5 E3s:2 A3s:1 re. | @E E2s:5 E3s:2 G#3s:1 re. | @Am A2s:5 E3s:2 A3s:1 re. | rq. | @Am A2s E3s A3s re. | @E E2s E3s G#3s re. | @Am A2s E3s A3s re.',
  },
  {
    id: 'swinglow', title: 'Swing Low, Sweet Chariot', by: 'Spiritual · W. Willis', cat: 'gospel', level: 2, draft: true,
    key: { tonic: 'F', mode: 'major' }, time: [4, 4], tempo: 72,
    blurb: 'Draft melody written from memory, so check it against a hymnal. Key of F means every B is flat. The left hand rocks between F and B♭, gospel-style.',
    rh: 'A4h:3 F4h:1 | A4q.:3 A4e G4q:2 F4q:1 | D4h:2 C4h:1 | rh rq C4q:1 | F4q:1 F4q A4q:3 C5q:5 | C5h.:5 A4q:3 | G4q:2 F4q:1 G4q:2 A4q:3 | G4w:2 | A4h:3 F4h:1 | A4q.:3 A4e G4q:2 F4q:1 | D4h:2 C4h:1 | rh rq C4q:1 | F4q:1 F4q A4q:3 C5q:5 | A4q.:3 G4e:2 F4q:1 G4q:2 | F4w:1',
    lh: '@F [F2 A2 C3]w:5,3,1 | @Bb [F2 Bb2 D3]w:5,2,1 | @F [F2 A2 C3]w | [F2 A2 C3]w | @F [F2 A2 C3]w | @Bb [F2 Bb2 D3]w | @F [F2 A2 C3]w | @C [E2 G2 C3]w:5,3,1 | @F [F2 A2 C3]w | @Bb [F2 Bb2 D3]w | @F [F2 A2 C3]w | [F2 A2 C3]w | @F [F2 A2 C3]w | @C7 [E2 G2 Bb2]w:5,3,1 | @F [F2 A2 C3]w',
  },
  {
    id: 'georgia', title: 'Georgia on My Mind (the changes)', by: 'Hoagy Carmichael, 1930', cat: 'soul', level: 3, changesOnly: true,
    key: { tonic: 'F', mode: 'major' }, time: [4, 4], tempo: 60,
    blurb: 'The chord changes of the chorus: F to A7, the minor drop, the B♭m6 that makes it ache, then a 2-5 walk home. Watch it travel the circle.',
    changes: [['F', 'A7'], ['Dm', 'Dm7'], ['Bb', 'Bbm6'], ['F', 'D7'], ['Gm7', 'C7'], ['F', 'D7'], ['Gm7', 'C7'], ['F']],
  },
  {
    id: 'misbehavin', title: 'Ain’t Misbehavin’ (the changes)', by: 'Fats Waller, 1929', cat: 'soul', level: 3, changesOnly: true,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 72,
    blurb: 'Stride-era changes from the king of stride. The C♯dim7 passing chord is the same trick as the gospel passing chords.',
    changes: [['C', 'C#dim7'], ['Dm7', 'G7'], ['C', 'A7'], ['Dm7', 'G7'], ['C', 'C7'], ['F', 'Fm6'], ['C', 'A7'], ['Dm7', 'G7'], ['C']],
  },
  {
    id: 'sgb', title: 'Sweet Georgia Brown (the changes)', by: 'Bernie, Pinkard & Casey, 1925', cat: 'soul', level: 2, changesOnly: true,
    key: { tonic: 'F', mode: 'major' }, time: [4, 4], tempo: 96,
    blurb: 'Dominant 7ths falling around the circle, two bars each: D7, G7, C7, home to F. The purest circle-of-fifths song there is.',
    changes: [['D7'], ['D7'], ['G7'], ['G7'], ['C7'], ['C7'], ['F'], ['F']],
  },
  {
    id: 'jingle', title: 'Jingle Bells', by: 'J. Pierpont', cat: 'holiday', level: 2,
    key: { tonic: 'C', mode: 'major' }, time: [4, 4], tempo: 112,
    blurb: 'Lots of repeated E’s, so your eyes can relax and watch the left hand change chords.',
    rh: 'E4q:3 E4q E4h | E4q E4q E4h | E4q:3 G4q:5 C4q.:1 D4e:2 | E4w:3 | F4q:4 F4q F4q. F4e | F4q E4q:3 E4q E4e E4e | E4q D4q:2 D4q E4q:3 | D4h:2 G4h:5 | E4q:3 E4q E4h | E4q E4q E4h | E4q:3 G4q:5 C4q.:1 D4e:2 | E4w:3 | F4q:4 F4q F4q F4q | F4q E4q:3 E4q E4e E4e | G4q:5 G4q F4q:4 D4q:2 | C4w:1',
    lh: '@C [C3 E3 G3]w:5,3,1 | [C3 E3 G3]w | [C3 E3 G3]w | [C3 E3 G3]w | @F [C3 F3 A3]w:5,2,1 | @C [C3 E3 G3]w | @D7 [D3 F#3 C4]w:5,3,1 | @G7 [B2 D3 F3 G3]w:5,3,2,1 | @C [C3 E3 G3]w | [C3 E3 G3]w | [C3 E3 G3]w | [C3 E3 G3]w | @F [C3 F3 A3]w | @C [C3 E3 G3]w | @G7 [B2 D3 F3 G3]w | @C [C3 E3 G3]w',
  },
];
