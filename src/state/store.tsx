import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { generarInteracciones, USUARIOS_DEMO } from '../data/seed';
import type { EventoHistorial, Interaccion, Usuario } from '../data/types';
import { alExpirarSesion, apiRemota, fijarTokenSesion, llamarApi } from '../lib/apiCliente';
import { accion as medirAccion, inicioSesion } from '../lib/analitica/rastreador';
import { usuarioPorId } from '../lib/autenticacion';
import { accionesDisponibles, TRANSICION, type Accion } from '../lib/permisos';

// Persistencia local SOLO para el prototipo: los cambios del usuario se guardan en el navegador.
// En producción esto se reemplaza por la API REST de GLOBO (Spring Boot + Oracle).
const LS_CAMBIOS = 'globo2.cambios.v1';
const LS_SESION = 'globo2.sesion.v4'; // { usuario, token, exp }; con el backend real, token y exp vienen del servidor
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

/** Con backend, `token` y `exp` los emite el servidor; en modo demostración (sin backend) son null. */
interface Sesion {
  usuario: Usuario;
  token: string | null;
  exp: number | null;
}

export interface Prefs {
  escala: number; // 1 = 100 %
  contraste: boolean;
}

/** Resultado de escribir una interacción: con backend lo decide el servidor (puede rechazar por permisos). */
export type ResultadoEscritura = { ok: true; interaccion: Interaccion } | { ok: false; mensaje: string };

interface Store {
  interacciones: Interaccion[];
  usuario: Usuario | null;
  usuarios: Usuario[];
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  ingresar: (u: Usuario, token?: string, exp?: number) => void;
  salir: () => void;
  /** Con backend, `nueva` y `enviar` le dicen al servidor qué hacer; él decide el id, el estado y el historial. */
  guardarInteraccion: (i: Interaccion, acciones?: string | string[], op?: { nueva: boolean; enviar: boolean }) => Promise<ResultadoEscritura>;
  transicion: (id: string, a: Accion, comentario?: string) => Promise<ResultadoEscritura>;
  nuevoId: (anio: string) => string;
  restablecer: () => void;
  setUsuarios: (u: Usuario[]) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  // Con backend, la fuente de verdad es el servidor: lo que haya en el navegador no se usa ni se guarda.
  const [cambios, setCambios] = useState<Record<string, Interaccion>>(() => (apiRemota ? {} : leer(LS_CAMBIOS, {})));
  const [sesion, setSesion] = useState<Sesion | null>(() => leer<Sesion | null>(LS_SESION, null));
  const [usuarios, setUsuarios] = useState<Usuario[]>(USUARIOS_DEMO);
  const [prefs, setPrefsState] = useState<Prefs>(() => leer(LS_PREFS, { escala: 1, contraste: false }));

  useEffect(() => { if (!apiRemota) guardar(LS_CAMBIOS, cambios); }, [cambios]);
  useEffect(() => guardar(LS_SESION, sesion), [sesion]);
  useEffect(() => {
    fijarTokenSesion(sesion?.token ?? null);
    alExpirarSesion(() => setSesion(null));
    return () => alExpirarSesion(null);
  }, [sesion]);
  /** Trae del servidor lo que las personas crearon o modificaron (sin nombres si no hay sesión). */
  const sincronizar = useCallback(async () => {
    if (!apiRemota) return;
    try {
      const { estado, datos } = await llamarApi({ accion: 'interacciones_cambios' }, 30_000);
      if (estado === 200 && Array.isArray(datos.interacciones)) setCambios(Object.fromEntries((datos.interacciones as Interaccion[]).map((i) => [i.id, i])));
    } catch {
      /* sin conexión: se conserva lo que ya se mostraba */
    }
  }, []);
  useEffect(() => {
    void sincronizar();
    const alVolver = () => { if (document.visibilityState === 'visible') void sincronizar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [sincronizar, sesion?.token]);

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

  const usuario = useMemo<Usuario | null>(() => {
    if (!sesion) return null;
    // Sesión del backend: vale mientras el token no haya vencido (el servidor lo vuelve a comprobar en cada petición).
    if (sesion.token) return sesion.exp && sesion.exp > Date.now() ? sesion.usuario : null;
    // Modo demostración (sin backend): solo las dos cuentas locales. Con backend, una sesión sin token no vale.
    if (apiRemota || !usuarioPorId(sesion.usuario.id)) return null;
    return usuarios.find((u) => u.id === sesion.usuario.id && u.activo) ?? null;
  }, [sesion, usuarios]);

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

  /** Escritura con backend: el servidor aplica los permisos del token y devuelve la interacción tal como quedó. */
  const escribirRemoto = useCallback(async (cuerpo: Record<string, unknown>): Promise<ResultadoEscritura> => {
    try {
      const { estado, datos } = await llamarApi(cuerpo);
      if (estado === 200 && datos.interaccion) {
        const guardada = datos.interaccion as Interaccion;
        setCambios((c) => ({ ...c, [guardada.id]: guardada }));
        return { ok: true, interaccion: guardada };
      }
      return { ok: false, mensaje: typeof datos.mensaje === 'string' ? datos.mensaje : 'No se pudo guardar. Inténtalo de nuevo.' };
    } catch {
      return { ok: false, mensaje: 'No pude conectarme con el servidor: tus cambios no se guardaron. Inténtalo de nuevo.' };
    }
  }, []);

  const guardarInteraccion = useCallback(
    async (i: Interaccion, acciones: string | string[] = 'Actualizó la información', op?: { nueva: boolean; enviar: boolean }): Promise<ResultadoEscritura> => {
      const medir = (r: ResultadoEscritura) => { if (r.ok) { medirAccion(op?.nueva ? 'crear_interaccion' : 'editar_interaccion'); if (op?.enviar) medirAccion('enviar_a_revision'); } return r; };
      if (apiRemota) return medir(await escribirRemoto({ accion: 'interaccion_guardar', interaccion: i, nueva: op?.nueva ?? false, enviar: op?.enviar ?? false }));
      const evs = (Array.isArray(acciones) ? acciones : [acciones]).map((a) => evento(a));
      const guardada = { ...i, historial: [...i.historial, ...evs] };
      setCambios((c) => ({ ...c, [i.id]: guardada }));
      return medir({ ok: true, interaccion: guardada });
    },
    [evento, escribirRemoto],
  );

  const transicion = useCallback(
    async (id: string, a: Accion, comentario?: string): Promise<ResultadoEscritura> => {
      const medir = (r: ResultadoEscritura) => { if (r.ok) medirAccion({ ENVIAR: 'enviar_a_revision', DEVOLVER: 'devolver', VALIDAR: 'validar', APROBAR: 'aprobar' }[a]); return r; };
      if (apiRemota) return medir(await escribirRemoto({ accion: 'interaccion_transicion', id, paso: a, comentario }));
      const actual = interacciones.find((x) => x.id === id);
      // Defensa en profundidad: aunque la interfaz oculte el botón, el almacén no deja dar un paso que el perfil no puede dar.
      if (!actual || !accionesDisponibles(actual, usuario).includes(a)) return { ok: false, mensaje: 'Tu perfil no puede dar este paso.' };
      const t = TRANSICION[a];
      const nueva = { ...actual, flujo: t.destino, historial: [...actual.historial, evento(t.texto, comentario)] };
      setCambios((c) => ({ ...c, [id]: nueva }));
      return medir({ ok: true, interaccion: nueva });
    },
    [interacciones, evento, usuario, escribirRemoto],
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
    ingresar: (u, token, exp) => { inicioSesion(u.rol); setSesion({ usuario: u, token: token ?? null, exp: exp ?? null }); },
    salir: () => setSesion(null),
    guardarInteraccion,
    transicion,
    nuevoId,
    restablecer: () => { if (apiRemota) void sincronizar(); else setCambios({}); },
    setUsuarios,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
}
