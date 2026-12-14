import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA: registra el service worker (solo en el sitio publicado; no en la vista previa)
if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.VITE_PREVIEW_BUILD !== '1') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => console.warn('Service worker no registrado', err));
  });
}
