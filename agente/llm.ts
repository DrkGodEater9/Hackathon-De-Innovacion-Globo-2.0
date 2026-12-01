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

/** Respuesta HTTP mínima: la misma forma sirve con fetch (Node, Deno) y con UrlFetchApp (Apps Script). */
export interface RespuestaHttp {
  estado: number;
  cabecera(nombre: string): string | null;
  texto(): Promise<string>;
}
export interface OpcionesHttp {
  metodo: 'POST';
  cabeceras: Record<string, string>;
  cuerpo: string;
  timeoutMs: number;
}
/** Cómo se hace una llamada HTTP. Apps Script no tiene fetch ni AbortController: allí se inyecta uno con UrlFetchApp. */
export type Transporte = (url: string, opciones: OpcionesHttp) => Promise<RespuestaHttp>;

/**
 * Dónde se recuerdan los proveedores en pausa (p. ej. tras un 429). En un servidor que dura basta la memoria;
 * en Apps Script cada petición es una ejecución nueva, así que se inyecta uno persistente (CacheService).
 */
export interface AlmacenPausas {
  /** Instante (ms desde 1970) hasta el cual la clave está en pausa, o undefined. */
  obtener(clave: string): number | undefined;
  guardar(clave: string, hastaMs: number): void;
  /** Opcional: lee de una vez todas las claves que se van a consultar (en Apps Script, una sola lectura de CacheService). */
  precargar?(claves: string[]): void;
}

export interface DepsLLM {
  transporte?: Transporte;
  pausas?: AlmacenPausas;
  dormir?: (ms: number) => Promise<void>;
  ahora?: () => number;
}

export const transporteFetch: Transporte = async (url, o) => {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), o.timeoutMs);
  try {
    const r = await fetch(url, { method: o.metodo, headers: o.cabeceras, body: o.cuerpo, signal: ctrl.signal });
    return { estado: r.status, cabecera: (n) => r.headers.get(n), texto: () => r.text() };
  } finally {
    clearTimeout(reloj);
  }
};

export function pausasEnMemoria(): AlmacenPausas {
  const m = new Map<string, number>();
  return { obtener: (k) => m.get(k), guardar: (k, h) => void m.set(k, h) };
}

class ErrorProveedor extends Error {
  pausaMs: number;
  reintentable: boolean;
  /** 'llave': el límite es de esa llave (429, 401, 403). 'modelo': afecta a todas las llaves de ese modelo (saturación, caída). */
  ambito: 'llave' | 'modelo';
  constructor(mensaje: string, pausaMs: number, reintentable = false, ambito: 'llave' | 'modelo' = 'modelo') {
    super(mensaje);
    this.pausaMs = pausaMs;
    this.reintentable = reintentable;
    this.ambito = ambito;
  }
}

/**
 * Cliente de IA con salto automático. El orden de intento es el de `proveedores`, que `leerConfig` arma así:
 * el mejor modelo con TODAS sus llaves → el siguiente modelo con todas sus llaves → el siguiente proveedor.
 * Las pausas se guardan por llave y modelo (nunca se guarda la llave, solo su posición).
 */
export function crearClienteLLM(proveedores: ProveedorLLM[], timeoutMs = 25000, deps: DepsLLM = {}): ClienteLLM {
  const transporte = deps.transporte ?? transporteFetch;
  const pausas = deps.pausas ?? pausasEnMemoria();
  const dormir = deps.dormir ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));
  const ahora = deps.ahora ?? Date.now;

  const claveModelo = (p: ProveedorLLM) => `${p.nombre}:${p.modelo}`;
  const claveLlave = (p: ProveedorLLM) => `${claveModelo(p)}:k${p.llaveN ?? 0}`;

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
    let r: RespuestaHttp;
    try {
      r = await transporte(`${p.url}/chat/completions`, {
        metodo: 'POST',
        cabeceras: { 'Content-Type': 'application/json', ...(p.apiKey ? { Authorization: `Bearer ${p.apiKey}` } : {}) },
        cuerpo: JSON.stringify(cuerpo),
        timeoutMs,
      });
    } catch (e) {
      throw new ErrorProveedor(`${p.nombre}: sin conexión o tiempo agotado (${(e as Error).name})`, 20_000);
    }
    if (r.estado < 200 || r.estado >= 300) {
      // El cuerpo del error puede ser largo; se recorta y nunca incluye la llave.
      const detalle = (await r.texto().catch(() => '')).slice(0, 300).replace(/\s+/g, ' ');
      const espera = Number(r.cabecera('retry-after'));
      const pausaMs =
        r.estado === 429 ? (Number.isFinite(espera) && espera > 0 ? espera * 1000 : 60_000)
        : r.estado === 401 || r.estado === 403 ? 10 * 60_000
        // 503 = modelo saturado: suele durar minutos, así que se deja descansar y se usa otro.
        : r.estado === 503 ? 2 * 60_000
        : r.estado >= 500 ? 30_000
        : 0;
      const porLlave = r.estado === 429 || r.estado === 401 || r.estado === 403;
      throw new ErrorProveedor(`${p.nombre} (${p.modelo}): HTTP ${r.estado} ${detalle}`, pausaMs, r.estado === 503 || r.estado === 500 || r.estado === 502, porLlave ? 'llave' : 'modelo');
    }
    const datos = JSON.parse(await r.texto()) as {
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

  const enPausa = (p: ProveedorLLM) => (pausas.obtener(claveLlave(p)) ?? 0) > ahora() || (pausas.obtener(claveModelo(p)) ?? 0) > ahora();

  return {
    disponible: proveedores.length > 0,
    // Una entrada por proveedor y modelo (aunque haya varias llaves).
    proveedores: [...new Set(proveedores.map(claveModelo))],
    async completar(req) {
      const errores: string[] = [];
      pausas.precargar?.(proveedores.flatMap((p) => [claveLlave(p), claveModelo(p)]));
      const activos = proveedores.filter((p) => !enPausa(p));
      proveedores.filter((p) => enPausa(p)).forEach((p) => errores.push(`${claveLlave(p)}: en pausa (saturado o sin cupo)`));
      for (const [i, p] of activos.entries()) {
        const esElUltimo = i === activos.length - 1;
        for (let intento = 0; intento < 2; intento++) {
          try {
            return await llamar(p, req);
          } catch (e) {
            const err = e as ErrorProveedor;
            // Saturación momentánea: solo se reintenta si no queda otro modelo o llave al cual saltar.
            if (intento === 0 && err.reintentable && esElUltimo) {
              await dormir(1500);
              continue;
            }
            if (err.pausaMs) pausas.guardar(err.ambito === 'llave' ? claveLlave(p) : claveModelo(p), ahora() + err.pausaMs);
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
