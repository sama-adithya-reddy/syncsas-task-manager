import AppBoundary from './components/ui/AppBoundary';
import { WorkspaceProvider } from './hooks/useWorkspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthProvider';
import App from './App';
import './index.css';

try {
  document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('tf.theme')) || 'system';
} catch {
  document.documentElement.dataset.theme = 'system';
}

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function syncTheme() {
  document.documentElement.classList.toggle('system-dark', systemTheme.matches);
}
syncTheme();
systemTheme.addEventListener('change', syncTheme);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppBoundary>
      <BrowserRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <App />
          </WorkspaceProvider>
          <Toaster
            position="bottom-right"
            toastOptions={{ duration: 3500, style: { fontSize: '14px', borderRadius: '10px' } }}
          />
        </AuthProvider>
      </BrowserRouter>
    </AppBoundary>
  </StrictMode>,
);
