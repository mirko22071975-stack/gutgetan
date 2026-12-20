import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles.css';

// Service Worker: speichert nur die App-Hülle, keine Inhalte.
// Bei einer neuen Version wird beim nächsten Öffnen aktualisiert.
// In der Demo gibt es keinen Service Worker (immer frisch, nichts auf dem Gerät).
if (import.meta.env.VITE_DEMO !== '1') registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
