/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL de la aplicación web de Google Apps Script (termina en /exec). Sin ella, la página usa el asistente por reglas y los datos del prototipo. */
  readonly VITE_API_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
