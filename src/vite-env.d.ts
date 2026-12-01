/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del backend del asistente (p. ej. la función de Supabase). */
  readonly VITE_CHAT_URL?: string;
  /** Llave PÚBLICA opcional para llamar al backend (nunca una llave secreta). */
  readonly VITE_CHAT_PUBLIC_KEY?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
