import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './assets/index.css';
import { AppRouter } from './routes/AppRouter';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('No se encontró el elemento raíz #root');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>
);
