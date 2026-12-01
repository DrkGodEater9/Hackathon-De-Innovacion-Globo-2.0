// Límite de uso por ventana fija, sobre un almacén de contadores inyectable.
// En Apps Script no hay IP ni encabezados: el límite es por «huella anónima» (un identificador que genera el navegador) y
// global, guardados en CacheService. Es un límite BLANDO: el identificador lo envía el cliente y lo puede cambiar, y el
// contador no es atómico. Sirve para frenar abusos accidentales y proteger la cuota gratuita, no para seguridad.

export interface AlmacenContadores {
  leer(clave: string): number;
  /** Guarda el contador con una vida de `ttlSeg` segundos (CacheService admite hasta 21.600). */
  escribir(clave: string, valor: number, ttlSeg: number): void;
}

export function contadoresEnMemoria(): AlmacenContadores {
  const m = new Map<string, { n: number; hasta: number }>();
  return {
    leer: (k) => { const c = m.get(k); return c && c.hasta > Date.now() ? c.n : 0; },
    escribir: (k, n, ttl) => void m.set(k, { n, hasta: Date.now() + ttl * 1000 }),
  };
}

/** Devuelve `permitir(clave, max, ventanaSeg)`: true si todavía hay cupo en la ventana (y lo consume). */
export function crearLimitadorVentana(almacen: AlmacenContadores, ahora: () => number = Date.now) {
  return (clave: string, max: number, ventanaSeg: number): boolean => {
    const ventana = Math.floor(ahora() / (ventanaSeg * 1000));
    const k = `lim:${clave}:${ventanaSeg}:${ventana}`;
    const usados = almacen.leer(k);
    if (usados >= max) return false;
    almacen.escribir(k, usados + 1, Math.min(ventanaSeg + 60, 21_600));
    return true;
  };
}
