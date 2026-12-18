import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register PWA service worker for offline caching, installability, and Huawei Watch notification mirroring
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
