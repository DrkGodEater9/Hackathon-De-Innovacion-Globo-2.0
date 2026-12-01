// `npm run gas:cargar [operación]`: ejecuta una operación de administración en el backend de Apps Script ya desplegado.
//   semillas (por defecto)  sube a las hojas los datos del prototipo (oferta, noticias, interacciones, fuentes)
//   reclasificar            reclasifica contra el Plan de Desarrollo lo que no viene del Vigía
//   vigia                   ejecuta una corrida del Vigía ahora mismo
//   estado                  muestra filas por tabla, activadores e IA configurada
//
// Variables (de tu entorno o de un archivo .env que NO se sube al repositorio):
//   VITE_API_URL   la URL de la aplicación web (termina en /exec)
//   CRON_TOKEN     el mismo valor que pusiste en las propiedades del script
// El token no se pasa por la línea de comandos ni se imprime.

try { process.loadEnvFile('.env'); } catch { /* sin .env */ }

const url = process.env.VITE_API_URL || process.env.GAS_URL;
const token = process.env.CRON_TOKEN;
const op = process.argv[2] ?? 'semillas';

if (!url || !token) {
  console.error('Faltan variables: VITE_API_URL (la URL …/exec) y CRON_TOKEN (la clave de administración). Ponlas en tu entorno o en .env.');
  process.exit(1);
}
if (!['semillas', 'reclasificar', 'vigia', 'estado'].includes(op)) {
  console.error('Operación desconocida. Usa: semillas | reclasificar | vigia | estado');
  process.exit(1);
}

console.log(`Ejecutando «${op}» en el backend… (puede tardar uno o dos minutos)`);
const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion: 'admin', token, op }) });
const texto = await r.text();
let datos;
try { datos = JSON.parse(texto); } catch { datos = null; }
if (!datos) {
  console.error(`El backend no respondió JSON (HTTP ${r.status}). ¿La URL es la de la aplicación web desplegada (/exec) y el acceso es «Cualquier persona»?`);
  process.exit(1);
}
console.log(JSON.stringify(datos, null, 2));
process.exit(datos.ok ? 0 : 1);
