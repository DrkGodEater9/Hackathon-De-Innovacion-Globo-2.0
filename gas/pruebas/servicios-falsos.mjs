// Simulación de los servicios de Google Apps Script para la prueba de humo (`npm run gas:probar`).
// No es Google: reproduce a propósito los comportamientos que más rompen un backend sobre Sheets.
//   · Sheets convierte «2026-11-30» en fecha y «=algo» en fórmula si la columna no tiene formato texto «@».
//   · Las hojas nuevas traen 1.000 filas × 26 columnas: escribir fuera de ese rango falla.
//   · CacheService rechaza valores de más de 100 KB.
//   · El bloqueo del script no es reentrante: pedirlo dos veces seguidas sin soltarlo falla.
//   · UrlFetchApp es síncrono. No hay fetch, URL, setTimeout ni Intl (el paquete se carga sin ellos).

import { createHash, createHmac, randomUUID } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

const firmados = (buf) => [...buf].map((b) => (b > 127 ? b - 256 : b));
const bogota = (d) => new Date(d.getTime() - 5 * 3600e3).toISOString();

class Hoja {
  constructor(nombre) {
    this.nombre = nombre;
    this.filas = 1000;
    this.cols = 26;
    this.celdas = new Map(); // "f,c" → valor ya interpretado por «Sheets»
    this.textoCols = new Set(); // columnas con formato «@»
    this.congeladas = 0;
  }
  getLastRow() { let m = 0; for (const k of this.celdas.keys()) { const [f] = k.split(',').map(Number); if (this.celdas.get(k) !== '') m = Math.max(m, f); } return m; }
  getLastColumn() { let m = 0; for (const k of this.celdas.keys()) { const [, c] = k.split(',').map(Number); if (this.celdas.get(k) !== '') m = Math.max(m, c); } return m; }
  getMaxRows() { return this.filas; }
  getMaxColumns() { return this.cols; }
  insertRowsAfter(_, k) { this.filas += k; }
  insertColumnsAfter(_, k) { this.cols += k; }
  setFrozenRows(n) { this.congeladas = n; }
  getRange(f, c, nf = 1, nc = 1) {
    if (f < 1 || c < 1 || nf < 1 || nc < 1 || f + nf - 1 > this.filas || c + nc - 1 > this.cols) {
      throw new Error(`The coordinates or dimensions of the range are invalid. (${f},${c},${nf},${nc}) en una hoja de ${this.filas}×${this.cols}`);
    }
    const hoja = this;
    const r = {
      getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => hoja.celdas.get(`${f + i},${c + j}`) ?? '')),
      setValues(v) {
        if (v.length !== nf || v.some((fila) => fila.length !== nc)) throw new Error(`Los datos (${v.length}×${v[0]?.length}) no coinciden con el rango (${nf}×${nc}).`);
        v.forEach((fila, i) => fila.forEach((x, j) => hoja.celdas.set(`${f + i},${c + j}`, hoja.interpretar(x, c + j, f + i))));
        return r;
      },
      setNumberFormat(fmt) { if (fmt === '@') for (let j = 0; j < nc; j++) hoja.textoCols.add(c + j); return r; },
      setFontWeight() { return r; },
    };
    return r;
  }
  /** Lo que haría Sheets al recibir un valor. */
  interpretar(x, col, fila) {
    if (typeof x !== 'string' || fila === 1) return x;
    if (this.textoCols.has(col)) return x;
    if (x.startsWith('=')) return { __formula: x }; // fórmula evaluada: ya no es el texto original
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 5)); // medianoche de Bogotá
    return x;
  }
}

export function crearServicios() {
  const e = {
    props: new Map(),
    cache: new Map(),
    hojas: new Map(),
    triggers: [],
    http: [], // { url, metodo, cabeceras, cuerpo }
    rutas: [], // { coincide(url, op), responde(url, op) → { codigo, texto, cabeceras } }
    bloqueos: 0,
    consola: [],
  };
  let bloqueoTomado = false;

  const respuesta = (r) => ({ getResponseCode: () => r.codigo, getContentText: () => r.texto, getHeaders: () => r.cabeceras ?? {} });
  const llamar = (url, op = {}) => {
    const ruta = e.rutas.find((x) => x.coincide(url, op));
    e.http.push({ url, metodo: (op.method ?? 'get').toLowerCase(), cabeceras: op.headers ?? {}, cuerpo: op.payload, contentType: op.contentType });
    if (!ruta) throw new Error(`Sin ruta simulada para ${url}`);
    return respuesta(ruta.responde(url, op));
  };

  const blob = (bytes, tipo) => ({ bytes: Buffer.from(bytes), tipo, getBytes: () => firmados(Buffer.from(bytes)), getDataAsString: () => Buffer.from(bytes).toString('utf8') });

  const servicios = {
    SpreadsheetApp: {
      openById(id) {
        if (id !== 'SHEET_FALSA') throw new Error(`No hay una hoja con el id ${id}`);
        return { getSheetByName: (n) => e.hojas.get(n) ?? null, insertSheet: (n) => { const h = new Hoja(n); e.hojas.set(n, h); return h; } };
      },
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => { const v = e.cache.get(k); return v && v.hasta > Date.now() ? v.v : null; },
        getAll: (ks) => Object.fromEntries(ks.map((k) => [k, (() => { const v = e.cache.get(k); return v && v.hasta > Date.now() ? v.v : undefined; })()]).filter(([, v]) => v !== undefined)),
        put(k, v, ttl = 600) { if (Buffer.byteLength(v) > 100 * 1024) throw new Error(`Argument too large: value (${Buffer.byteLength(v)} bytes)`); e.cache.set(k, { v, hasta: Date.now() + ttl * 1000 }); },
        putAll(o, ttl = 600) { for (const [k, v] of Object.entries(o)) servicios.CacheService.getScriptCache().put(k, v, ttl); },
        remove: (k) => void e.cache.delete(k),
        removeAll: (ks) => ks.forEach((k) => e.cache.delete(k)),
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (e.props.has(k) ? e.props.get(k) : null),
        setProperty: (k, v) => void e.props.set(k, String(v)),
        getKeys: () => [...e.props.keys()],
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() { if (bloqueoTomado) throw new Error('Could not obtain lock (ya estaba tomado: el bloqueo no es reentrante)'); bloqueoTomado = true; e.bloqueos++; },
        releaseLock() { bloqueoTomado = false; },
      }),
    },
    UrlFetchApp: { fetch: llamar, fetchAll: (reqs) => reqs.map((r) => llamar(r.url, r)) },
    ContentService: { MimeType: { JSON: 'JSON' }, createTextOutput: (t) => ({ texto: t, mime: null, setMimeType(m) { this.mime = m; return this; } }) },
    Utilities: {
      sleep() {},
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest: (_, v) => firmados(createHash('sha256').update(v, 'utf8').digest()),
      computeHmacSha256Signature: (v, k) => firmados(createHmac('sha256', k).update(v, 'utf8').digest()),
      getUuid: () => randomUUID(),
      formatDate(d, tz, f) {
        if (tz !== 'America/Bogota') throw new Error(`Zona no simulada: ${tz}`);
        const iso = bogota(d);
        return f === 'yyyy-MM-dd' ? iso.slice(0, 10) : f === "yyyy-MM-dd'T'HH:mm:ss" ? iso.slice(0, 19) : (() => { throw new Error(`Formato no simulado: ${f}`); })();
      },
      newBlob: (d, tipo) => blob(typeof d === 'string' ? Buffer.from(d, 'utf8') : d, tipo),
      gzip: (b) => blob(gzipSync(b.bytes), 'application/x-gzip'),
      ungzip: (b) => blob(gunzipSync(b.bytes), 'text/plain'),
      base64Encode: (bytes) => Buffer.from(bytes).toString('base64'),
      base64Decode: (s) => firmados(Buffer.from(s, 'base64')),
    },
    ScriptApp: {
      newTrigger(handler) {
        const t = { handler, getHandlerFunction: () => handler };
        const paso = { timeBased: () => paso, atHour: (h) => ((t.hora = h), paso), nearMinute: (m) => ((t.minuto = m), paso), inTimezone: (z) => ((t.zona = z), paso), everyDays: (n) => ((t.dias = n), paso), create: () => (e.triggers.push(t), t) };
        return paso;
      },
      getProjectTriggers: () => [...e.triggers],
      deleteTrigger: (t) => void e.triggers.splice(e.triggers.indexOf(t), 1),
    },
  };

  const consola = Object.fromEntries(['log', 'info', 'warn', 'error'].map((n) => [n, (...a) => e.consola.push(a.map(String).join(' '))]));
  return { estado: e, servicios, consola };
}
