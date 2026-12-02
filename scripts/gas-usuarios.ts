// `npm run gas:usuarios`: crea (o actualiza) en el backend de Apps Script las dos cuentas de demostración, con los mismos
// datos que muestra la pantalla de ingreso (src/lib/autenticacion.ts). La clave viaja una vez hacia el backend, que solo
// guarda un hash con sal; en la hoja `usuarios` no queda ni la clave ni el documento.
//
// Variables (de tu entorno o de un archivo .env que NO se sube al repositorio):
//   VITE_API_URL   la URL de la aplicación web (termina en /exec)
//   CRON_TOKEN     el mismo valor que pusiste en las propiedades del script
// Para cuentas reales, no uses estas: llama a la operación `crear_usuario` con claves propias (ver gas/README.md).

import { USUARIOS_DEMO } from '../src/data/seed.ts';
import { CUENTAS } from '../src/lib/autenticacion.ts';

try { process.loadEnvFile('.env'); } catch { /* sin .env */ }

const url = process.env.VITE_API_URL || process.env.GAS_URL;
const token = process.env.CRON_TOKEN;
if (!url || !token) {
  console.error('Faltan variables: VITE_API_URL (la URL …/exec) y CRON_TOKEN (la clave de administración). Ponlas en tu entorno o en .env.');
  process.exit(1);
}

let fallas = 0;
for (const c of CUENTAS) {
  const u = USUARIOS_DEMO.find((x) => x.id === c.usuarioId)!;
  const cuerpo = { accion: 'admin', token, op: 'crear_usuario', id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, entidadId: u.entidadId, tipoDocumento: c.tipoDocumento, documento: c.documento, clave: c.claveDemo };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo) });
  const datos = (await r.json().catch(() => null)) as { ok?: boolean; estado?: number; error?: string } | null;
  if (datos?.ok) console.log(`✓ ${u.rol} · documento ${c.documento}`);
  else { fallas++; console.error(`✗ ${u.rol}: ${datos?.error ?? `HTTP ${r.status}`}`); }
}
process.exit(fallas ? 1 : 0);
