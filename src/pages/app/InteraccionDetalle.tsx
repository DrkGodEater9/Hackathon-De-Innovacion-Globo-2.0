import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ContextoEstrategico } from '../../components/ContextoEstrategico';
import { Icon } from '../../components/Icon';
import { Dialog, FlujoChip, useToast, WorkflowSteps } from '../../components/ui';
import { aliadoPorId, entidadPorId, nombrePais } from '../../data/catalogos';
import { ROLES } from '../../data/types';
import { actorPublico } from '../../lib/trazabilidad';
import { aCop, cop, fecha, fechaHora, valorCopInteraccion } from '../../lib/format';
import { accionesDisponibles, puedeEditar, type Accion } from '../../lib/permisos';
import { useStore } from '../../state/store';

const TEXTO_ACCION: Record<Accion, { boton: string; titulo: string; pregunta: string; requiereComentario: boolean; cls: string; icon: 'send' | 'undo' | 'check' | 'checkCircle' }> = {
  ENVIAR: { boton: 'Enviar a revisión', titulo: 'Enviar a revisión', pregunta: 'La interacción pasará a revisión de la Consejería Distrital de Relaciones Internacionales.', requiereComentario: false, cls: 'btn-primary', icon: 'send' },
  DEVOLVER: { boton: 'Devolver con observaciones', titulo: 'Devolver con observaciones', pregunta: 'La interacción volverá al enlace de la entidad para que la ajuste. Explica qué debe corregir.', requiereComentario: true, cls: 'btn-danger', icon: 'undo' },
  VALIDAR: { boton: 'Validar y enviar al administrador', titulo: 'Validar interacción', pregunta: 'Confirmas que la información es correcta y la envías al administrador para su aprobación.', requiereComentario: false, cls: 'btn-primary', icon: 'check' },
  APROBAR: { boton: 'Aprobar interacción', titulo: 'Aprobar interacción', pregunta: 'Estás a punto de aprobar la interacción. Una vez aprobada, quedará en firme en los reportes.', requiereComentario: false, cls: 'btn-success', icon: 'checkCircle' },
};

export default function InteraccionDetalle() {
  const { id } = useParams();
  const { interacciones, usuario, transicion } = useStore();
  const loc = useLocation();
  const nav = useNavigate();
  const { toast, node: toastNode } = useToast();
  const [accion, setAccion] = useState<Accion | null>(null);
  const [comentario, setComentario] = useState('');
  const [errorCom, setErrorCom] = useState(false);
  const i = interacciones.find((x) => x.id === id);

  useEffect(() => {
    const msg = (loc.state as { msg?: string } | null)?.msg;
    if (msg) { toast(msg); nav(loc.pathname, { replace: true, state: null }); }
  }, [loc.state, loc.pathname, nav, toast]);

  if (!i) {
    return (
      <div className="card empty">
        <Icon name="search" size={32} />
        <p>No encontramos la interacción {id}.</p>
        <Link to="/interacciones" className="btn btn-secondary">Volver al listado</Link>
      </div>
    );
  }
  const ent = entidadPorId.get(i.entidadId);
  const acciones = accionesDisponibles(i, usuario);
  const total = valorCopInteraccion(i);

  const confirmar = async () => {
    if (!accion) return;
    if (TEXTO_ACCION[accion].requiereComentario && comentario.trim().length < 5) { setErrorCom(true); return; }
    const r = await transicion(i.id, accion, comentario.trim());
    if (!r.ok) { toast(r.mensaje, true); return; }
    toast({ ENVIAR: 'Interacción enviada a revisión.', DEVOLVER: 'Interacción devuelta al enlace.', VALIDAR: 'Interacción validada y enviada al administrador.', APROBAR: 'Interacción aprobada.' }[accion]);
    setAccion(null);
    setComentario('');
    setErrorCom(false);
  };

  return (
    <>
      <nav className="breadcrumb" aria-label="Ruta de navegación"><Link to="/interacciones">Interacciones</Link> / {i.id}</nav>
      <div className="page-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <span className="tag">{i.id}</span>
            <FlujoChip flujo={i.flujo} />
            <span className="chip chip-neutral">{i.estado}</span>
          </div>
          <h1 style={{ maxWidth: '40ch' }}>{i.nombre}</h1>
          <p className="muted" style={{ margin: 0 }}>{ent?.nombre} · Registrada el {fecha(i.fechaRegistro)}</p>
        </div>
        <div className="row">
          {puedeEditar(i, usuario) && <Link to={`/app/interacciones/${i.id}/editar`} className="btn btn-secondary"><Icon name="edit" size={18} /> Editar</Link>}
        </div>
      </div>

      {i.flujo !== 'APROBADA' && (
        <div className="notice notice-info" role="note" style={{ marginBottom: 16 }}>
          <Icon name="hourglass" />
          <span><strong>Registro en proceso:</strong> aún no ha sido aprobado por la Consejería. Se muestra por transparencia y puede cambiar antes de su aprobación.</span>
        </div>
      )}

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <WorkflowSteps flujo={i.flujo} />
          {acciones.length > 0 && (
            <div className="row">
              {acciones.map((a) => (
                <button key={a} className={`btn ${TEXTO_ACCION[a].cls}`} onClick={() => setAccion(a)}>
                  <Icon name={TEXTO_ACCION[a].icon} size={18} /> {TEXTO_ACCION[a].boton}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid detail-grid">
        <div className="stack" style={{ minWidth: 0 }}>
          <section className="card card-pad">
            <h2 style={{ fontSize: '1.1rem' }}>Información de la interacción</h2>
            <dl className="dl">
              <div className="span-2"><dt>Descripción</dt><dd>{i.descripcion}</dd></div>
              <div><dt>Categoría</dt><dd>{i.tipoAccion}</dd></div>
              <div><dt>Tipo de interacción</dt><dd>{i.tipoColaboracion}</dd></div>
              <div><dt>Tipo de instrumento</dt><dd>{i.tipoInstrumento}</dd></div>
              <div><dt>Acompañamiento CDRI</dt><dd>{i.acompanamientoCDRI ? 'Sí' : 'No'}</dd></div>
              <div><dt>Aplicación o postulación</dt><dd>{i.esAplicacion ? 'Sí' : 'No'}</dd></div>
            </dl>
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <h2 style={{ fontSize: '1.1rem' }}>Aliados internacionales</h2>
              {total > 0 && <span className="tag">Total aportes: {cop(total)} COP</span>}
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Aliado</th><th>País</th><th>Aporte no monetario</th><th className="num">Aporte en pesos</th></tr></thead>
                <tbody>
                  {i.aliados.map((a) => {
                    const al = aliadoPorId.get(a.aliadoId);
                    return (
                      <tr key={a.aliadoId}>
                        <td>{al?.nombre}<span className="cell-sub">{al?.naturaleza}</span></td>
                        <td>{nombrePais(al?.pais ?? null)}</td>
                        <td>{a.aporteNoMonetario || '—'}</td>
                        <td className="num">{a.valor ? cop(aCop(a.valor, a.moneda)) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <ContextoEstrategico i={i} todas={interacciones} interno={!!usuario} />

          <section className="card card-pad">
            <h2 style={{ fontSize: '1.1rem' }}>Entidades distritales</h2>
            <dl className="dl">
              <div><dt>Entidad principal</dt><dd>{ent?.nombre}</dd></div>
              <div><dt>Sector</dt><dd>{ent?.sector}</dd></div>
              <div className="span-2"><dt>Otras entidades</dt><dd>{i.entidadesSecundarias.map((e) => entidadPorId.get(e)?.nombre).join(', ') || '—'}</dd></div>
            </dl>
          </section>

          <section className="card card-pad">
            <h2 style={{ fontSize: '1.1rem' }}>Impacto de la interacción</h2>
            <dl className="dl">
              <div><dt>Objetivo del PDD</dt><dd>{i.objetivoPDD}</dd></div>
              <div><dt>Programa</dt><dd>{i.programa}</dd></div>
              <div><dt>Política pública</dt><dd>{i.politica}</dd></div>
              <div><dt>ODS</dt><dd>{i.ods}</dd></div>
            </dl>
          </section>

          <section className="card card-pad">
            <h2 style={{ fontSize: '1.1rem' }}>Avance de la interacción</h2>
            <dl className="dl">
              <div><dt>Estado</dt><dd>{i.estado}</dd></div>
              <div><dt>Formalización</dt><dd>{i.formalizacion}</dd></div>
              <div><dt>Fecha de inicio</dt><dd>{fecha(i.fechaInicio)}</dd></div>
              <div><dt>Fecha de finalización</dt><dd>{fecha(i.fechaFin)}</dd></div>
              <div className="span-2"><dt>Avance</dt><dd>{i.avance}</dd></div>
            </dl>
          </section>
        </div>

        <aside className="card card-pad" aria-labelledby="hist-title" style={{ minWidth: 0 }}>
          <h2 id="hist-title" style={{ fontSize: '1.1rem' }}>Trazabilidad</h2>
          <p className="small muted">{usuario ? 'Quién hizo cada cambio y cuándo.' : 'Qué rol y entidad hizo cada cambio y cuándo. No se publican nombres de personas.'}</p>
          <ol className="timeline">
            {[...i.historial].reverse().map((h, k) => (
              <li key={k}>
                <span className="dot" aria-hidden="true" />
                <strong style={{ display: 'block', fontSize: '0.92rem' }}>{h.accion}</strong>
                <span className="when">{usuario
                  ? <>{h.usuario}{h.rol && ` · ${ROLES[h.rol].nombre}`}</>
                  : (() => { const a = actorPublico(h, i); return <>{a.rol}{a.entidad && ` · ${a.entidad}`}</>; })()}</span>
                <span className="when" style={{ display: 'block' }}>{fechaHora(h.fecha)}</span>
                {h.comentario && <div className="comment">{h.comentario}</div>}
              </li>
            ))}
          </ol>
        </aside>
      </div>

      {accion && (
        <Dialog
          title={TEXTO_ACCION[accion].titulo}
          onClose={() => { setAccion(null); setErrorCom(false); }}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => { setAccion(null); setErrorCom(false); }}>Cancelar</button>
              <button className={`btn ${TEXTO_ACCION[accion].cls === 'btn-danger' ? 'btn-primary' : TEXTO_ACCION[accion].cls}`} onClick={confirmar}>
                <Icon name={TEXTO_ACCION[accion].icon} size={18} /> Confirmar
              </button>
            </>
          }
        >
          <p className="muted">{TEXTO_ACCION[accion].pregunta}</p>
          <div className="field">
            <label htmlFor="comentario">Comentario{TEXTO_ACCION[accion].requiereComentario ? <span className="req">*</span> : ' (opcional)'}</label>
            <textarea id="comentario" className="textarea" value={comentario} onChange={(e) => { setComentario(e.target.value); setErrorCom(false); }} aria-invalid={errorCom} aria-describedby={errorCom ? 'com-err' : undefined} />
            {errorCom && <span className="error" id="com-err"><Icon name="alert" size={14} />Escribe las observaciones para el enlace.</span>}
          </div>
        </Dialog>
      )}
      {toastNode}
    </>
  );
}
