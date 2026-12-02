// Reclasifica una vez contra el Plan de Desarrollo lo que ya existe (plan del Vigía §7): `npm run vigia:reclasificar`.
// Solo muestra el resultado con los datos locales del prototipo (boletín + radar); no escribe en ningún almacén.
// En producción, `npm run gas:cargar` sube a las hojas los datos ya clasificados.

import { programaPorCodigo } from '../src/data/pdd.ts';
import { HOY, NOTICIAS } from '../src/data/radar.ts';
import { OFERTAS } from '../src/lib/oferta.ts';
import { construirHallazgos, hallazgoDeNoticia, hallazgoDeOferta } from '../src/lib/vigia.ts';

const { hallazgos, descartados } = construirHallazgos(NOTICIAS, OFERTAS, HOY);
// Todo lo existente, también lo cerrado (queda en el historial con su programa y meta).
const existentes = [...OFERTAS.filter((o) => o.origen !== 'vigia').map(hallazgoDeOferta), ...NOTICIAS.filter((n) => n.origen !== 'vigia').map(hallazgoDeNoticia)];
const porPrograma = new Map<number, number>();
for (const h of existentes) for (const p of h.pdd.programas) porPrograma.set(p, (porPrograma.get(p) ?? 0) + 1);

console.log(`\nReclasificados contra el plan: ${existentes.length} (ofertas del boletín, también las cerradas, y noticias). Sin programa: ${existentes.filter((h) => !h.pdd.programas.length).length}.`);
console.log('Programas más frecuentes:');
for (const [p, n] of [...porPrograma].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  ${String(n).padStart(4)}  ${p}. ${programaPorCodigo.get(p)?.nombre}`);
console.log(`Hallazgos del Vigía (simulados): ${hallazgos.filter((h) => h.origen === 'vigia').length} · descartados por reglas: ${descartados.length}`);
