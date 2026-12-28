import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { restore } from './dev/saver.js';
import { pickRoom } from './dev/setup.js';
import App from './App.jsx';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/figtree';
import '@fontsource/noto-music/music.css';
import '@fontsource/noto-music/latin.css';
import './styles.css';
import { micSettings } from './audio/engine.js';
import { getSettings } from './store.js';

micSettings.sensitivity = getSettings().sensitivity;
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
restore();
pickRoom();
