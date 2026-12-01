import { useEffect, useMemo, useState } from 'react';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { NivelChip } from '../../components/radar';
import { Dialog, Pager } from '../../components/ui';
import { NATURALEZAS } from '../../data/catalogos';
import { facetar, useFiltrosURL, type DefFaceta } from '../../lib/facetas';
import { fecha, norm, num } from '../../lib/format';
import { evaluarTodos, NIVELES, ORDEN_NIVEL, type Evaluacion, type Nivel } from '../../lib/relacionamiento';
import { useStore } from '../../state/store';

const DEFS: DefFaceta<Evaluacion>[] = [
  { id: 'nivel', label: 'Recomendación', get: (e) => e.nivel, etiqueta: (v) => NIVELES[v as Nivel].label, orden: ORDEN_NIVEL, abierta: true },
  { id: 'tipo', label: 'Tipo de contacto', get: (e) => (e.esAliado ? 'Aliado actual' : 'Nuevo contacto'), abierta: true },
  { id: 'nat', label: 'Naturaleza', get: (e) => e.naturaleza, orden: [...NATURALEZAS], abierta: true },
  { id: 'pais', label: 'País', get: (e) => e.pais, orden: 'alfa', buscable: true },
  { id: 'actividad', label: 'Interacciones en GLOBO', get: (e) => (e.interacciones === 0 ? 'Ninguna' : e.interacciones <= 30 ? '1 a 30' : e.interacciones <= 60 ? '31 a 60' : 'Más de 60'), orden: ['Ninguna', '1 a 30', '31 a 60', 'Más de 60'] },
  { id: 'vigentes', label: 'Interacciones vigentes', get: (e) => (e.vigentes === 0 ? 'Sin vigentes' : e.vigentes < 5 ? '1 a 4' : '5 o más'), orden: ['Sin vigentes', '1 a 4', '5 o más'] },
  { id: 'radar', label: 'En el radar de noticias', get: (e) => (e.noticias ? 'Con noticias recientes' : 'Sin noticias recientes') },
];

const SIGUIENTE: Record<Nivel, string> = {
  priorizar: 'Proponer una nueva línea de trabajo o escalar la relación a un instrumento formal.',
  mantener: 'Seguir la agenda actual y registrar los resultados en GLOBO.',
  reactivar: 'Contactar al aliado con una propuesta alineada a las noticias recientes.',
  explorar: 'Reunión exploratoria con acompañamiento de la Consejería.',
  precaucion: 'No adquirir compromisos hasta que la Consejería revise las alertas.',
  evitar: 'No sostener reuniones ni firmar documentos. Informar a la Consejería.',
};

export default function Relacionamiento() {
  const { interacciones } = useStore();
  const todos = useMemo(() => evaluarTodos(interacciones), [interacciones]);
  const f = useFiltrosURL(DEFS.map((d) => d.id));
  const [sel, setSel] = useState<Evaluacion | null>(null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(15);

  const { resultado, facetas } = useMemo(() => facetar(todos, DEFS, f.sel, (e) => !f.texto || norm(e.nombre + ' ' + e.pais).includes(norm(f.texto))), [todos, f.sel, f.texto]);
  const lista = [...resultado].sort((a, b) => ORDEN_NIVEL.indexOf(b.nivel) - ORDEN_NIVEL.indexOf(a.nivel) || b.interacciones - a.interacciones);
  useEffect(() => setPage(0), [f.sel, f.texto, size]);
  const pagina = lista.slice(page * size, (page + 1) * size);
  const conteo = new Map(ORDEN_NIVEL.map((n) => [n, todos.filter((e) => e.nivel === n).length]));

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Inteligencia estratégica · uso interno</span>
          <h1>¿Con quién conversar?</h1>
          <p className="muted mt-0" style={{ maxWidth: '72ch' }}>
            Semáforo de relacionamiento para aliados y para organizaciones que buscan a Bogotá. Combina el historial en GLOBO, la actividad reciente,
            el radar de noticias y la verificación de debida diligencia. La decisión final es de la Consejería.
          </p>
        </div>
      </div>

      <div className="notice notice-warn" style={{ marginBottom: 20 }}>
        <Icon name="shield" />
        <span>
          <strong>Información reservada y simulada.</strong> Solo la ven usuarios con sesión. Las alertas de este prototipo son ficticias y solo
          se asignan a organizaciones ficticias. En producción se consultan listas restrictivas oficiales y fuentes verificables.
        </span>
      </div>

      <div className="level-grid" role="group" aria-label="Filtrar por recomendación" style={{ marginBottom: 24 }}>
        {ORDEN_NIVEL.map((n) => (
          <button key={n} type="button" className="level-card" aria-pressed={f.sel.nivel.includes(n)} onClick={() => f.alternar('nivel', n)}>
            <NivelChip nivel={n} />
            <strong>{num(conteo.get(n) ?? 0)}</strong>
            <span className="small muted">{NIVELES[n].ayuda}</span>
          </button>
        ))}
      </div>

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={resultado.length} unidad="organizaciones" texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Organización o país' }}
          pie={(
            <div className="facet-help" style={{ padding: '12px 16px 0' }}>
              <strong>Reglas:</strong> No relacionar = alerta grave. Precaución = alerta moderada o 12 % o más de propuestas no aceptadas.
              Priorizar = 20 o más interacciones en el último año y 5 vigentes. Reactivar = 8 o menos en el último año.
            </div>
          )} />
      }>
        <div className="results-bar">
          <span className="count" aria-live="polite"><strong>{num(resultado.length)}</strong> organizaciones</span>
        </div>
        <FiltrosActivos facetas={facetas} texto={f.texto} onToggle={f.alternar} onTexto={() => f.setTexto('')} onClearAll={f.limpiar} />
        <div className="card">
          <div className="table-wrap" style={{ border: 0 }}>
            <table className="table">
              <caption className="sr-only">Semáforo de relacionamiento</caption>
              <thead><tr><th>Organización</th><th>Recomendación</th><th className="num">Interacciones</th><th>Última</th><th><span className="sr-only">Acción</span></th></tr></thead>
              <tbody>
                {pagina.map((e) => (
                  <tr key={e.nombre}>
                    <td>{e.nombre}<span className="cell-sub">{e.esAliado ? '' : 'Nuevo contacto · '}{e.pais} · {e.naturaleza}</span></td>
                    <td><NivelChip nivel={e.nivel} /></td>
                    <td className="num">{num(e.interacciones)}</td>
                    <td className="small" style={{ whiteSpace: 'nowrap' }}>{e.ultima ? fecha(e.ultima) : '—'}</td>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => setSel(e)} aria-label={`Ver razones de ${e.nombre}`}>Razones</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {lista.length === 0 && <div className="empty">Ninguna organización cumple esos filtros.</div>}
        </div>
        {lista.length > size && <Pager page={page} total={lista.length} size={size} onPage={setPage} onSize={setSize} />}
      </ConFiltros>

      {sel && (
        <Dialog title={sel.nombre} onClose={() => setSel(null)} actions={<button className="btn btn-primary" onClick={() => setSel(null)}>Entendido</button>}>
          <NivelChip nivel={sel.nivel} />
          <p className="small muted">{sel.esAliado ? 'Aliado actual' : 'Nuevo contacto'} · {sel.pais} · {sel.naturaleza}</p>
          {sel.motivo && <p className="small"><strong>Qué propone:</strong> {sel.motivo}</p>}
          <h3 className="h-sm">Por qué</h3>
          <ul className="small" style={{ paddingLeft: 18, marginTop: 0 }}>{sel.razones.map((r) => <li key={r}>{r}</li>)}</ul>
          <h3 className="h-sm">Siguiente paso sugerido</h3>
          <p className="small mt-0">{SIGUIENTE[sel.nivel]}</p>
        </Dialog>
      )}
    </>
  );
}
