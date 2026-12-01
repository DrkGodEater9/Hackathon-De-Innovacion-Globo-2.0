// Configuración del asistente a partir de variables de entorno.
// No usa process.env directamente para funcionar igual en Node (servidor local) y en Deno (Supabase).

export type LeerEnv = (clave: string) => string | undefined;

export interface ProveedorLLM {
  nombre: string;
  url: string; // base compatible con OpenAI (termina antes de /chat/completions)
  apiKey?: string;
  /** Posición de la llave entre las del proveedor: sirve para recordar pausas por llave sin guardar la llave. */
  llaveN?: number;
  modelo: string;
}

export interface Config {
  proveedores: ProveedorLLM[];
  /** Fecha de referencia (AAAA-MM-DD) para saber qué ofertas están abiertas. */
  hoy: () => string;
  maxPasosAgente: number;
  timeoutMs: number;
  /** Máximo de mensajes por IP cada 10 minutos (sin sesión / con sesión). */
  limitePublico: number;
  limiteSesion: number;
}

// Valores por defecto. Los nombres de modelo cambian seguido: si un proveedor responde 404,
// revisa el modelo vigente en su consola y ponlo en <PROVEEDOR>_MODELO.
const PROVEEDORES: Record<string, { url: string; modelo: string; clave?: string }> = {
  // Modelos de chat con herramientas disponibles en Groq en dic. 2026 (consulta: GET /openai/v1/models).
  groq: { url: 'https://api.groq.com/openai/v1', modelo: 'openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b', clave: 'GROQ_API_KEY' },
  // Varios modelos separados por coma: si uno está saturado o agotó su cupo, se usa el siguiente con la misma llave.
  // Primero el "lite": responde en 1-2 s y fue el más estable en las pruebas (dic. 2026); los grandes quedan de respaldo.
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai', modelo: 'gemini-flash-lite-latest,gemini-3.5-flash,gemini-3.8-flash', clave: 'GEMINI_API_KEY' },
  // Modelos ":free" con herramientas disponibles en dic. 2026 (la lista cambia: https://openrouter.ai/models?q=free).
  openrouter: { url: 'https://openrouter.ai/api/v1', modelo: 'google/gemma-4-31b-it:free,nvidia/nemotron-3-ultra-550b-a55b:free', clave: 'OPENROUTER_API_KEY' },
  ollama: { url: 'http://localhost:11434/v1', modelo: 'qwen2.5:7b' },
  personalizado: { url: '', modelo: '', clave: 'LLM_API_KEY' },
};

/** «llave1, llave2» → ['llave1', 'llave2'] (sin vacíos ni repetidas). */
export const llavesDe = (v: string | undefined): string[] => [...new Set((v ?? '').split(',').map((k) => k.trim()).filter(Boolean))];

const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function leerConfig(env: LeerEnv, opciones: { hoyPorDefecto?: string } = {}): Config {
  const orden = (env('LLM_PROVEEDORES') ?? 'groq,gemini,openrouter')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const proveedores: ProveedorLLM[] = [];
  for (const nombre of orden) {
    const base = PROVEEDORES[nombre];
    if (!base) continue;
    const pre = nombre.toUpperCase();
    if (nombre === 'personalizado') {
      const url = env('LLM_URL');
      const modelo = env('LLM_MODELO');
      if (url && modelo) for (const [llaveN, apiKey] of llavesDe(env('LLM_API_KEY')).entries()) proveedores.push({ nombre, url: url.replace(/\/$/, ''), modelo, apiKey, llaveN });
      continue;
    }
    // Cada proveedor acepta varias llaves separadas por coma (GEMINI_API_KEY=llave1,llave2).
    const llaves = base.clave ? llavesDe(env(base.clave)) : [undefined];
    // Un proveedor con llave solo se usa si hay al menos una. Ollama (local) no necesita llave: basta con listarlo.
    if (base.clave && !llaves.length) continue;
    const url = (env(`${pre}_URL`) ?? base.url).replace(/\/$/, '');
    // Orden: mejor modelo con TODAS las llaves → siguiente modelo con todas las llaves → siguiente proveedor.
    for (const modelo of (env(`${pre}_MODELO`) ?? base.modelo).split(',').map((m) => m.trim()).filter(Boolean)) {
      for (const [llaveN, apiKey] of llaves.entries()) proveedores.push({ nombre, url, modelo, apiKey, llaveN });
    }
  }

  const fija = env('FECHA_REFERENCIA') ?? opciones.hoyPorDefecto;
  return {
    proveedores,
    hoy: () => fija ?? hoyLocal(),
    maxPasosAgente: Number(env('AGENTE_MAX_PASOS') ?? 4),
    timeoutMs: Number(env('LLM_TIMEOUT_MS') ?? 25000),
    limitePublico: Number(env('LIMITE_PUBLICO') ?? 20),
    limiteSesion: Number(env('LIMITE_SESION') ?? 60),
  };
}
