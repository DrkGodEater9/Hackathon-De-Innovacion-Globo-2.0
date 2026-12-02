// Utilidades para probar pantallas completas: renderiza las rutas reales de la aplicación con o sin sesión.
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { USUARIOS_DEMO } from '../data/seed';
import { Rutas } from '../rutas';
import { StoreProvider } from '../state/store';

export type Perfil = 'publico' | 'funcionario' | 'admin';
const ID: Record<Exclude<Perfil, 'publico'>, string> = { funcionario: 'U-001', admin: 'U-003' };

/** Deja la sesión guardada como la dejaría el ingreso en modo demostración (el StoreProvider la lee al montar). */
export function conSesion(perfil: Perfil, consentimiento?: 'medicion' | 'rechazo') {
  localStorage.clear();
  sessionStorage.clear();
  if (consentimiento) localStorage.setItem('globo2.consentimiento', consentimiento);
  if (perfil === 'publico') return;
  const usuario = USUARIOS_DEMO.find((u) => u.id === ID[perfil])!;
  localStorage.setItem('globo2.sesion.v4', JSON.stringify({ usuario, token: null, exp: null }));
}

export function renderizarRuta(ruta: string, perfil: Perfil, opciones: { consentimiento?: 'medicion' | 'rechazo' } = {}) {
  conSesion(perfil, opciones.consentimiento);
  return render(
    <StoreProvider>
      <MemoryRouter initialEntries={[ruta]}>
        <Rutas />
      </MemoryRouter>
    </StoreProvider>,
  );
}
