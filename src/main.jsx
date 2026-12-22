import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
// the taste kit (references/system.md): after Tailwind so its element rules win over the reset
import './kit/system.css';
import './kit/cards.css';
import './kit/layout.css';
import './kit/tokens.css';
import './kit/site.css';

// what a phone needs to show a "not online" page (public/sw.js); not while developing, where it would hide changes
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
