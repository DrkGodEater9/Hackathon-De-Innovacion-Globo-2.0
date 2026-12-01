// Empaqueta el asistente para las Edge Functions de Supabase: `npm run supabase:construir`.
// Genera supabase/functions/<funcion>/agente.bundle.js (no se sube al repo: se regenera antes de desplegar).

import { build } from 'esbuild';

await build({
  entryPoints: { agente: 'agente/entradas/supabase.ts' },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  mainFields: ['module', 'main'],
  outfile: 'supabase/functions/_compartido/agente.bundle.js',
  legalComments: 'none',
  logLevel: 'info',
});
