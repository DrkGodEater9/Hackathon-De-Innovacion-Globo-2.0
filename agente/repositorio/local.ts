// Datos locales del prototipo: los mismos que usa la página. Sirve para probar sin base de datos.

import { NOTICIAS } from '../../src/data/radar.ts';
import { generarInteracciones } from '../../src/data/seed.ts';
import type { Interaccion } from '../../src/data/types.ts';
import { INTERESES_SIMULADOS } from '../../src/data/vigia.ts';
import { OFERTAS } from '../../src/lib/oferta.ts';
import { construirHallazgos } from '../../src/lib/vigia.ts';
import type { ConteoInteres, Repositorio } from './tipos.ts';

export function crearRepositorioLocal(): Repositorio {
  let interacciones: Interaccion[] | null = null;
  // Intereses en memoria: los simulados + los que se registren mientras corre el servidor (uno por huella y hallazgo).
  const votos = new Map<string, Set<string>>();
  const comentarios = new Map<string, number>();
  return {
    nombre: 'local',
    ofertas: async () => OFERTAS,
    noticias: async () => NOTICIAS,
    interacciones: async () => (interacciones ??= generarInteracciones()),
    hallazgos: async (hoy) => construirHallazgos(NOTICIAS, OFERTAS, hoy).hallazgos,
    async intereses() {
      const m = new Map<string, ConteoInteres>();
      for (const [k, v] of Object.entries(INTERESES_SIMULADOS)) m.set(k, { total: v.total, comentarios: v.comentarios.length });
      for (const [k, s] of votos) { const b = m.get(k) ?? { total: 0, comentarios: 0 }; m.set(k, { total: b.total + s.size, comentarios: b.comentarios + (comentarios.get(k) ?? 0) }); }
      return m;
    },
    async registrarInteres(r) {
      const s = votos.get(r.clave) ?? new Set<string>();
      if (s.has(r.huella)) return false;
      s.add(r.huella);
      votos.set(r.clave, s);
      if (r.comentario) comentarios.set(r.clave, (comentarios.get(r.clave) ?? 0) + 1);
      return true;
    },
  };
}
