// Datos locales del prototipo: los mismos que usa la página. Sirve para probar sin base de datos.

import { NOTICIAS } from '../../src/data/radar.ts';
import { generarInteracciones } from '../../src/data/seed.ts';
import type { Interaccion } from '../../src/data/types.ts';
import { OFERTAS } from '../../src/lib/oferta.ts';
import type { Repositorio } from './tipos.ts';

export function crearRepositorioLocal(): Repositorio {
  let interacciones: Interaccion[] | null = null;
  return {
    nombre: 'local',
    ofertas: async () => OFERTAS,
    noticias: async () => NOTICIAS,
    interacciones: async () => (interacciones ??= generarInteracciones()),
  };
}
