// Reclasifica una vez contra el Plan de Desarrollo lo que ya existe (plan del Vigía §7): `npm run vigia:reclasificar`.
// - Sin variables: muestra el resultado con los datos locales del prototipo (boletín + radar).
// - Con SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY: además guarda programa, metas y relevancia en las tablas noticias y ofertas
//   (solo en las filas que NO vienen del Vigía, que ya traen su clasificación).

import { programaPorCodigo } from '../src/data/pdd.ts';
import { HOY, NOTICIAS } from '../src/data/radar.ts';
import { OFERTAS } from '../src/lib/oferta.ts';
import { construirHallazgos, hallazgoDeNoticia, hallazgoDeOferta, type Hallazgo } from '../src/lib/vigia.ts';
import { crearClienteRest } from '../agente/repositorio/supabase.ts';

const { hallazgos, descartados } = construirHallazgos(NOTICIAS, OFERTAS, HOY);
// Todo lo existente, también lo cerrado (queda en el historial con su programa y meta).
const existentes = [...OFERTAS.filter((o) => o.origen !== 'vigia').map(hallazgoDeOferta), ...NOTICIAS.filter((n) => n.origen !== 'vigia').map(hallazgoDeNoticia)];
const porPrograma = new Map<number, number>();
for (const h of existentes) for (const p of h.pdd.programas) porPrograma.set(p, (porPrograma.get(p) ?? 0) + 1);

console.log(`\nReclasificados contra el plan: ${existentes.length} (ofertas del boletín, también las cerradas, y noticias). Sin programa: ${existentes.filter((h) => !h.pdd.programas.length).length}.`);
console.log('Programas más frecuentes:');
for (const [p, n] of [...porPrograma].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  ${String(n).padStart(4)}  ${p}. ${programaPorCodigo.get(p)?.nombre}`);
console.log(`Hallazgos del Vigía (simulados): ${hallazgos.filter((h) => h.origen === 'vigia').length} · descartados por reglas: ${descartados.length}`);

const url = process.env.SUPABASE_URL;
const llave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
if (!url || !llave) {
  console.log('\nSin SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY: no se escribió nada (solo vista previa).');
} else {
  const rest = crearClienteRest(url, llave);
  const cambios = (h: Hallazgo) => ({ pdd_objetivo: h.pdd.objetivo, pdd_programas: h.pdd.programas, pdd_metas: h.pdd.metas, relevancia: h.relevancia, justificacion: h.justificacion, es_aliado: h.esAliado, organizacion: h.organizacion });
  let n = 0;
  for (const h of existentes) {
    if (!h.ref) continue;
    const tabla = h.ref.tipo === 'oferta' ? 'ofertas' : 'noticias';
    await rest.actualizar(tabla, `id=eq.${encodeURIComponent(h.ref.id)}&origen=neq.vigia`, cambios(h));
    if (++n % 100 === 0) console.log(`  ${n} filas…`);
  }
  console.log(`\nActualizadas ${n} filas en Supabase.`);
}
