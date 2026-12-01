// Empaqueta el backend para Google Apps Script: `npm run gas:construir` → gas/Code.js
//
// Apps Script no tiene módulos, así que todo (agente, repositorio, núcleo y datos) va en UN archivo. Dos decisiones:
//  1. format 'iife': nada se filtra al ámbito global salvo lo que se declara a propósito abajo.
//  2. async/await se convierte en generadores (`supported: async-await false`): usan el `Promise` global, que el paquete
//     reemplaza por una versión síncrona (agente/gas/promesa-sincrona.ts). Así `doPost` puede devolver el resultado.
// Las funciones que Apps Script debe encontrar por nombre (doGet, doPost, los activadores y las que se ejecutan desde el
// editor) se agregan como declaraciones de nivel superior: ni el editor ni los activadores ven funciones dentro del IIFE.

import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';

export const FUNCIONES_GLOBALES = ['doGet', 'doPost', 'vigiaCorrida', 'instalarActivadores', 'configurar', 'cargarSemillas'];

/** Patrones de llaves y tokens conocidos: si alguno aparece en el paquete, el build falla. */
export const PATRONES_SECRETOS = [/gsk_[A-Za-z0-9]{20,}/, /AIza[0-9A-Za-z_-]{30,}/, /sk-or-v1-[0-9a-f]{20,}/, /sk-[A-Za-z0-9]{32,}/, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./];

export async function construirGas({ salida = 'gas/Code.js', silencioso = false } = {}) {
  const r = await build({
    entryPoints: ['agente/entradas/apps-script.ts'],
    bundle: true,
    write: false,
    outfile: salida,
    format: 'iife',
    platform: 'neutral',
    target: 'es2020',
    supported: { 'async-await': false },
    mainFields: ['module', 'main'],
    legalComments: 'none',
    logLevel: silencioso ? 'silent' : 'info',
  });
  const envoltorios = FUNCIONES_GLOBALES.map((f) => `function ${f}(e) { return globalThis.__globo.${f}(e); }`).join('\n');
  const codigo = `// ARCHIVO GENERADO por \`npm run gas:construir\` desde agente/. No lo edites aquí ni lo subas al repositorio.\n${r.outputFiles[0].text}\n${envoltorios}\n`;
  for (const re of PATRONES_SECRETOS) {
    if (re.test(codigo)) throw new Error(`El paquete contiene algo que parece una llave (${re}). No se genera ${salida}.`);
  }
  if (salida) {
    mkdirSync('gas', { recursive: true });
    writeFileSync(salida, codigo);
  }
  return codigo;
}

// Se ejecuta solo cuando se llama directamente (node gas/construir.mjs), no cuando se importa desde las pruebas.
if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('construir.mjs')) {
  const codigo = await construirGas();
  console.log(`gas/Code.js generado (${(codigo.length / 1024).toFixed(0)} KB).`);
}
