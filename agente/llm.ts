// Cliente de modelos de lenguaje con la API compatible con OpenAI (/chat/completions).
// La usan Groq, Gemini, OpenRouter, Ollama y muchos otros, así que un solo cliente sirve para todos.
// Si un proveedor falla (límite de uso, caída, modelo inexistente) se prueba el siguiente de la lista.

import type { ProveedorLLM } from './config.ts';

export interface LlamadaHerramienta {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export type MensajeLLM =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: LlamadaHerramienta[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface HerramientaLLM {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface PeticionLLM {
  mensajes: MensajeLLM[];
  herramientas?: HerramientaLLM[];
  /** 'none' obliga a responder con texto aunque haya herramientas (último paso del ciclo). */
  elegirHerramienta?: 'auto' | 'none';
  temperatura?: number;
  maxTokens?: number;
}

export interface ResultadoLLM {
  mensaje: { content: string | null; tool_calls?: LlamadaHerramienta[] };
  proveedor: string;
  modelo: string;
  tokens?: { entrada: number; salida: number };
}

export interface ClienteLLM {
  disponible: boolean;
  proveedores: string[];
  completar(p: PeticionLLM): Promise<ResultadoLLM>;
}

/** Ningún proveedor pudo responder (sin llaves configuradas, límites agotados o caídas). */
export class SinModeloError extends Error {
  constructor(detalle: string) {
    super(detalle);
    this.name = 'SinModeloError';
  }
}

class ErrorProveedor extends Error {
  pausaMs: number;
  reintentable: boolean;
  constructor(mensaje: string, pausaMs: number, reintentable = false) {
    super(mensaje);
    this.pausaMs = pausaMs;
    this.reintentable = reintentable;
  }
}

export function crearClienteLLM(proveedores: ProveedorLLM[], timeoutMs = 25000): ClienteLLM {
  // Proveedores en pausa (p. ej. después de un 429) para no insistir mientras se recuperan.
  const pausa = new Map<string, number>();

  async function llamar(p: ProveedorLLM, req: PeticionLLM): Promise<ResultadoLLM> {
    const cuerpo: Record<string, unknown> = {
      model: p.modelo,
      messages: req.mensajes,
      temperature: req.temperatura ?? 0.2,
      max_tokens: req.maxTokens ?? 1200,
    };
    if (req.herramientas?.length) {
      cuerpo.tools = req.herramientas;
      cuerpo.tool_choice = req.elegirHerramienta ?? 'auto';
    }
    const ctrl = new AbortController();
    const reloj = setTimeout(() => ctrl.abort(), timeoutMs);
    let r: Response;
    try {
      r = await fetch(`${p.url}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(p.apiKey ? { Authorization: `Bearer ${p.apiKey}` } : {}) },
        body: JSON.stringify(cuerpo),
        signal: ctrl.signal,
      });
    } catch (e) {
      throw new ErrorProveedor(`${p.nombre}: sin conexión o tiempo agotado (${(e as Error).name})`, 20_000);
    } finally {
      clearTimeout(reloj);
    }
    if (!r.ok) {
      // El cuerpo del error puede ser largo; se recorta y nunca incluye la llave.
      const detalle = (await r.text().catch(() => '')).slice(0, 300).replace(/\s+/g, ' ');
      const espera = Number(r.headers.get('retry-after'));
      const pausaMs =
        r.status === 429 ? (Number.isFinite(espera) && espera > 0 ? espera * 1000 : 60_000)
        : r.status === 401 || r.status === 403 ? 10 * 60_000
        // 503 = modelo saturado: suele durar minutos, así que se deja descansar y se usa otro.
        : r.status === 503 ? 2 * 60_000
        : r.status >= 500 ? 30_000
        : 0;
      throw new ErrorProveedor(`${p.nombre} (${p.modelo}): HTTP ${r.status} ${detalle}`, pausaMs, r.status === 503 || r.status === 500 || r.status === 502);
    }
    const datos = (await r.json()) as {
      choices?: { message?: { content?: string | null; tool_calls?: LlamadaHerramienta[] } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const m = datos.choices?.[0]?.message;
    if (!m) throw new ErrorProveedor(`${p.nombre}: respuesta sin mensaje`, 0);
    const llamadas = (m.tool_calls ?? []).filter((t) => t?.function?.name).map((t, i) => ({ ...t, id: t.id || `llamada_${i}`, type: 'function' as const }));
    return {
      mensaje: { content: m.content ?? null, tool_calls: llamadas.length ? llamadas : undefined },
      proveedor: p.nombre,
      modelo: p.modelo,
      tokens: datos.usage ? { entrada: datos.usage.prompt_tokens ?? 0, salida: datos.usage.completion_tokens ?? 0 } : undefined,
    };
  }

  return {
    disponible: proveedores.length > 0,
    proveedores: proveedores.map((p) => `${p.nombre}:${p.modelo}`),
    async completar(req) {
      const errores: string[] = [];
      // La pausa es por proveedor y modelo: si un modelo está saturado, otro de la misma llave puede responder.
      const clave = (p: ProveedorLLM) => `${p.nombre}:${p.modelo}`;
      const activos = proveedores.filter((p) => (pausa.get(clave(p)) ?? 0) <= Date.now());
      proveedores.filter((p) => !activos.includes(p)).forEach((p) => errores.push(`${clave(p)}: en pausa (saturado o sin cupo)`));
      for (const [i, p] of activos.entries()) {
        const esElUltimo = i === activos.length - 1;
        for (let intento = 0; intento < 2; intento++) {
          try {
            return await llamar(p, req);
          } catch (e) {
            const err = e as ErrorProveedor;
            // Saturación momentánea: solo se reintenta si no queda otro modelo al cual saltar.
            if (intento === 0 && err.reintentable && esElUltimo) {
              await new Promise((ok) => setTimeout(ok, 1500));
              continue;
            }
            if (err.pausaMs) pausa.set(clave(p), Date.now() + err.pausaMs);
            errores.push(err.message);
            break;
          }
        }
      }
      throw new SinModeloError(errores.length ? errores.join(' | ') : 'No hay proveedores de IA configurados');
    },
  };
}

/** Extrae el primer objeto JSON de un texto (los modelos a veces lo envuelven en ```json). */
export function extraerJSON<T>(texto: string | null | undefined): T | null {
  if (!texto) return null;
  const ini = texto.indexOf('{');
  const fin = texto.lastIndexOf('}');
  if (ini < 0 || fin <= ini) return null;
  try {
    return JSON.parse(texto.slice(ini, fin + 1)) as T;
  } catch {
    return null;
  }
}
