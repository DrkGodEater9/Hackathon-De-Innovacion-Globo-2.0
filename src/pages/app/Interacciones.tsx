import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { FlujoChip, Pager } from '../../components/ui';
import { aliadoPorId, entidadPorId } from '../../data/catalogos';
import { exportarExcel } from '../../lib/exportar';
import { facetar, useFiltrosURL } from '../../lib/facetas';
import { FACETAS_LISTADO } from '../../lib/filtrosInteracciones';
import { cop, fecha, norm, num, valorCopInteraccion } from '../../lib/format';
import { puedeEditar } from '../../lib/permisos';
import { useRastrearBusqueda } from '../../lib/analitica/react';
import { useStore } from '../../state/store';

type Orden = 'recientes' | 'antiguas' | 'nombre' | 'aporte' | 'aliados';

export default function Interacciones() {
  const { usuario, interacciones: items } = useStore();
  const f = useFiltrosURL(FACETAS_LISTADO.map((d) => d.id));
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const [orden, setOrden] = useState<Orden>('recientes');

  const { resultado, facetas } = useMemo(() => {
    const terms = norm(f.texto.trim()).split(/\s+/).filter(Boolean);
    return facetar(items, FACETAS_LISTADO, f.sel, (i) => {
      if (!terms.length) return true;
      const texto = norm([i.id, i.nombre, i.descripcion, ...i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.nombre ?? '')].join(' '));
      return terms.every((t) => texto.includes(t));
    });
  }, [items, f.sel, f.texto]);

  const ordenadas = useMemo(() => {
    const r = [...resultado];
    if (orden === 'antiguas') r.sort((a, b) => a.fechaRegistro.localeCompare(b.fechaRegistro));
    else if (orden === 'nombre') r.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    else if (orden === 'aporte') r.sort((a, b) => valorCopInteraccion(b) - valorCopInteraccion(a));
    else if (orden === 'aliados') r.sort((a, b) => b.aliados.length - a.aliados.length);
    else r.sort((a, b) => b.fechaRegistro.localeCompare(a.fechaRegistro));
    return r;
  }, [resultado, orden]);
  useRastrearBusqueda(f.texto, resultado.length);
  useEffect(() => setPage(0), [f.sel, f.texto, size, orden]);
  const pagina = ordenadas.slice(page * size, (page + 1) * size);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Interacciones</h1>
          <p className="muted" style={{ margin: 0 }}>Todas las entidades distritales · {num(items.length)} registros{!usuario && ' · Consulta pública: para registrar o modificar hay que iniciar sesión'}</p>
          <p className="small" style={{ margin: '6px 0 0' }}>¿Encontraste un error en un dato o quieres sugerir algo? <Link to="/buzon" data-track="buzon-desde-interacciones">Escríbenos en el buzón de sugerencias</Link>.</p>
        </div>
        {usuario && (
          <div className="row">
            <button className="btn btn-secondary" onClick={() => exportarExcel(ordenadas, 'globo_interacciones')}>
              <Icon name="download" size={18} /> Exportar {num(ordenadas.length)} a Excel
            </button>
            <Link to="/app/interacciones/nueva" className="btn btn-primary"><Icon name="plus" size={18} /> Nueva interacción</Link>
          </div>
        )}
      </div>

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={resultado.length} unidad="interacciones" texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Nombre, ID, aliado o descripción' }} />
      }>
        <div className="results-bar">
          <span className="count" aria-live="polite"><strong>{num(resultado.length)}</strong> interacciones encontradas</span>
          <label className="sort-select">Ordenar por
            <select className="select" value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
              <option value="recientes">Más recientes</option>
              <option value="antiguas">Más antiguas</option>
              <option value="nombre">Nombre (A–Z)</option>
              <option value="aporte">Mayor aporte en dinero</option>
              <option value="aliados">Más aliados</option>
            </select>
          </label>
        </div>
        <FiltrosActivos facetas={facetas} texto={f.texto} onToggle={f.alternar} onTexto={() => f.setTexto('')} onClearAll={f.limpiar} />

        {resultado.length === 0 ? (
          <div className="card empty">
            <Icon name="search" size={32} />
            <p>No hay interacciones con estos criterios. Quita algún filtro para ampliar la búsqueda.</p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">Listado de interacciones</caption>
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">Interacción</th>
                    <th scope="col">Entidad</th>
                    <th scope="col">Categoría</th>
                    <th scope="col">Registro</th>
                    <th scope="col">Estado</th>
                    <th scope="col"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pagina.map((i) => {
                    const valor = valorCopInteraccion(i);
                    return (
                      <tr key={i.id}>
                        <td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{i.id}</td>
                        <td style={{ minWidth: 240 }}>
                          <Link to={`/interacciones/${i.id}`} className="row-link">{i.nombre}</Link>
                          <span className="cell-sub">{aliadoPorId.get(i.aliados[0]?.aliadoId)?.nombre}{i.aliados.length > 1 ? ` y ${i.aliados.length - 1} más` : ''}{valor > 0 ? ` · ${cop(valor, true)}` : ''}</span>
                        </td>
                        <td><abbr title={entidadPorId.get(i.entidadId)?.nombre} style={{ textDecoration: 'none' }}>{entidadPorId.get(i.entidadId)?.sigla}</abbr></td>
                        <td style={{ minWidth: 160 }}>{i.tipoAccion}<span className="cell-sub">{i.tipoColaboracion}</span></td>
                        <td style={{ whiteSpace: 'nowrap' }}>{fecha(i.fechaRegistro)}</td>
                        <td><FlujoChip flujo={i.flujo} /><span className="cell-sub">{i.estado}</span></td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <Link to={`/interacciones/${i.id}`} className="btn btn-ghost btn-sm btn-icon" aria-label={`Ver ${i.id}`} title="Ver detalle"><Icon name="eye" size={18} /></Link>
                          {puedeEditar(i, usuario) && (
                            <Link to={`/app/interacciones/${i.id}/editar`} className="btn btn-ghost btn-sm btn-icon" aria-label={`Editar ${i.id}`} title="Editar"><Icon name="edit" size={18} /></Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager page={page} total={ordenadas.length} size={size} onPage={setPage} onSize={setSize} />
          </>
        )}
      </ConFiltros>
    </>
  );
}
