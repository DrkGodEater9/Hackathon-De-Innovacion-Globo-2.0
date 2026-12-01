import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { generarInteracciones, USUARIOS_DEMO } from '../data/seed';
import type { EventoHistorial, Interaccion, Usuario } from '../data/types';
import type { EstadoFlujo } from '../data/catalogos';

// Persistencia local SOLO para el prototipo: los cambios del usuario se guardan en el navegador.
// En producción esto se reemplaza por la API REST de GLOBO (Spring Boot + Oracle).
const LS_CAMBIOS = 'globo2.cambios.v1';
const LS_SESION = 'globo2.sesion.v2';
const LS_PREFS = 'globo2.prefs.v1';

function leer<T>(k: string, def: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : def;
  } catch {
    return def;
  }
}
function guardar(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* almacenamiento no disponible: se continúa en memoria */
  }
}

const SEMILLA = generarInteracciones();

/** GLOBO tiene un solo tipo de sesión: quien ingresa puede usar todas las funciones. */
const SESION: Usuario = { id: 'U-SESION', nombre: 'Usuario GLOBO (demo)', correo: 'usuario@demo.globo', rol: 'ADMIN', entidadId: 'EN-01', activo: true };

export interface Prefs {
  escala: number; // 1 = 100 %
  contraste: boolean;
}

export type Accion = 'ENVIAR' | 'DEVOLVER' | 'VALIDAR' | 'APROBAR';

/** Pasos del flujo de aprobación de GLOBO según el estado de la interacción. */
export function accionesDisponibles(i: Interaccion, u: Usuario | null): Accion[] {
  if (!u) return [];
  switch (i.flujo) {
    case 'BORRADOR':
    case 'DEVUELTA':
      return ['ENVIAR'];
    case 'REVISION_CDRI':
      return ['DEVOLVER', 'VALIDAR'];
    case 'REVISION_ADMIN':
      return ['DEVOLVER', 'APROBAR'];
    default:
      return [];
  }
}

export const puedeEditar = (_i: Interaccion, u: Usuario | null) => !!u;

const TRANSICION: Record<Accion, { destino: EstadoFlujo; texto: string }> = {
  ENVIAR: { destino: 'REVISION_CDRI', texto: 'Envió a revisión de la Consejería' },
  DEVOLVER: { destino: 'DEVUELTA', texto: 'Devolvió con observaciones' },
  VALIDAR: { destino: 'REVISION_ADMIN', texto: 'Validó y envió al administrador' },
  APROBAR: { destino: 'APROBADA', texto: 'Aprobó la interacción' },
};

interface Store {
  interacciones: Interaccion[];
  usuario: Usuario | null;
  usuarios: Usuario[];
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  ingresar: () => void;
  salir: () => void;
  guardarInteraccion: (i: Interaccion, acciones?: string | string[]) => void;
  transicion: (id: string, a: Accion, comentario?: string) => void;
  nuevoId: (anio: string) => string;
  restablecer: () => void;
  setUsuarios: (u: Usuario[]) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cambios, setCambios] = useState<Record<string, Interaccion>>(() => leer(LS_CAMBIOS, {}));
  const [conSesion, setConSesion] = useState<boolean>(() => leer(LS_SESION, false));
  const [usuarios, setUsuarios] = useState<Usuario[]>(USUARIOS_DEMO);
  const [prefs, setPrefsState] = useState<Prefs>(() => leer(LS_PREFS, { escala: 1, contraste: false }));

  useEffect(() => guardar(LS_CAMBIOS, cambios), [cambios]);
  useEffect(() => guardar(LS_SESION, conSesion), [conSesion]);
  useEffect(() => {
    guardar(LS_PREFS, prefs);
    document.documentElement.style.fontSize = `${prefs.escala * 100}%`;
    document.documentElement.dataset.contrast = prefs.contraste ? 'high' : '';
  }, [prefs]);

  const interacciones = useMemo(() => {
    const ids = new Set(SEMILLA.map((s) => s.id));
    const nuevas = Object.values(cambios).filter((c) => !ids.has(c.id));
    const base = SEMILLA.map((s) => cambios[s.id] ?? s);
    return [...nuevas, ...base].sort((a, b) => (a.fechaRegistro < b.fechaRegistro ? 1 : a.fechaRegistro > b.fechaRegistro ? -1 : b.id.localeCompare(a.id)));
  }, [cambios]);

  const usuario = conSesion ? SESION : null;

  const evento = useCallback(
    (accion: string, comentario?: string): EventoHistorial => ({
      fecha: new Date().toISOString().slice(0, 19),
      usuario: usuario?.nombre ?? 'Sistema',
      entidadId: usuario?.entidadId,
      accion,
      comentario: comentario || undefined,
    }),
    [usuario],
  );

  const guardarInteraccion = useCallback(
    (i: Interaccion, acciones: string | string[] = 'Actualizó la información') => {
      const evs = (Array.isArray(acciones) ? acciones : [acciones]).map((a) => evento(a));
      setCambios((c) => ({ ...c, [i.id]: { ...i, historial: [...i.historial, ...evs] } }));
    },
    [evento],
  );

  const transicion = useCallback(
    (id: string, a: Accion, comentario?: string) => {
      const actual = interacciones.find((x) => x.id === id);
      if (!actual) return;
      const t = TRANSICION[a];
      setCambios((c) => ({ ...c, [id]: { ...actual, flujo: t.destino, historial: [...actual.historial, evento(t.texto, comentario)] } }));
    },
    [interacciones, evento],
  );

  const nuevoId = useCallback(
    (anio: string) => {
      const max = interacciones.filter((i) => i.id.startsWith(anio + '-')).reduce((m, i) => Math.max(m, Number(i.id.slice(5))), 0);
      return `${anio}-${String(max + 1).padStart(4, '0')}`;
    },
    [interacciones],
  );

  const value: Store = {
    interacciones,
    usuario,
    usuarios,
    prefs,
    setPrefs: (p) => setPrefsState((x) => ({ ...x, ...p })),
    ingresar: () => setConSesion(true),
    salir: () => setConSesion(false),
    guardarInteraccion,
    transicion,
    nuevoId,
    restablecer: () => setCambios({}),
    setUsuarios,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
}
