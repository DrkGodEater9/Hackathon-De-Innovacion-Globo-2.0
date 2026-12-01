// Servidor local para probar el asistente: `npm run agente` (puerto 8787).
// Vite redirige /api a este servidor (vite.config.ts), así la página y el asistente se prueban juntos.
// Lee las llaves de .env (copia .env.example). Sin llaves, responde 503 y la página usa el asistente por reglas.

import { createServer } from 'node:http';
import { HOY } from '../src/data/radar.ts';
import { leerConfig } from './config.ts';
import { crearManejador } from './http.ts';
import { crearClienteLLM } from './llm.ts';
import { crearRepositorioLocal } from './repositorio/local.ts';
import { crearRepositorioSupabase } from './repositorio/supabase.ts';

try {
  process.loadEnvFile('.env');
} catch {
  // Sin .env: se usan las variables del sistema.
}

const env = (k: string) => process.env[k];
const supabaseUrl = env('SUPABASE_URL');
const supabaseLlave = env('SUPABASE_SERVICE_ROLE_KEY');
const usarSupabase = env('REPOSITORIO') === 'supabase' && supabaseUrl && supabaseLlave;
const repo = usarSupabase ? crearRepositorioSupabase(supabaseUrl, supabaseLlave) : crearRepositorioLocal();
// Con datos locales la fecha de referencia es la del prototipo (sus datos están fechados al 30 nov 2026).
const config = leerConfig(env, { hoyPorDefecto: usarSupabase ? undefined : HOY });
const llm = crearClienteLLM(config.proveedores, config.timeoutMs);
const manejar = crearManejador({ repo, llm, config }, {
  origenes: (env('ORIGENES_PERMITIDOS') ?? '*').split(',').map((s) => s.trim()).filter(Boolean),
  limitePublico: config.limitePublico,
  limiteSesion: config.limiteSesion,
});

const puerto = Number(env('PUERTO') ?? 8787);
createServer(async (req, res) => {
  try {
    const cuerpo = req.method === 'POST' ? await new Promise<string>((ok, mal) => {
      let datos = '';
      req.setEncoding('utf8');
      req.on('data', (c: string) => {
        datos += c;
        if (datos.length > 64_000) req.destroy();
      });
      req.on('end', () => ok(datos));
      req.on('error', mal);
    }) : undefined;
    const peticion = new Request(`http://localhost${req.url ?? '/'}`, {
      method: req.method,
      headers: Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : [])),
      body: cuerpo,
    });
    const r = await manejar(peticion, req.socket.remoteAddress ?? 'local');
    res.writeHead(r.status, Object.fromEntries(r.headers.entries()));
    res.end(await r.text());
  } catch (e) {
    console.error(e);
    res.writeHead(500).end();
  }
}).listen(puerto, () => {
  console.log(`Asistente GLOBO escuchando en http://localhost:${puerto}`);
  console.log(`  Datos: ${repo.nombre} · Fecha de referencia: ${config.hoy()}`);
  console.log(config.proveedores.length
    ? `  IA: ${config.proveedores.map((p) => `${p.nombre} (${p.modelo})`).join(' → ')}`
    : '  IA: sin proveedores configurados (copia .env.example a .env y pon al menos una llave gratuita)');
});
