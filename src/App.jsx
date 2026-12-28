import { useMemo, useState } from 'react';
import Player from './components/Player.jsx';
import { Home, Library, SongDetail, Arpeggios, CircleScreen, Techniques, Progressions, Settings } from './screens/Screens.jsx';
import Flashcards from './screens/Flashcards.jsx';
import Learn from './screens/Learn.jsx';
import Chords from './screens/Chords.jsx';
import NameChord from './screens/NameChord.jsx';
import Sheet from './screens/Sheet.jsx';
import Diagnostics from './dev/Diagnostics.jsx';
import Results from './dev/Results.jsx';
import Keys from './dev/Keys.jsx';

export default function App() {
  const [stack, setStack] = useState([{ name: 'home' }]);
  const top = stack[stack.length - 1];
  const nav = useMemo(() => ({
    go: (name, params = {}) => setStack((s) => [...s, { name, ...params }]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    replace: (name, params = {}) => setStack((s) => [...s.slice(0, -1), { name, ...params }]),
    home: () => setStack([{ name: 'home' }]),
  }), []);

  let view;
  switch (top.name) {
    case 'play': view = <Player key={top.piece.id + (top.k || '')} piece={top.piece} next={top.next} sync={top.sync} onExit={nav.back} />; break;
    case 'library': view = <Library nav={nav} />; break;
    case 'song': view = <SongDetail nav={nav} song={top.song} />; break;
    case 'chords': view = <Chords nav={nav} init={top.init} />; break;
    case 'namechord': view = <NameChord nav={nav} />; break;
    case 'sheet': view = <Sheet nav={nav} piece={top.piece} title={top.title} />; break;
    case 'arps': view = <Arpeggios nav={nav} />; break;
    case 'learn': view = <Learn nav={nav} />; break;
    case 'flash': view = <Flashcards nav={nav} />; break;
    case 'circle': view = <CircleScreen nav={nav} />; break;
    case 'tech': view = <Techniques nav={nav} />; break;
    case 'prog': view = <Progressions nav={nav} />; break;
    case 'dev': view = <Diagnostics nav={nav} />; break;
    case 'results': view = <Results nav={nav} />; break;
    case 'keys': view = <Keys nav={nav} />; break;
    case 'settings': view = <Settings nav={nav} />; break;
    default: view = <Home nav={nav} />;
  }
  return (
    <div className="app">
      {view}
      <div className="felt" aria-hidden="true" />
      <div className="rotate" aria-hidden="true"><div>Turn your phone sideways<br /><span>Stride is made for landscape on the music stand</span></div></div>
    </div>
  );
}
