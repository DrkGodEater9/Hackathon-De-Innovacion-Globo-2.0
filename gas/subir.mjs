// `npm run gas:subir`: construye gas/Code.js y lo sube al proyecto de Apps Script con `clasp push`.
//
// El ID del proyecto (scriptId) no está en el repositorio: se toma de la variable GAS_SCRIPT_ID o de un .clasp.json local
// (copia .clasp.json.example). Antes de la primera vez: `npx clasp login` (abre el navegador; la sesión queda en tu usuario).
// Este script NO despliega la aplicación web: eso se hace una vez en el editor de Apps Script (ver gas/README.md).

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { construirGas } from './construir.mjs';

// En Windows, algunas terminales dan el directorio con la unidad en minúscula (c:\...). clasp compara esa ruta como TEXTO con la que
// devuelve el sistema (C:\...) y, si difieren, aborta con «Content directory is a symlink» aunque no haya ningún enlace.
// Se pasa al directorio con su forma canónica antes de lanzar clasp, sin desactivar su comprobación de seguridad.
process.chdir(realpathSync.native(process.cwd()));

try { process.loadEnvFile('.env'); } catch { /* sin .env */ }

const PLACEHOLDER = '<SCRIPT_ID>';
const envId = process.env.GAS_SCRIPT_ID && process.env.GAS_SCRIPT_ID !== PLACEHOLDER ? process.env.GAS_SCRIPT_ID : '';

let scriptId = envId;
if (existsSync('.clasp.json')) {
  const c = JSON.parse(readFileSync('.clasp.json', 'utf8'));
  if (!envId && c.scriptId && c.scriptId !== PLACEHOLDER) scriptId = c.scriptId;
}
if (!scriptId) {
  console.error([
    'Falta el ID del proyecto de Apps Script (scriptId). Hazlo de una de estas dos formas:',
    '  1. Variable de entorno:  GAS_SCRIPT_ID=<id>  (o en tu archivo .env, que no se sube al repositorio)',
    '  2. Copia .clasp.json.example como .clasp.json y reemplaza <SCRIPT_ID>',
    'El ID está en el editor de Apps Script: Configuración del proyecto → IDs → ID de la secuencia de comandos.',
  ].join('\n'));
  process.exit(1);
}
writeFileSync('.clasp.json', `${JSON.stringify({ scriptId, rootDir: 'gas' }, null, 2)}\n`);

if (!existsSync(join(homedir(), '.clasprc.json'))) {
  console.error('Aún no has iniciado sesión en clasp. Ejecuta una vez:  npx clasp login   (y vuelve a correr este comando).');
  process.exit(1);
}

const codigo = await construirGas();
console.log(`gas/Code.js generado (${(codigo.length / 1024).toFixed(0)} KB). Subiendo con clasp…`);
const r = spawnSync('npx', ['clasp', 'push', '--force'], { stdio: 'inherit', shell: true });
process.exit(r.status ?? 1);
