import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import App from './App';
import './index.css';
import { initChunkLoadRecovery } from './services/chunkRecovery';
import { initGlobalErrorCapture } from './services/errorLog';
import { initSwRegistration } from './services/swUpdate';

initGlobalErrorCapture();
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
