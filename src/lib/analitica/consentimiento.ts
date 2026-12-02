// Consentimiento de medición. Sin «medicion» no se guarda nada que identifique a la persona: ni id de sesión, ni id de visitante, ni eventos.
// La decisión misma («medicion» o «rechazo») sí se guarda, porque no identifica a nadie y evita volver a preguntar.

export type Consentimiento = 'medicion' | 'rechazo' | null;

export const CLAVE_CONSENTIMIENTO = 'globo2.consentimiento';
export const CLAVE_SESION = 'globo2.uso.sid';
export const CLAVE_VISITANTE = 'globo2.uso.vid';
export const CLAVE_ORIGEN = 'globo2.uso.origen';
export const CLAVE_EVENTOS = 'globo2.uso.v1';
/** Evento que se emite al cambiar la decisión (el banner y el pie de página lo escuchan). */
export const EVENTO_CONSENTIMIENTO = 'globo:consentimiento';

const lectura = (almacen: Storage | undefined, clave: string) => { try { return almacen?.getItem(clave) ?? null; } catch { return null; } };

export function leerConsentimiento(): Consentimiento {
  const v = lectura(typeof localStorage === 'undefined' ? undefined : localStorage, CLAVE_CONSENTIMIENTO);
  return v === 'medicion' || v === 'rechazo' ? v : null;
}

/** Borra todo lo que identifica a este navegador en la medición (ids y eventos guardados aquí). */
export function olvidarMedicion() {
  for (const [almacen, clave] of [[localStorage, CLAVE_VISITANTE], [localStorage, CLAVE_EVENTOS], [sessionStorage, CLAVE_SESION], [sessionStorage, CLAVE_ORIGEN]] as const) {
    try { almacen.removeItem(clave); } catch { /* almacenamiento no disponible */ }
  }
}

export function guardarConsentimiento(valor: 'medicion' | 'rechazo') {
  try { localStorage.setItem(CLAVE_CONSENTIMIENTO, valor); } catch { /* sin almacenamiento: la decisión vale solo en esta visita */ }
  // Rechazar (o cambiar a rechazar) borra lo que ya se hubiera guardado.
  if (valor === 'rechazo') olvidarMedicion();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_CONSENTIMIENTO));
}

/** Quita la decisión para volver a preguntar (desde «Preferencias de medición» del pie de página). */
export function reiniciarConsentimiento() {
  try { localStorage.removeItem(CLAVE_CONSENTIMIENTO); } catch { /* nada */ }
  olvidarMedicion();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_CONSENTIMIENTO));
}
