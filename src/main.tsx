import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { Rutas } from './rutas';
import { StoreProvider } from './state/store';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <HashRouter>
        <Rutas />
      </HashRouter>
    </StoreProvider>
  </StrictMode>,
);
