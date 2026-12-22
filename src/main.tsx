import { createRoot } from 'react-dom/client';
import { Root } from './Root.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {
      // Service worker registration may be restricted on some preview hosts
    });
  });
}

createRoot(document.getElementById('root')!).render(<Root />);
