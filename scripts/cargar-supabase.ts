// Carga inicial de Supabase con los datos del prototipo: `npm run supabase:cargar`.
// Sube ofertas del boletín (enriquecidas), noticias simuladas del radar e interacciones sintéticas.
// Requiere en .env: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (llave secreta: nunca en el frontend ni en el repo).
// Se puede repetir sin duplicar: hace upsert por id.

import { crearClienteRest, noticiaAFila, ofertaAFila } from '../agente/repositorio/supabase.ts';
import { NOTICIAS } from '../src/data/radar.ts';
import { generarInteracciones } from '../src/data/seed.ts';
import { OFERTAS } from '../src/lib/oferta.ts';

try {
  process.loadEnvFile('.env');
} catch {
  // sin .env
}
const url = process.env.SUPABASE_URL;
const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !llave) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env');
  process.exit(1);
}
const rest = crearClienteRest(url, llave);
const soloAlgunas = process.argv.includes('--sin-interacciones');

async function enLotes(tabla: string, filas: unknown[], tam = 500) {
  for (let i = 0; i < filas.length; i += tam) {
    await rest.insertar(tabla, filas.slice(i, i + tam), { upsert: true, conflicto: 'id' });
    process.stdout.write(`\r  ${tabla}: ${Math.min(i + tam, filas.length)}/${filas.length}`);
  }
  process.stdout.write('\n');
}

console.log(`Cargando datos del prototipo en ${new URL(url).hostname}`);
await enLotes('ofertas', OFERTAS.map(ofertaAFila));
await enLotes('noticias', NOTICIAS.map(noticiaAFila));
if (!soloAlgunas) {
  const its = generarInteracciones();
  await enLotes('interacciones', its.map((i) => ({ id: i.id, flujo: i.flujo, fecha_registro: i.fechaRegistro, entidad_id: i.entidadId, datos: i })));
}
console.log('Listo.');
