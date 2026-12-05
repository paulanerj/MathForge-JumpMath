import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import LevelStudio from './studio/LevelStudio.tsx';
import WorldComposer from './composer/WorldComposer.tsx';
import './index.css';

const studio = new URLSearchParams(window.location.search).get('levelStudio') === '1';
const composer = new URLSearchParams(window.location.search).get('composer') === '1';
createRoot(document.getElementById('root')!).render(composer ? <WorldComposer /> : studio ? <LevelStudio /> : <App />);
