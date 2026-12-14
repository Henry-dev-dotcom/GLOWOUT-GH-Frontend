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

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
