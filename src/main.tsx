import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/literata/latin-400.css';
import '@fontsource/literata/latin-400-italic.css';
import '@fontsource/literata/latin-600.css';
import '@fontsource/source-sans-3/latin-400.css';
import '@fontsource/source-sans-3/latin-600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import './styles/wide.css';
import { App } from './app/App';
import { applyTheme, readTheme } from './app/theme';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

// German, also inside a frame: hyphenation of long words depends on it.
document.documentElement.lang = 'de';
applyTheme(readTheme());

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
