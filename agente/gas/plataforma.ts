// Adaptadores de Google Apps Script: lo único del backend que toca servicios de Google. Todo lo demás (agente, repositorio,
// núcleo de solicitudes) es TypeScript puro que corre igual en Node. Cada adaptador implementa una interfaz pequeña definida
// en el código puro, así se puede cambiar de plataforma o probar con un almacén en memoria.

import type { LeerEnv } from '../config.ts';
import { filaDeCeldas, celdasDeFila, ESQUEMAS, encabezadosDe, type AlmacenHojas, type Esquema, type Fila, type Tabla } from '../repositorio/hojas.ts';
import type { AlmacenContadores } from '../limite.ts';
import type { AlmacenPausas, RespuestaHttp, Transporte } from '../llm.ts';

export const ZONA = 'America/Bogota';

/** Contador de llamadas HTTP de la ejecución (la cuota gratuita es de ~20.000 UrlFetch por día). */
export interface Uso { http: number }

// ---------- Propiedades del script (llaves y secretos: nunca en el código ni en el frontend) ----------

export const leerEnvGas: LeerEnv = (clave) => PropertiesService.getScriptProperties().getProperty(clave) || undefined;

// ---------- HTTP ----------

const cabeceraSinMayusculas = (h: Record<string, string>) => {
  const m: Record<string, string> = {};
  for (const k of Object.keys(h)) m[k.toLowerCase()] = h[k];
  return (n: string) => m[n.toLowerCase()] ?? null;
};

/**
 * Transporte para el cliente de IA. UrlFetchApp es síncrono y no tiene tiempo máximo configurable por llamada
 * (el límite lo pone Apps Script): `timeoutMs` no se usa. Un error de red lanza excepción, igual que fetch.
 */
export function transporteUrlFetch(uso: Uso): Transporte {
  return async (url, o) => {
    uso.http++;
    const { 'Content-Type': tipo, ...cabeceras } = o.cabeceras;
    const r = UrlFetchApp.fetch(url, { method: 'post', contentType: tipo ?? 'application/json', headers: cabeceras, payload: o.cuerpo, muteHttpExceptions: true, followRedirects: true });
    const cab = cabeceraSinMayusculas(r.getHeaders());
    const respuesta: RespuestaHttp = { estado: r.getResponseCode(), cabecera: cab, texto: async () => r.getContentText() };
    return respuesta;
  };
}

/** Descarga varias fuentes a la vez con fetchAll. Si el lote falla por una URL inválida, reintenta de una en una. */
export function traerVariosGas(uso: Uso) {
  return (urls: string[]): (string | Error)[] => {
    const opciones = (u: string) => ({ url: u, method: 'get', muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'GLOBO-Radar/1.0 (+bogota.gov.co)', Accept: 'application/rss+xml, application/xml, text/xml' } });
    const leer = (r: GasHttpResponse) => (r.getResponseCode() === 200 ? r.getContentText() : new Error(`HTTP ${r.getResponseCode()}`));
    uso.http += urls.length;
    try {
      return UrlFetchApp.fetchAll(urls.map(opciones)).map(leer);
    } catch {
      return urls.map((u) => {
        try { return leer(UrlFetchApp.fetch(u, opciones(u))); } catch (e) { return e instanceof Error ? e : new Error(String(e)); }
      });
    }
  };
}

// ---------- Pausas de la IA y contadores de uso (CacheService) ----------

/**
 * Cada petición a Apps Script es una ejecución nueva: las pausas deben vivir fuera de la memoria. Se guardan en CacheService
 * (TTL = lo que dura la pausa, máx. 6 h). Se guardan por proveedor/modelo/posición de llave, nunca la llave.
 */
export function pausasCache(): AlmacenPausas {
  const cache = CacheService.getScriptCache();
  const memo = new Map<string, number | undefined>();
  const k = (c: string) => `pausa:${c}`;
  return {
    precargar(claves) {
      const nuevas = claves.filter((c) => !memo.has(c));
      if (!nuevas.length) return;
      const got = cache.getAll(nuevas.map(k));
      for (const c of nuevas) memo.set(c, got[k(c)] != null ? Number(got[k(c)]) : undefined);
    },
    obtener(c) {
      if (!memo.has(c)) { const v = cache.get(k(c)); memo.set(c, v != null ? Number(v) : undefined); }
      return memo.get(c);
    },
    guardar(c, hasta) {
      memo.set(c, hasta);
      const ttl = Math.max(1, Math.min(21_600, Math.ceil((hasta - Date.now()) / 1000)));
      cache.put(k(c), String(hasta), ttl);
    },
  };
}

export function contadoresCache(): AlmacenContadores {
  const cache = CacheService.getScriptCache();
  return {
    leer: (c) => Number(cache.get(c) ?? 0) || 0,
    escribir: (c, n, ttl) => cache.put(c, String(n), Math.max(1, Math.min(21_600, ttl))),
  };
}

// ---------- Caché de lecturas, troceada y comprimida ----------

/**
 * CacheService admite 100 KB por valor. Un texto grande (p. ej. las interacciones) se comprime (gzip + base64) y se parte en
 * trozos; un registro `meta` con una versión aleatoria evita leer trozos de dos escrituras distintas mezclados.
 */
export function crearCacheTroceado(prefijo = 'g1') {
  const cache = CacheService.getScriptCache();
  const TROZO = 90_000; // caracteres base64 (ASCII = 1 byte cada uno), con margen bajo los 100 KB
  const LOTE = 40;
  const claveMeta = (c: string) => `${prefijo}:${c}:meta`;
  const claveTrozo = (c: string, v: string, i: number) => `${prefijo}:${c}:${v}:${i}`;
  return {
    leer(clave: string): string | null {
      const meta = cache.get(claveMeta(clave));
      if (!meta) return null;
      const [v, n] = meta.split('|');
      const claves = Array.from({ length: Number(n) }, (_, i) => claveTrozo(clave, v, i));
      const got = cache.getAll(claves);
      let b64 = '';
      for (const c of claves) { if (got[c] == null) return null; b64 += got[c]; }
      return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b64), 'application/x-gzip')).getDataAsString();
    },
    escribir(clave: string, texto: string, ttlSeg: number) {
      const b64 = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(texto)).getBytes());
      const v = Utilities.getUuid().slice(0, 8);
      const trozos: string[] = [];
      for (let i = 0; i < b64.length; i += TROZO) trozos.push(b64.slice(i, i + TROZO));
      for (let i = 0; i < trozos.length; i += LOTE) {
        const grupo: Record<string, string> = {};
        trozos.slice(i, i + LOTE).forEach((t, j) => { grupo[claveTrozo(clave, v, i + j)] = t; });
        cache.putAll(grupo, ttlSeg);
      }
      cache.put(claveMeta(clave), `${v}|${trozos.length}`, ttlSeg); // la meta va al final: nadie lee una escritura a medias
    },
    borrar(clave: string) { cache.remove(claveMeta(clave)); },
  };
}

// ---------- Bloqueo ----------

/** Bloqueo del script, reentrante (un bloqueo dentro de otro no se bloquea a sí mismo). */
export function crearBloqueo(esperaMs = 20_000) {
  let profundidad = 0;
  return function conBloqueo<T>(f: () => T): T {
    if (profundidad > 0) return f();
    const lock = LockService.getScriptLock();
    lock.waitLock(esperaMs);
    profundidad++;
    try {
      return f();
    } finally {
      profundidad--;
      lock.releaseLock();
    }
  };
}

// ---------- Hash y fechas ----------

export function sha256Hex(texto: string): string {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)
    .map((b) => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'))
    .join('');
}

/** HMAC-SHA256 en hexadecimal (firma de los tokens de sesión). */
export function hmacHex(mensaje: string, secreto: string): string {
  return Utilities.computeHmacSha256Signature(mensaje, secreto)
    .map((b) => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'))
    .join('');
}

export const hoyBogota = () => Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');

// ---------- Google Sheets ----------

/** Tablas que no se guardan en la caché de lecturas (solo se escriben, o cambian en cada llamada). */
const SIN_CACHE = new Set<Tabla>(['chat_logs', 'vigia_corridas', 'hallazgos_historial']);
const TTL_LECTURA_SEG = 300;

/** Sheets convierte por su cuenta fechas y fórmulas: una celda tipo fecha vuelve como Date. Se devuelve a texto AAAA-MM-DD. */
function normalizarCelda(c: unknown): unknown {
  if (Object.prototype.toString.call(c) !== '[object Date]') return c;
  const completa = Utilities.formatDate(c as Date, ZONA, "yyyy-MM-dd'T'HH:mm:ss");
  return completa.endsWith('T00:00:00') ? completa.slice(0, 10) : completa;
}

/**
 * Implementa AlmacenHojas sobre SpreadsheetApp. Reglas que evitan los problemas típicos de Sheets:
 *  - Las columnas de texto llevan formato «@» (texto plano): así «2026-11-30» no se vuelve fecha ni «=algo» se vuelve fórmula.
 *  - Toda escritura es por lotes (`setValues`), nunca `appendRow` en bucle, y dentro del bloqueo del script.
 *  - Antes de escribir se amplía la hoja si no alcanzan las filas o columnas (por defecto tiene 1.000 × 26).
 *  - Lecturas: memoria de la ejecución + CacheService (5 min), que se invalida al escribir.
 */
export function crearAlmacenSpreadsheet(idHoja: string, conBloqueo: <T>(f: () => T) => T): AlmacenHojas {
  const ss = SpreadsheetApp.openById(idHoja);
  const cache = crearCacheTroceado();
  const memo = new Map<Tabla, Fila[]>();
  const ahoraISO = () => new Date().toISOString();

  const invalidar = (t: Tabla) => { memo.delete(t); cache.borrar(`t:${t}`); };

  function ampliar(sh: GasSheet, filas: number, columnas: number) {
    if (sh.getMaxColumns() < columnas) sh.insertColumnsAfter(sh.getMaxColumns(), columnas - sh.getMaxColumns());
    if (sh.getMaxRows() < filas) sh.insertRowsAfter(sh.getMaxRows(), filas - sh.getMaxRows());
  }

  function formatoTexto(sh: GasSheet, t: Tabla, desde: number, hasta: number) {
    ESQUEMAS[t].columnas.forEach(([, tipo], i) => {
      const col = i + 1;
      if (col < desde || col > hasta || tipo === 'numero' || tipo === 'bool' || tipo === 'boolNulo') return;
      sh.getRange(2, col, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat('@');
    });
  }

  /** Crea la hoja con sus encabezados si no existe, y agrega al final las columnas del esquema que le falten. */
  function asegurarHoja(t: Tabla): { sh: GasSheet; enc: string[] } {
    const esperados = encabezadosDe(t);
    let sh = ss.getSheetByName(t);
    if (!sh) {
      sh = ss.insertSheet(t);
      ampliar(sh, 2, esperados.length);
      sh.getRange(1, 1, 1, esperados.length).setValues([esperados]).setFontWeight('bold');
      sh.setFrozenRows(1);
      formatoTexto(sh, t, 1, esperados.length);
      return { sh, enc: esperados };
    }
    const n = sh.getLastColumn();
    const actuales = n ? sh.getRange(1, 1, 1, n).getValues()[0].map(String) : [];
    const faltan = esperados.filter((c) => !actuales.includes(c));
    if (faltan.length) {
      ampliar(sh, 2, actuales.length + faltan.length);
      sh.getRange(1, actuales.length + 1, 1, faltan.length).setValues([faltan]).setFontWeight('bold');
      formatoTexto(sh, t, actuales.length + 1, actuales.length + faltan.length);
    }
    return { sh, enc: [...actuales, ...faltan] };
  }

  function leerHoja(t: Tabla): Fila[] {
    const sh = ss.getSheetByName(t);
    if (!sh) return [];
    const nFilas = sh.getLastRow();
    const nCols = sh.getLastColumn();
    if (nFilas < 2 || nCols < 1) return [];
    const enc = sh.getRange(1, 1, 1, nCols).getValues()[0].map(String);
    return sh.getRange(2, 1, nFilas - 1, nCols).getValues().map((c) => filaDeCeldas(t, enc, c.map(normalizarCelda)));
  }

  const idsDe = (sh: GasSheet, enc: string[]) => {
    const n = sh.getLastRow();
    return n > 1 ? sh.getRange(2, enc.indexOf('id') + 1, n - 1, 1).getValues().map((r) => String(r[0])) : [];
  };

  function escribir(t: Tabla, filas: Fila[], modo: 'upsert' | 'insertar') {
    if (!filas.length) return;
    conBloqueo(() => {
      const { sh, enc } = asegurarHoja(t);
      const nCols = enc.length;
      const sello = enc.includes('actualizado_en') ? { actualizado_en: ahoraISO() } : {};
      const creado = enc.includes('creado_en') ? { creado_en: ahoraISO() } : {};
      const autoId = (ESQUEMAS[t] as Esquema).autoId;
      const ultima = sh.getLastRow();
      let existentes: string[] = [];
      let siguiente = 1;
      if (modo === 'upsert') existentes = idsDe(sh, enc);
      else if (autoId) siguiente = (ultima > 1 ? Number(sh.getRange(ultima, enc.indexOf('id') + 1).getValues()[0][0]) || 0 : 0) + 1;

      // Última fila por id dentro del lote
      const porId = new Map<string, Fila>();
      const sinId: Fila[] = [];
      for (const f of filas) { if (modo === 'upsert' && f.id != null) porId.set(String(f.id), { ...f }); else sinId.push(f); }

      const indice = new Map(existentes.map((id, i) => [id, i] as const));
      const aActualizar = [...porId].filter(([id]) => indice.has(id));
      const aAgregar: Fila[] = [...porId].filter(([id]) => !indice.has(id)).map(([, f]) => f).concat(sinId);

      if (aActualizar.length) {
        // Hay que fusionar con lo que ya está: se lee el rango completo, se cambian las filas y se reescribe de una vez.
        const valores = sh.getRange(2, 1, existentes.length, nCols).getValues();
        for (const [id, f] of aActualizar) {
          const i = indice.get(id)!;
          valores[i] = celdasDeFila(t, enc, { ...f, ...sello }, valores[i]);
        }
        sh.getRange(2, 1, existentes.length, nCols).setValues(valores);
      }
      if (aAgregar.length) {
        const bloque = aAgregar.map((f) => {
          const base: Fila = { ...creado, ...sello, ...f };
          if (autoId && base.id == null) base.id = siguiente++;
          return celdasDeFila(t, enc, base);
        });
        const desde = Math.max(ultima, 1) + 1;
        ampliar(sh, desde + bloque.length - 1, nCols);
        sh.getRange(desde, 1, bloque.length, nCols).setValues(bloque);
      }
      invalidar(t);
    });
  }

  return {
    leer(t) {
      const m = memo.get(t);
      if (m) return [...m];
      let filas: Fila[] | null = null;
      if (!SIN_CACHE.has(t)) {
        const c = cache.leer(`t:${t}`);
        if (c) { try { filas = JSON.parse(c) as Fila[]; } catch { filas = null; } }
      }
      if (!filas) {
        filas = leerHoja(t);
        if (!SIN_CACHE.has(t) && filas.length) cache.escribir(`t:${t}`, JSON.stringify(filas), TTL_LECTURA_SEG);
      }
      memo.set(t, filas);
      return [...filas];
    },
    insertar: (t, filas) => escribir(t, filas, 'insertar'),
    upsert: (t, filas) => escribir(t, filas, 'upsert'),
    actualizar(t, id, cambios) {
      return conBloqueo(() => {
        const { sh, enc } = asegurarHoja(t);
        const i = idsDe(sh, enc).indexOf(String(id));
        if (i < 0) return false;
        const rango = sh.getRange(i + 2, 1, 1, enc.length);
        const sello = enc.includes('actualizado_en') ? { actualizado_en: ahoraISO() } : {};
        rango.setValues([celdasDeFila(t, enc, { ...cambios, ...sello }, rango.getValues()[0])]);
        invalidar(t);
        return true;
      });
    },
  };
}
