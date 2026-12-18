import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/noto-sans-bengali';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/ibm-plex-mono';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/ui/ToastProvider';
import { BackNavigationProvider } from './lib/back-navigation';
import { ByokProvider } from './features/byok/ByokProvider';
import { SettingsProvider } from './features/settings/SettingsProvider';
import { initNativeChrome } from './lib/native';

void initNativeChrome();

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found.');

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <SettingsProvider>
        <ByokProvider>
          <ToastProvider>
            <BackNavigationProvider>
              <App />
            </BackNavigationProvider>
          </ToastProvider>
        </ByokProvider>
      </SettingsProvider>
    </ErrorBoundary>
  </StrictMode>,
);
