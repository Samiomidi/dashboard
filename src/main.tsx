import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { PWAInstallPrompt } from './components/pwa/PWAInstallPrompt';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { installAdminUnsavedGuard } from './services/adminUnsavedGuard';
import { registerServiceWorker } from './services/pwaService';
import './index.css';

registerServiceWorker();
installAdminUnsavedGuard();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
      <PWAInstallPrompt />
    </ErrorBoundary>
  </StrictMode>,
);
