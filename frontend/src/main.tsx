import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Root } from './App';
import { memoryBackend, offlineBackend } from './lib/backend';
import './styles.css';

// VITE_BACKEND=memory runs the UI with an in-memory store and uploads, for local work.
const backend = import.meta.env.VITE_BACKEND === 'memory' ? memoryBackend().backend : offlineBackend();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root backend={backend} />
  </StrictMode>,
);
