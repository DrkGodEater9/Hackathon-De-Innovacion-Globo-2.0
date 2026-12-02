// Tipos compartidos entre la interfaz del asistente (src/components/Asistente.tsx) y el backend de agentes (agente/).
// Este archivo no importa nada para que lo puedan usar el navegador, Node y Google Apps Script.

export interface FuenteNoticia {
  nombre: string;
  url: string;
  /** 'nota' = enlace a la nota original; 'referencia' = sitio oficial relacionado (noticias simuladas). */
  tipo: 'nota' | 'referencia';
}

export type Tarjeta =
  | {
      tipo: 'oportunidad';
      id: string;
      titulo: string;
      oferente?: string;
      tipoOferta: string;
      nivel: string[];
      cierre: string;
      dias: number;
      estado: string;
      financiacion: string;
      modalidad: string;
      url: string;
      /** Clave del filtro ciudadano «Me interesa para Bogotá». */
      interes?: { clave: string; esAliado?: boolean };
    }
  | {
      tipo: 'noticia';
      id: string;
      titular: string;
      resumen: string;
      fecha: string;
      ambito: string;
      senal: string;
      imagen?: string;
      imagenAlt?: string;
      fuente: FuenteNoticia;
      simulada: boolean;
      interes?: { clave: string; esAliado?: boolean };
    }
  | {
      /** Hallazgo del Vigía internacional clasificado contra el Plan de Desarrollo. */
      tipo: 'hallazgo';
      id: string;
      titulo: string;
      organizacion: string;
      esAliado: boolean;
      tipoHallazgo: string;
      programas: string[];
      metas: number[];
      cierre: string | null;
      dias: number | null;
      relevancia: number;
      intereses: number;
      url: string;
      fuente: string;
      /** Clave del filtro ciudadano. */
      clave: string;
      /** true si la persona pidió registrar su interés: la tarjeta muestra el botón para que ELLA confirme. */
      confirmarInteres?: boolean;
    }
  | {
      tipo: 'interaccion';
      id: string;
      nombre: string;
      flujo: string;
      estado: string;
      entidad: string;
      aliados: string[];
      enlace: string;
    }
  | {
      tipo: 'indice';
      id: string;
      nombre: string;
      organizacion: string;
      puesto: number;
      de: number;
      tendencia: 'mejora' | 'empeora' | 'sin cambio';
      url: string;
      enlace: string;
    }
  | {
      tipo: 'aliado';
      id: string;
      nombre: string;
      nivel: string;
      razones: string[];
      interacciones: number;
      vigentes: number;
      esAliado: boolean;
    };

export interface EnlaceChat {
  label: string;
  to: string;
}

export interface MensajeHistorial {
  rol: 'usuario' | 'asistente';
  texto: string;
}

export interface ContextoPagina {
  /** Ruta de la aplicación (la parte después de #), p. ej. "/app/interacciones/2026-0142". */
  ruta: string;
  entidad?: { tipo: 'interaccion' | 'pais' | 'noticia' | 'oportunidad' | 'indice'; id: string };
  filtros?: Record<string, string[]>;
  /** Copia de la interacción abierta (por si se creó en este navegador y el servidor no la tiene). */
  interaccion?: unknown;
}

export interface PeticionChat {
  pregunta: string;
  historial: MensajeHistorial[];
  contexto: ContextoPagina;
  /** Demo: la sesión del prototipo viene de dos cuentas de demostración que se validan en el navegador. En producción el backend verifica el token. */
  sesion: boolean;
}

export interface OrigenRespuesta {
  tipo: 'ia' | 'reglas' | 'guardian';
  proveedor?: string;
  modelo?: string;
}

export interface RespuestaChat {
  texto: string[];
  tarjetas?: Tarjeta[];
  enlaces?: EnlaceChat[];
  sugerencias?: string[];
  fuente?: string;
  agentes?: string[];
  origen: OrigenRespuesta;
  aviso?: string;
}
