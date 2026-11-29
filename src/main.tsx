import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { followPackUpdates } from './publicPack';
import './ui/theme.css';
import './styles.css';
import './study.css';
import './atlas.css';
import './worktable.css';
import './portal/portal.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

followPackUpdates();
