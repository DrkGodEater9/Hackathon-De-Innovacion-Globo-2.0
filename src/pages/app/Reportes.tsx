import { useEffect, useMemo, useState } from 'react';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { BarList, Kpi, useToast } from '../../components/ui';
import { exportarExcel } from '../../lib/exportar';
import { facetar, useFiltrosURL } from '../../lib/facetas';
import { FACETAS_LISTADO } from '../../lib/filtrosInteracciones';
import { cop, fecha, num } from '../../lib/format';
import { porColaboracion, porEntidad, porPaisNombre, porSector, porTipoAccion, resumen } from '../../lib/stats';
import { useStore } from '../../state/store';

const PREDEFINIDOS = [
  { id: 'anual', titulo: 'Informe anual de cooperación internacional', desc: 'Interacciones aprobadas del año para el informe al Concejo de Bogotá.', desde: '2025-01-01', hasta: '2025-12-31' },
  { id: 'estrategia', titulo: 'Seguimiento Estrategia de Internacionalización', desc: 'Interacciones aprobadas desde 2024 (Estrategia 2024-2027).', desde: '2024-01-01', hasta: '2026-11-30' },
  { id: 'corte', titulo: 'Corte del año en curso', desc: 'Interacciones aprobadas de 2026 a la fecha de corte.', desde: '2026-01-01', hasta: '2026-11-30' },
];

export default function Reportes() {
  const items = useStore().interacciones;
  const { toast, node } = useToast();
  const f = useFiltrosURL(FACETAS_LISTADO.map((d) => d.id));
  const [desde, setDesde] = useState('2026-01-01');
  const [hasta, setHasta] = useState('2026-11-30');
  const [error, setError] = useState('');

  // Por defecto el reporte incluye solo interacciones aprobadas
  useEffect(() => { if (f.activos === 0) f.fijar('flujo', ['APROBADA']); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { resultado: sel, facetas } = useMemo(
    () => facetar(items, FACETAS_LISTADO, f.sel, (i) => i.fechaRegistro >= desde && i.fechaRegistro <= hasta),
    [items, f.sel, desde, hasta],
  );
  const r = useMemo(() => resumen(sel), [sel]);

  const crear = () => {
    if (!desde || !hasta) return setError('Indica la fecha de inicio y la fecha final.');
    if (hasta < desde) return setError('La fecha final no puede ser anterior a la fecha de inicio.');
    if (sel.length === 0) return setError('No hay interacciones con estos filtros.');
    setError('');
    exportarExcel(sel, `globo_reporte_${desde}_${hasta}`);
    toast(`Reporte generado con ${num(sel.length)} interacciones.`);
  };

  const rango = (
    <div className="stack" style={{ gap: 8 }}>
      <strong className="small">Periodo de registro</strong>
      <div className="field">
        <label htmlFor="desde" className="small">Desde</label>
        <input id="desde" type="date" className="input" value={desde} onChange={(e) => setDesde(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="hasta" className="small">Hasta</label>
        <input id="hasta" type="date" className="input" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} aria-invalid={hasta < desde} />
      </div>
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reportes</h1>
          <p className="muted" style={{ margin: 0 }}>Arma el reporte con los filtros de la izquierda, revisa el resumen y descárgalo con las columnas de la matriz de cooperación.</p>
        </div>
      </div>

      <section aria-labelledby="pre-title" style={{ marginBottom: 24 }}>
        <h2 id="pre-title" style={{ fontSize: '1.1rem' }}>Reportes frecuentes</h2>
        <div className="grid grid-3">
          {PREDEFINIDOS.map((p) => (
            <button key={p.id} className="card card-pad role-card" style={{ flexDirection: 'column', gap: 6 }} onClick={() => { setDesde(p.desde); setHasta(p.hasta); f.reemplazar({ flujo: ['APROBADA'] }); }}>
              <span className="feature"><span className="ico"><Icon name="report" /></span></span>
              <strong>{p.titulo}</strong>
              <span className="small muted">{p.desc}</span>
              <span className="small" style={{ color: 'var(--red-700)', fontWeight: 600 }}>{fecha(p.desde)} – {fecha(p.hasta)}</span>
            </button>
          ))}
        </div>
      </section>

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={sel.length} unidad="interacciones" encabezado={rango} texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Palabra en el nombre' }} />
      }>
        <div className="results-bar">
          <span className="count" aria-live="polite"><strong>{num(sel.length)}</strong> interacciones del {fecha(desde)} al {fecha(hasta)}</span>
          <button className="btn btn-primary" onClick={crear}><Icon name="download" size={18} /> Crear reporte Excel</button>
        </div>
        <FiltrosActivos facetas={facetas} onToggle={f.alternar} onClearAll={f.limpiar} />
        {error && <div className="notice notice-err" role="alert" style={{ marginBottom: 16 }}><Icon name="alert" />{error}</div>}
        <p className="small muted mt-0">Se descargará un archivo .csv (separado por «;») que Excel abre directamente.</p>

        <div className="kpis kpis-5" style={{ marginBottom: 16 }}>
          <Kpi label="Interacciones" value={r.total} icon="list" />
          <Kpi label="Aliados" value={r.aliados} icon="users" />
          <Kpi label="Países" value={r.paises} icon="globe" />
          <Kpi label="Con instrumento" value={r.instrumentos} icon="doc" />
          <Kpi label="Recursos" value={cop(r.recursos, true)} icon="handshake" foot="Millones de pesos (COP)" />
        </div>
        <div className="grid grid-2">
          <div className="card card-pad"><h3>Categoría</h3><BarList data={porTipoAccion(sel)} /></div>
          <div className="card card-pad"><h3>Tipo de interacción</h3><BarList data={porColaboracion(sel)} limit={10} /></div>
          <div className="card card-pad"><h3>Sector distrital</h3><BarList data={porSector(sel)} /></div>
          <div className="card card-pad"><h3>Entidades con más interacciones</h3><BarList data={porEntidad(sel)} limit={10} /></div>
          <div className="card card-pad"><h3>Países de los aliados</h3><BarList data={porPaisNombre(sel)} limit={10} /></div>
        </div>
      </ConFiltros>
      {node}
    </>
  );
}
