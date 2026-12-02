import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Campo } from '../../components/Campo';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/ui';
import {
  ALIADOS, aliadoPorId, ENTIDADES, entidadPorId, ESTADOS, FORMALIZACIONES, MONEDAS, NATURALEZAS, nombrePais, ODS, OBJETIVOS_PDD,
  POLITICAS_PUBLICAS, PROGRAMAS_PDD, TIPOLOGIA, TIPOS_ACCION, TIPOS_INSTRUMENTO, tiposDe,
} from '../../data/catalogos';
import type { AporteAliado, Interaccion } from '../../data/types';
import { aCop, cop, hoyISO, norm } from '../../lib/format';
import { esAdmin, puedeEditar } from '../../lib/permisos';
import { useStore } from '../../state/store';
import { accionHallazgo } from '../../state/vigiaStore';

type Errores = Partial<Record<keyof Interaccion, string>>;
const MAX = 2000;

function validar(f: Interaccion): Errores {
  const e: Errores = {};
  if (f.nombre.trim().length < 5) e.nombre = 'Escribe un nombre de al menos 5 caracteres.';
  if (f.descripcion.trim().length < 20) e.descripcion = 'Describe la interacción en al menos 20 caracteres.';
  if (!f.tipoAccion) e.tipoAccion = 'Selecciona la categoría.';
  if (!f.tipoColaboracion) e.tipoColaboracion = 'Selecciona el tipo de interacción.';
  if (!f.tipoInstrumento) e.tipoInstrumento = 'Selecciona el tipo de instrumento.';
  if (f.aliados.length === 0) e.aliados = 'Agrega al menos un aliado internacional.';
  if (!f.entidadId) e.entidadId = 'Selecciona la entidad principal.';
  if (!f.objetivoPDD) e.objetivoPDD = 'Selecciona el objetivo del Plan de Desarrollo.';
  if (!f.programa) e.programa = 'Selecciona el programa.';
  if (!f.politica) e.politica = 'Selecciona la política pública (o «No aplica»).';
  if (!f.ods) e.ods = 'Selecciona el ODS principal.';
  if (!f.estado) e.estado = 'Selecciona el estado.';
  if (!f.formalizacion) e.formalizacion = 'Selecciona la formalización.';
  if (!f.fechaInicio) e.fechaInicio = 'Indica la fecha de inicio.';
  if (!f.fechaFin) e.fechaFin = 'Indica la fecha de finalización.';
  else if (f.fechaInicio && f.fechaFin < f.fechaInicio) e.fechaFin = 'La fecha de finalización no puede ser anterior a la de inicio.';
  if (f.avance.trim().length < 10) e.avance = 'Describe el avance en al menos 10 caracteres.';
  return e;
}

const SECCIONES: { titulo: string; campos: (keyof Interaccion)[] }[] = [
  { titulo: 'Información de la interacción', campos: ['nombre', 'descripcion', 'tipoAccion', 'tipoColaboracion', 'tipoInstrumento'] },
  { titulo: 'Aliados internacionales', campos: ['aliados'] },
  { titulo: 'Entidades distritales', campos: ['entidadId'] },
  { titulo: 'Impacto de la interacción', campos: ['objetivoPDD', 'programa', 'politica', 'ods'] },
  { titulo: 'Avance de la interacción', campos: ['estado', 'formalizacion', 'fechaInicio', 'fechaFin', 'avance'] },
];

export default function InteraccionForm() {
  const { id } = useParams();
  const { interacciones, usuario, guardarInteraccion, nuevoId } = useStore();
  const nav = useNavigate();
  const { toast, node: toastNode } = useToast();
  const existente = id ? interacciones.find((i) => i.id === id) : undefined;
  // Borrador prellenado desde la bandeja del Vigía («Convertir en interacción»)
  const prellenado = (useLocation().state as { prellenado?: Partial<Interaccion> } | null)?.prellenado;

  const [f, setF] = useState<Interaccion>(() =>
    existente
      ? structuredClone(existente)
      : {
          id: '', fechaRegistro: hoyISO(), entidadId: usuario!.entidadId, entidadesSecundarias: [], acompanamientoCDRI: false, aliados: [],
          tipoAccion: '', tipoColaboracion: '', nombre: '', descripcion: '', esAplicacion: false, tipoInstrumento: 'Sin tipo de instrumento',
          estado: '', formalizacion: '', fechaInicio: '', fechaFin: '', objetivoPDD: '', programa: '', politica: '', ods: '', avance: '',
          flujo: 'BORRADOR', historial: [],
          ...(id ? {} : prellenado),
        },
  );
  const [intento, setIntento] = useState(false);
  const [abiertas, setAbiertas] = useState<boolean[]>([true, !!existente, !!existente, !!existente, !!existente]);
  const [nuevoAliado, setNuevoAliado] = useState<AporteAliado>({ aliadoId: '', aporteNoMonetario: '', moneda: 'USD', valor: 0 });
  const [secundaria, setSecundaria] = useState('');

  const errores = useMemo(() => validar(f), [f]);
  const err = (k: keyof Interaccion) => (intento ? errores[k] : undefined);
  const set = <K extends keyof Interaccion>(k: K, v: Interaccion[K]) => setF((x) => ({ ...x, [k]: v }));
  const aria = (k: keyof Interaccion, name: string) => ({ id: name, 'aria-invalid': !!err(k) });

  // Aviso de posible duplicado: mismo nombre (normalizado) en la misma entidad
  const duplicado = useMemo(() => {
    const n = norm(f.nombre.trim());
    if (n.length < 8) return null;
    return interacciones.find((i) => i.id !== f.id && i.entidadId === f.entidadId && norm(i.nombre) === n) ?? null;
  }, [f.nombre, f.entidadId, f.id, interacciones]);

  if (!usuario) return null;
  if (id && !existente) return <Navigate to="/interacciones" replace />;
  if (existente && !puedeEditar(existente, usuario)) return <Navigate to={`/interacciones/${existente.id}`} replace />;

  const estadoSeccion = (idx: number) => {
    const malos = SECCIONES[idx].campos.filter((c) => errores[c]);
    return malos.length === 0 ? 'done' : intento ? 'err' : '';
  };
  const completas = SECCIONES.filter((_, i) => estadoSeccion(i) === 'done').length;

  const guardando = useRef(false);
  const guardar = async (enviar: boolean) => {
    if (guardando.current) return;
    if (enviar) {
      setIntento(true);
      if (Object.keys(errores).length) {
        setAbiertas(SECCIONES.map((s) => s.campos.some((c) => errores[c])));
        toast('Revisa los campos marcados antes de enviar.', true);
        setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 50);
        return;
      }
    } else if (f.nombre.trim().length < 5) {
      setIntento(true);
      setAbiertas((a) => a.map((v, i) => (i === 0 ? true : v)));
      setTimeout(() => document.getElementById('nombre')?.focus(), 50);
      return;
    }
    const nueva = !f.id;
    const reg: Interaccion = { ...f, id: f.id || nuevoId(f.fechaRegistro.slice(0, 4)) };
    const acciones = [nueva ? 'Creó la interacción' : 'Actualizó la información'];
    if (enviar && ['BORRADOR', 'DEVUELTA'].includes(reg.flujo)) {
      reg.flujo = 'REVISION_CDRI';
      acciones.push('Envió a revisión de la Consejería');
    }
    guardando.current = true;
    const r = await guardarInteraccion(reg, acciones, { nueva, enviar });
    guardando.current = false;
    if (!r.ok) { toast(r.mensaje, true); return; }
    // Con backend, el servidor asigna el id: se usa el que devolvió.
    const guardada = r.interaccion;
    if (nueva && guardada.origen?.tipo === 'hallazgo') accionHallazgo(guardada.origen.id, { estado: 'convertido', interaccionId: guardada.id }, `Convirtió en la interacción ${guardada.id}`, usuario.nombre);
    nav(`/interacciones/${guardada.id}`, { state: { msg: enviar ? 'Interacción enviada a revisión de la Consejería.' : 'Cambios guardados.' } });
  };

  const agregarAliado = () => {
    if (!nuevoAliado.aliadoId || f.aliados.some((a) => a.aliadoId === nuevoAliado.aliadoId)) return;
    set('aliados', [...f.aliados, nuevoAliado]);
    setNuevoAliado({ aliadoId: '', aporteNoMonetario: '', moneda: 'USD', valor: 0 });
  };

  const seccion = (idx: number, children: ReactNode) => {
    const st = estadoSeccion(idx);
    return (
      <details className="section-card" open={abiertas[idx]} onToggle={(e) => { const o = (e.target as HTMLDetailsElement).open; setAbiertas((a) => a.map((v, i) => (i === idx ? o : v))); }}>
        <summary>
          <span className={`sc-num ${st}`} aria-hidden="true">{st === 'done' ? <Icon name="check" size={14} /> : st === 'err' ? '!' : idx + 1}</span>
          {SECCIONES[idx].titulo}
          <span className="sr-only">{st === 'done' ? '(completa)' : st === 'err' ? '(con errores)' : '(pendiente)'}</span>
          <Icon name="chevronDown" className="sc-chev" />
        </summary>
        <div className="sc-body">{children}</div>
      </details>
    );
  };

  const aliadosAgrupados = NATURALEZAS.map((n) => [n, ALIADOS.filter((a) => a.naturaleza === n).sort((a, b) => a.nombre.localeCompare(b.nombre))] as const);

  return (
    <>
      <nav className="breadcrumb" aria-label="Ruta de navegación">
        <Link to="/interacciones">Interacciones</Link> / {existente ? `Editar ${existente.id}` : 'Nueva interacción'}
      </nav>
      <div className="page-head">
        <div>
          <h1>{existente ? 'Editar interacción' : 'Nueva interacción'}</h1>
          <p className="muted" style={{ margin: 0 }}>Los campos marcados con <span className="req" style={{ color: 'var(--red-600)' }}>*</span> son obligatorios para enviar a revisión.</p>
        </div>
        <div style={{ minWidth: 220 }}>
          <div className="small muted" style={{ marginBottom: 6 }}>{completas} de {SECCIONES.length} secciones completas</div>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={SECCIONES.length} aria-valuenow={completas} aria-label="Avance del formulario">
            <span style={{ width: `${(completas / SECCIONES.length) * 100}%` }} />
          </div>
        </div>
      </div>

      {existente?.flujo === 'DEVUELTA' && (
        <div className="notice notice-err" style={{ marginBottom: 16 }}>
          <Icon name="undo" />
          <span><strong>Devuelta con observaciones:</strong> {[...existente.historial].reverse().find((h) => h.comentario)?.comentario}</span>
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); guardar(true); }} noValidate>
        {seccion(0, <>
          <div className="form-grid">
            <div className="span-2">
              <Campo id="nombre" label="Nombre de la interacción" req error={err('nombre')} hint="Un título corto y claro. Ej.: «Intercambio de buenas prácticas en movilidad con Ciudad de México».">
                <input className="input" {...aria('nombre', 'nombre')} value={f.nombre} maxLength={200} onChange={(e) => set('nombre', e.target.value)} />
              </Campo>
              {duplicado && (
                <div className="notice notice-warn" style={{ marginTop: 8 }}>
                  <Icon name="alert" />
                  <span>Posible duplicado: ya existe <Link to={`/interacciones/${duplicado.id}`}>{duplicado.id} · {duplicado.nombre}</Link> en tu entidad.</span>
                </div>
              )}
            </div>
            <div className="span-2">
              <Campo id="descripcion" label="Descripción" req error={err('descripcion')} hint={`${f.descripcion.length} / ${MAX} caracteres`}>
                <textarea className="textarea" {...aria('descripcion', 'descripcion')} value={f.descripcion} maxLength={MAX} onChange={(e) => set('descripcion', e.target.value)} />
              </Campo>
            </div>
            <Campo id="tipoAccion" label="Categoría" req error={err('tipoAccion')} hint={TIPOLOGIA.find((c) => c.nombre === f.tipoAccion)?.descripcion}>
              <select className="select" {...aria('tipoAccion', 'tipoAccion')} value={f.tipoAccion} onChange={(e) => setF((x) => ({ ...x, tipoAccion: e.target.value, tipoColaboracion: '' }))}>
                <option value="">Selecciona…</option>
                {TIPOS_ACCION.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="tipoColaboracion" label="Tipo de interacción" req error={err('tipoColaboracion')} hint={TIPOLOGIA.flatMap((c) => c.tipos).find((t) => t.nombre === f.tipoColaboracion)?.definicion ?? (f.tipoAccion ? undefined : 'Elige primero la categoría.')}>
              <select className="select" {...aria('tipoColaboracion', 'tipoColaboracion')} value={f.tipoColaboracion} disabled={!f.tipoAccion} onChange={(e) => set('tipoColaboracion', e.target.value)}>
                <option value="">Selecciona…</option>
                {tiposDe(f.tipoAccion).map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="tipoInstrumento" label="Tipo de instrumento" req error={err('tipoInstrumento')} hint="Documento que formaliza la relación, si existe.">
              <select className="select" {...aria('tipoInstrumento', 'tipoInstrumento')} value={f.tipoInstrumento} onChange={(e) => set('tipoInstrumento', e.target.value)}>
                {TIPOS_INSTRUMENTO.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
              <legend className="label" style={{ padding: 0 }}>Características</legend>
              <label className="check"><input type="checkbox" checked={f.acompanamientoCDRI} onChange={(e) => set('acompanamientoCDRI', e.target.checked)} />Tuvo acompañamiento de la Consejería (CDRI)</label>
              <label className="check" style={{ minHeight: 32 }}><input type="checkbox" checked={f.esAplicacion} onChange={(e) => set('esAplicacion', e.target.checked)} />Es una aplicación o postulación a una convocatoria</label>
            </fieldset>
          </div>
        </>)}

        {seccion(1, <>
          <div className="form-grid">
            <div className="span-2">
              <Campo id="aliado" label="Aliado internacional" hint="Agrega uno o varios aliados. Si no está en la lista, solicita al administrador su creación.">
                <select id="aliado" className="select" value={nuevoAliado.aliadoId} onChange={(e) => setNuevoAliado({ ...nuevoAliado, aliadoId: e.target.value })}>
                  <option value="">Selecciona un aliado…</option>
                  {aliadosAgrupados.map(([n, lista]) => (
                    <optgroup key={n} label={n}>
                      {lista.map((a) => <option key={a.id} value={a.id} disabled={f.aliados.some((x) => x.aliadoId === a.id)}>{a.nombre} — {nombrePais(a.pais)}</option>)}
                    </optgroup>
                  ))}
                </select>
              </Campo>
            </div>
            <Campo id="moneda" label="Moneda del aporte">
              <select id="moneda" className="select" value={nuevoAliado.moneda} onChange={(e) => setNuevoAliado({ ...nuevoAliado, moneda: e.target.value })}>
                {MONEDAS.map((m) => <option key={m.codigo} value={m.codigo}>{m.codigo} · {m.nombre}</option>)}
              </select>
            </Campo>
            <Campo id="valor" label="Valor del aporte monetario" hint={nuevoAliado.valor ? `Equivale a ${cop(aCop(nuevoAliado.valor, nuevoAliado.moneda))} COP (tasa de referencia)` : 'Deja en 0 si el aporte no es monetario.'}>
              <input id="valor" className="input" type="number" min={0} inputMode="decimal" value={nuevoAliado.valor || ''} onChange={(e) => setNuevoAliado({ ...nuevoAliado, valor: Math.max(0, Number(e.target.value)) })} />
            </Campo>
            <div className="span-2">
              <Campo id="noMonetario" label="Aporte no monetario">
                <input id="noMonetario" className="input" placeholder="Ej.: asistencia técnica, expertos, material de formación" value={nuevoAliado.aporteNoMonetario} onChange={(e) => setNuevoAliado({ ...nuevoAliado, aporteNoMonetario: e.target.value })} />
              </Campo>
            </div>
            <div className="span-2">
              <button type="button" className="btn btn-secondary" onClick={agregarAliado} disabled={!nuevoAliado.aliadoId}><Icon name="plus" size={18} /> Agregar aliado</button>
            </div>
          </div>
          <hr className="sep" />
          {err('aliados') && <p className="error field" style={{ marginBottom: 12 }}><span className="error" id="aliados-err" role="alert"><Icon name="alert" size={14} />{err('aliados')}</span></p>}
          {f.aliados.length === 0 ? (
            <p className="muted small">Aún no has agregado aliados.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">Aliados agregados</caption>
                <thead><tr><th scope="col">Aliado</th><th scope="col">Aporte no monetario</th><th scope="col" className="num">Aporte en pesos</th><th scope="col"><span className="sr-only">Opciones</span></th></tr></thead>
                <tbody>
                  {f.aliados.map((a) => {
                    const al = aliadoPorId.get(a.aliadoId);
                    return (
                      <tr key={a.aliadoId}>
                        <td>{al?.nombre}<span className="cell-sub">{al?.naturaleza} · {nombrePais(al?.pais ?? null)}</span></td>
                        <td>{a.aporteNoMonetario || '—'}</td>
                        <td className="num">{a.valor ? cop(aCop(a.valor, a.moneda)) : '—'}{a.valor && a.moneda !== 'COP' ? <span className="cell-sub">{a.valor.toLocaleString('es-CO')} {a.moneda}</span> : null}</td>
                        <td><button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar ${al?.nombre}`} onClick={() => set('aliados', f.aliados.filter((x) => x.aliadoId !== a.aliadoId))}><Icon name="trash" size={18} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>)}

        {seccion(2, <>
          <div className="form-grid">
            <Campo id="entidadId" label="Entidad principal" req error={err('entidadId')}>
              <select className="select" {...aria('entidadId', 'entidadId')} disabled={!esAdmin(usuario)} value={f.entidadId} onChange={(e) => set('entidadId', e.target.value)}>
                {[...ENTIDADES].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </Campo>
            <div className="field">
              <label htmlFor="sectorEntidad">Sector de la entidad principal</label>
              <input id="sectorEntidad" className="input" readOnly aria-readonly="true" value={entidadPorId.get(f.entidadId)?.sector ?? ''} />
            </div>
            <div className="span-2">
              <Campo id="secundaria" label="Otras entidades distritales participantes" hint="Opcional.">
                <div className="row" style={{ flexWrap: 'nowrap' }}>
                  <select id="secundaria" className="select" aria-describedby="secundaria-hint" value={secundaria} onChange={(e) => setSecundaria(e.target.value)}>
                    <option value="">Selecciona una entidad…</option>
                    {ENTIDADES.filter((e) => e.id !== f.entidadId && !f.entidadesSecundarias.includes(e.id)).sort((a, b) => a.nombre.localeCompare(b.nombre)).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                  </select>
                  <button type="button" className="btn btn-secondary" disabled={!secundaria} onClick={() => { set('entidadesSecundarias', [...f.entidadesSecundarias, secundaria]); setSecundaria(''); }}>Agregar</button>
                </div>
              </Campo>
              {f.entidadesSecundarias.length > 0 && (
                <ul className="row" style={{ listStyle: 'none', padding: 0, marginTop: 10, gap: 8 }}>
                  {f.entidadesSecundarias.map((id) => (
                    <li key={id} className="chip chip-neutral">
                      {entidadPorId.get(id)?.nombre}
                      <button type="button" aria-label={`Quitar ${entidadPorId.get(id)?.nombre}`} onClick={() => set('entidadesSecundarias', f.entidadesSecundarias.filter((x) => x !== id))} style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0, display: 'inline-flex' }}>
                        <Icon name="x" size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>)}

        {seccion(3, <>
          <div className="form-grid">
            <Campo id="objetivoPDD" label="Objetivo del Plan Distrital de Desarrollo" req error={err('objetivoPDD')} hint="Plan «Bogotá Camina Segura» 2024-2027.">
              <select className="select" {...aria('objetivoPDD', 'objetivoPDD')} value={f.objetivoPDD} onChange={(e) => setF((x) => ({ ...x, objetivoPDD: e.target.value, programa: '' }))}>
                <option value="">Selecciona…</option>
                {OBJETIVOS_PDD.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="programa" label="Programa" req error={err('programa')} hint={!f.objetivoPDD ? 'Primero selecciona el objetivo.' : undefined}>
              <select className="select" {...aria('programa', 'programa')} value={f.programa} disabled={!f.objetivoPDD} onChange={(e) => set('programa', e.target.value)}>
                <option value="">Selecciona…</option>
                {(PROGRAMAS_PDD[f.objetivoPDD] ?? []).map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="politica" label="Política pública" req error={err('politica')}>
              <select className="select" {...aria('politica', 'politica')} value={f.politica} onChange={(e) => set('politica', e.target.value)}>
                <option value="">Selecciona…</option>
                {POLITICAS_PUBLICAS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="ods" label="Objetivo de Desarrollo Sostenible (ODS)" req error={err('ods')}>
              <select className="select" {...aria('ods', 'ods')} value={f.ods} onChange={(e) => set('ods', e.target.value)}>
                <option value="">Selecciona…</option>
                {ODS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
          </div>
        </>)}

        {seccion(4, <>
          <div className="form-grid">
            <Campo id="estado" label="Estado" req error={err('estado')}>
              <select className="select" {...aria('estado', 'estado')} value={f.estado} onChange={(e) => set('estado', e.target.value)}>
                <option value="">Selecciona…</option>
                {ESTADOS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="formalizacion" label="Formalización" req error={err('formalizacion')}>
              <select className="select" {...aria('formalizacion', 'formalizacion')} value={f.formalizacion} onChange={(e) => set('formalizacion', e.target.value)}>
                <option value="">Selecciona…</option>
                {FORMALIZACIONES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="fechaInicio" label="Fecha de inicio" req error={err('fechaInicio')}>
              <input type="date" className="input" {...aria('fechaInicio', 'fechaInicio')} value={f.fechaInicio} onChange={(e) => set('fechaInicio', e.target.value)} />
            </Campo>
            <Campo id="fechaFin" label="Fecha de finalización" req error={err('fechaFin')}>
              <input type="date" className="input" {...aria('fechaFin', 'fechaFin')} value={f.fechaFin} min={f.fechaInicio || undefined} onChange={(e) => set('fechaFin', e.target.value)} />
            </Campo>
            <div className="span-2">
              <Campo id="avance" label="Avance" req error={err('avance')} hint={`Resultados, beneficios concretos para Bogotá y próximos pasos · ${f.avance.length} / ${MAX}`}>
                <textarea className="textarea" {...aria('avance', 'avance')} value={f.avance} maxLength={MAX} onChange={(e) => set('avance', e.target.value)} />
              </Campo>
            </div>
          </div>
        </>)}

        <div className="card card-pad row" style={{ marginTop: 16, position: 'sticky', bottom: 12, zIndex: 5, boxShadow: 'var(--shadow-2)' }}>
          <Link to={existente ? `/interacciones/${existente.id}` : '/interacciones'} className="btn btn-ghost">Cancelar</Link>
          <span className="spacer" />
          <button type="button" className="btn btn-secondary" onClick={() => guardar(false)}>
            <Icon name="check" size={18} /> {existente && existente.flujo !== 'BORRADOR' && existente.flujo !== 'DEVUELTA' ? 'Guardar cambios' : 'Guardar borrador'}
          </button>
          {(!existente || ['BORRADOR', 'DEVUELTA'].includes(existente.flujo)) && (
            <button type="submit" className="btn btn-primary"><Icon name="send" size={18} /> Enviar a revisión</button>
          )}
        </div>
      </form>
      {toastNode}
    </>
  );
}
