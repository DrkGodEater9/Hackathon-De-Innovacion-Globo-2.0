// Tipos mínimos de los servicios de Google Apps Script que usa el backend (solo lo necesario, sin @types/google-apps-script
// para no mezclar tipos globales con los de Node). Se verifica con la prueba de humo `npm run gas:probar`, que simula estos servicios.

interface GasRange {
  getValues(): unknown[][];
  setValues(valores: unknown[][]): GasRange;
  setNumberFormat(formato: string): GasRange;
  setFontWeight(peso: string): GasRange;
}
interface GasSheet {
  getLastRow(): number;
  getLastColumn(): number;
  getMaxRows(): number;
  getMaxColumns(): number;
  getRange(fila: number, columna: number, filas?: number, columnas?: number): GasRange;
  setFrozenRows(n: number): void;
  insertRowsAfter(despuesDe: number, cantidad: number): void;
  insertColumnsAfter(despuesDe: number, cantidad: number): void;
}
interface GasSpreadsheet {
  getSheetByName(nombre: string): GasSheet | null;
  insertSheet(nombre: string): GasSheet;
}
interface GasCache {
  get(clave: string): string | null;
  getAll(claves: string[]): Record<string, string>;
  put(clave: string, valor: string, ttlSeg?: number): void;
  putAll(valores: Record<string, string>, ttlSeg?: number): void;
  remove(clave: string): void;
  removeAll(claves: string[]): void;
}
interface GasBlob {
  getBytes(): number[];
  getDataAsString(): string;
}
interface GasHttpResponse {
  getResponseCode(): number;
  getContentText(): string;
  getHeaders(): Record<string, string>;
}
interface GasHttpOpciones {
  method?: string;
  contentType?: string;
  headers?: Record<string, string>;
  payload?: string;
  muteHttpExceptions?: boolean;
  followRedirects?: boolean;
}
interface GasTextOutput {
  setMimeType(m: unknown): GasTextOutput;
}
interface GasTrigger {
  getHandlerFunction(): string;
}
interface GasTriggerBuilder {
  timeBased(): { atHour(h: number): { nearMinute(m: number): { inTimezone(tz: string): { everyDays(n: number): { create(): GasTrigger } } } } };
}

declare const SpreadsheetApp: { openById(id: string): GasSpreadsheet };
declare const CacheService: { getScriptCache(): GasCache };
declare const PropertiesService: {
  getScriptProperties(): { getProperty(clave: string): string | null; setProperty(clave: string, valor: string): void; getKeys(): string[] };
};
declare const LockService: { getScriptLock(): { waitLock(ms: number): void; releaseLock(): void } };
declare const UrlFetchApp: {
  fetch(url: string, opciones?: GasHttpOpciones): GasHttpResponse;
  fetchAll(peticiones: (GasHttpOpciones & { url: string })[]): GasHttpResponse[];
};
declare const ContentService: { createTextOutput(texto: string): GasTextOutput; MimeType: { JSON: unknown } };
declare const Utilities: {
  sleep(ms: number): void;
  computeDigest(algoritmo: unknown, valor: string, charset?: unknown): number[];
  computeHmacSha256Signature(valor: string, llave: string): number[];
  DigestAlgorithm: { SHA_256: unknown };
  Charset: { UTF_8: unknown };
  formatDate(fecha: Date, zona: string, formato: string): string;
  getUuid(): string;
  newBlob(datos: string | number[], tipo?: string, nombre?: string): GasBlob;
  gzip(blob: GasBlob): GasBlob;
  ungzip(blob: GasBlob): GasBlob;
  base64Encode(bytes: number[]): string;
  base64Decode(texto: string): number[];
};
declare const ScriptApp: {
  newTrigger(funcion: string): GasTriggerBuilder;
  getProjectTriggers(): GasTrigger[];
  deleteTrigger(t: GasTrigger): void;
};
