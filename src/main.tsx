import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import App from './App';
import './index.css';
import { initChunkLoadRecovery } from './services/chunkRecovery';
import { initSwRegistration } from './services/swUpdate';

initChunkLoadRecovery();
initSwRegistration();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
