// Promesa síncrona para Google Apps Script.
//
// PROBLEMA: `doPost` debe DEVOLVER la respuesta; si devuelve una Promesa, Apps Script no la espera. Pero el agente
// está escrito con async/await. Como todo el I/O de Apps Script (UrlFetchApp, SpreadsheetApp, CacheService) ya es
// SÍNCRONO, no hay asincronía real que esperar: basta con vaciar las tareas pendientes antes de responder.
//
// SOLUCIÓN (solo en el paquete de Apps Script, el código del agente no cambia):
//   1. esbuild compila a es2016, que convierte async/await en generadores que usan el identificador global `Promise`.
//   2. El paquete instala esta clase como `Promise` global.
//   3. `correrSincrono(f)` ejecuta f y vacía la cola (en un bucle, sin recursión: la pila no crece con cada await).
// Si algo quedara pendiente (asincronía real: setTimeout, fetch), `correrSincrono` falla con un mensaje claro.

type Tarea = () => void;
const cola: Tarea[] = [];
let cabeza = 0;
const programar = (t: Tarea) => void cola.push(t);

/** Ejecuta las tareas programadas hasta que no quede ninguna. */
export function drenar() {
  while (cabeza < cola.length) {
    const t = cola[cabeza++];
    t();
    // Compacta la cola de vez en cuando para no acumular memoria en corridas largas.
    if (cabeza > 2048 && cabeza * 2 > cola.length) {
      cola.splice(0, cabeza);
      cabeza = 0;
    }
  }
  cola.length = 0;
  cabeza = 0;
}

type Resolver<T> = (valor?: T | PromiseLike<T>) => void;
type Rechazar = (motivo?: unknown) => void;

export class PromesaSincrona<T = unknown> implements PromiseLike<T> {
  private estado: 0 | 1 | 2 = 0; // 0 pendiente · 1 cumplida · 2 rechazada
  private valor: unknown = undefined;
  private oyentes: Tarea[] = [];
  private cerrada = false; // ya se llamó a resolve/reject (aunque aún espere a un thenable)

  constructor(ejecutor: (resolve: Resolver<T>, reject: Rechazar) => void) {
    const resolver: Resolver<T> = (v) => {
      if (this.cerrada) return;
      this.cerrada = true;
      this.adoptar(v);
    };
    const rechazar: Rechazar = (e) => {
      if (this.cerrada) return;
      this.cerrada = true;
      this.cerrar(2, e);
    };
    try {
      ejecutor(resolver, rechazar);
    } catch (e) {
      rechazar(e);
    }
  }

  private adoptar(v: unknown): void {
    if (v === this) return this.cerrar(2, new TypeError('Una promesa no puede resolverse con ella misma'));
    if (v !== null && (typeof v === 'object' || typeof v === 'function')) {
      let entonces: unknown;
      try {
        entonces = (v as { then?: unknown }).then;
      } catch (e) {
        return this.cerrar(2, e);
      }
      if (typeof entonces === 'function') {
        let usada = false;
        programar(() => {
          try {
            entonces.call(v, (x: unknown) => { if (!usada) { usada = true; this.adoptar(x); } }, (e: unknown) => { if (!usada) { usada = true; this.cerrar(2, e); } });
          } catch (e) {
            if (!usada) { usada = true; this.cerrar(2, e); }
          }
        });
        return;
      }
    }
    this.cerrar(1, v);
  }

  private cerrar(estado: 1 | 2, valor: unknown) {
    if (this.estado !== 0) return;
    this.estado = estado;
    this.valor = valor;
    for (const o of this.oyentes) programar(o);
    this.oyentes = [];
  }

  then<A = T, B = never>(
    alCumplir?: ((v: T) => A | PromiseLike<A>) | null,
    alRechazar?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromesaSincrona<A | B> {
    return new PromesaSincrona<A | B>((resolve, reject) => {
      const correr = () => {
        const cb = this.estado === 1 ? alCumplir : alRechazar;
        if (typeof cb !== 'function') {
          if (this.estado === 1) resolve(this.valor as A);
          else reject(this.valor);
          return;
        }
        try {
          resolve(cb(this.valor as never));
        } catch (e) {
          reject(e);
        }
      };
      if (this.estado === 0) this.oyentes.push(correr);
      else programar(correr);
    });
  }

  catch<B = never>(alRechazar?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.then(undefined, alRechazar);
  }

  finally(f?: (() => void) | null) {
    return this.then(
      (v) => PromesaSincrona.resolve(f?.()).then(() => v),
      (e) => PromesaSincrona.resolve(f?.()).then(() => { throw e; }),
    );
  }

  static resolve<U = undefined>(v?: U | PromiseLike<U>): PromesaSincrona<U> {
    return v instanceof PromesaSincrona ? v : new PromesaSincrona<U>((r) => r(v));
  }

  static reject<U = never>(e?: unknown): PromesaSincrona<U> {
    return new PromesaSincrona<U>((_, rej) => rej(e));
  }

  static all(items: Iterable<unknown>): PromesaSincrona<unknown[]> {
    return new PromesaSincrona<unknown[]>((resolve, reject) => {
      const lista = [...items];
      if (!lista.length) return resolve([]);
      const salida = new Array<unknown>(lista.length);
      let pendientes = lista.length;
      lista.forEach((it, i) => PromesaSincrona.resolve(it).then((v) => { salida[i] = v; if (--pendientes === 0) resolve(salida); }, reject));
    });
  }

  static allSettled(items: Iterable<unknown>): PromesaSincrona<({ status: 'fulfilled'; value: unknown } | { status: 'rejected'; reason: unknown })[]> {
    return PromesaSincrona.all([...items].map((it) => PromesaSincrona.resolve(it).then(
      (value) => ({ status: 'fulfilled' as const, value }),
      (reason) => ({ status: 'rejected' as const, reason }),
    ))) as never;
  }

  static race(items: Iterable<unknown>): PromesaSincrona<unknown> {
    return new PromesaSincrona<unknown>((resolve, reject) => {
      for (const it of items) PromesaSincrona.resolve(it).then(resolve, reject);
    });
  }
}

/** Instala la promesa síncrona como `Promise` global. Debe ejecutarse antes de llamar a cualquier función async. */
export function instalarPromesaSincrona() {
  (globalThis as unknown as { Promise: unknown }).Promise = PromesaSincrona;
}

/**
 * Ejecuta `f` y devuelve su resultado de forma síncrona (o lanza su error).
 * Solo sirve cuando todo el I/O es síncrono, que es el caso de Apps Script.
 */
export function correrSincrono<T>(f: () => T | PromiseLike<T>): T {
  let fin: { ok: true; v: T } | { ok: false; e: unknown } | undefined;
  PromesaSincrona.resolve()
    .then(f)
    .then((v) => { fin = { ok: true, v: v as T }; }, (e) => { fin = { ok: false, e }; });
  drenar();
  if (!fin) {
    throw new Error('La operación quedó pendiente: hay asincronía real (setTimeout, fetch o una Promesa nativa) que Apps Script no admite.');
  }
  if (!fin.ok) throw fin.e;
  return fin.v;
}
