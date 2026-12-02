import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../../components/Icon';
import { MapaCalor } from '../../components/MapaCalor';
import { Bloque as BloqueBase, Tabla } from '../../components/Tablas';
import { BarList, ColumnChart, Kpi, useToast } from '../../components/ui';
import { INDICES } from '../../data/indices';
import {
  busquedasFrecuentes, busquedasSinResultado, elementosMasClicados, embudo, entre, filtrosMasUsados, mapaCalor, paginasMasVistas, resumen, rutasConClics,
  serieVisitas, sesionesPorDispositivo, sesionesPorOrigen, usoAsistente,
} from '../../lib/analitica/agregar';
import { generarEventosDemo, FIN_DEMO } from '../../lib/analitica/demo';
import { calcularIndicadores, LINEA_BASE } from '../../lib/analitica/indicadores';
import { almacenLocal } from '../../lib/analitica/rastreador';
import { F } from '../../lib/filtrosInteracciones';
import { resumenApertura } from '../../lib/datosAbiertos';
import { fecha, num } from '../../lib/format';
import { copiarTexto } from '../../lib/portapapeles';
import { listarRegistros } from '../../lib/registro';

type Fuente = 'demo' | 'real';

// El pie de cada bloque viaja por contexto: así `Bloque` es un componente estable (si se definiera dentro de la página se volvería a montar en
// cada cambio y los controles de adentro perderían el foco).
const PieContext = createContext('');
function Bloque(p: { id: string; titulo: string; children: ReactNode }) {
  return <BloqueBase {...p} pie={useContext(PieContext)} />;
}
const aMs = (iso: string, finDelDia = false) => new Date(`${iso}T${finDelDia ? '23:59:59' : '00:00:00'}Z`).getTime();
const aIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const etiquetaPeriodo = (clave: string) => {
  const [a, m, d] = clave.split('-').map(Number);
  return d ? `${d} ${MESES[m - 1]}` : `${MESES[m - 1]} ${a}`;
};
const porcentaje = (n: number, total: number) => (total ? `${(Math.round((n / total) * 1000) / 10).toLocaleString('es-CO')} %` : '—');
const etiquetaFaceta = (id: string) => F[id]?.label ?? id;
const NOMBRE_ORIGEN: Record<string, string> = { directo: 'Directo (sin referente)', interno: 'Interno (desde GLOBO)', externo: 'Externo (otro sitio)' };

export default function Uso() {
  const { toast, node } = useToast();
  const [fuente, setFuente] = useState<Fuente>('demo');
  const hoyFuente = fuente === 'demo' ? FIN_DEMO : Date.now();
  const [desde, setDesde] = useState(aIso(FIN_DEMO - 89 * 864e5));
  const [hasta, setHasta] = useState(aIso(FIN_DEMO));
  const [pantalla, setPantalla] = useState('/');

  const cambiarFuente = (f: Fuente) => {
    setFuente(f);
    const fin = f === 'demo' ? FIN_DEMO : Date.now();
    setDesde(aIso(fin - 89 * 864e5));
    setHasta(aIso(fin));
  };
  const rangoValido = !!desde && !!hasta && desde <= hasta;
  const ms = rangoValido ? { d: aMs(desde), h: aMs(hasta, true) } : { d: 0, h: 0 };

  const todos = useMemo(() => (fuente === 'demo' ? generarEventosDemo() : almacenLocal.consultar()), [fuente]);
  const ev = useMemo(() => (rangoValido ? entre(todos, ms.d, ms.h) : []), [todos, rangoValido, ms.d, ms.h]);
  const r = useMemo(() => resumen(ev), [ev]);
  const serie = useMemo(() => serieVisitas(ev, ms.d, ms.h), [ev, ms.d, ms.h]);
  const paginas = useMemo(() => paginasMasVistas(ev, 8), [ev]);
  const busquedas = useMemo(() => busquedasFrecuentes(ev, 8), [ev]);
  const sinResultado = useMemo(() => busquedasSinResultado(ev, 8), [ev]);
  const filtros = useMemo(() => filtrosMasUsados(ev, 8), [ev]);
  const emb = useMemo(() => embudo(ev), [ev]);
  const asistente = useMemo(() => usoAsistente(ev), [ev]);
  const dispositivos = useMemo(() => sesionesPorDispositivo(ev), [ev]);
  const origenes = useMemo(() => sesionesPorOrigen(ev), [ev]);
  const rutasClic = useMemo(() => rutasConClics(ev), [ev]);
  const rutaMapa = rutasClic.some(([x]) => x === pantalla) ? pantalla : rutasClic[0]?.[0] ?? pantalla;
  const calor = useMemo(() => mapaCalor(ev, rutaMapa), [ev, rutaMapa]);
  const clicados = useMemo(() => elementosMasClicados(ev.filter((e) => e.ruta === rutaMapa), 8), [ev, rutaMapa]);

  // Registrados: con datos de demostración, los eventos de registro sintéticos; con la fuente real, quienes se registraron en este navegador.
  const registrados = fuente === 'real' ? listarRegistros().length : ev.filter((e) => e.tipo === 'registro').length;
  const indicadores = useMemo(() => calcularIndicadores({
    indicadoresPublicados: INDICES.length + 5, consultas: r.consultas, diasMedidos: rangoValido ? Math.round((ms.h - ms.d) / 864e5) : 0, hayMediciones: todos.length > 0,
    apertura: (({ abiertos, noReservados }) => ({ abiertos, noReservados }))(resumenApertura()), registrados, recurrentes: r.recurrentes, reportes: ev.filter((e) => e.tipo === 'descarga' && String(e.datos.recurso).startsWith('reporte')).length, fuente,
  }), [r, ev, todos.length, registrados, fuente, rangoValido, ms.d, ms.h]);

  const etiquetaFuente = fuente === 'demo' ? 'Datos de demostración (sintéticos, no son mediciones reales)' : 'Medición real de este navegador (solo si aceptaste «Solo medición»)';
  const pie = `Fuente: medición propia de GLOBO, sin datos personales. ${etiquetaFuente}. Periodo: ${rangoValido ? `${fecha(desde)} a ${fecha(hasta)}` : '—'}. Fecha de corte: ${fecha(aIso(hoyFuente))}.`;
  const copiarCsv = async (csv: string) => { const ok = await copiarTexto(csv); toast(ok ? 'CSV copiado (separado por «;»).' : 'No se pudo copiar: tu navegador no lo permitió.', !ok); };
  const copiarResumen = async () => {
    const texto = [
      'Uso de la plataforma · GLOBO (vista interna: no compartir sin revisión de la Consejería)', etiquetaFuente, `Periodo: ${rangoValido ? `${desde} a ${hasta}` : '—'}`,
      `Visitas: ${num(r.visitas)} · Sesiones: ${num(r.sesiones)} · Visitantes recurrentes: ${num(r.recurrentes)} de ${num(r.visitantes)} · Consultas: ${num(r.consultas)}`,
      `Embudo: portada ${num(emb.portada)} → consulta ${num(emb.consulta)} → descarga o contacto ${num(emb.accion)}`,
      `Asistente: ${num(asistente.preguntas)} preguntas, ${asistente.porcentajeSinEntender.toLocaleString('es-CO')} % sin entender`, '', 'Indicadores de éxito:',
      ...indicadores.map((i) => `- ${i.titulo}: ${i.valor} (línea base: ${i.lineaBase}; meta: ${i.meta})${i.estado === 'sin medición' ? ` — falta: ${i.faltante}` : ''}`),
    ].join('\n');
    const ok = await copiarTexto(texto);
    toast(ok ? 'Resumen copiado.' : 'No se pudo copiar: tu navegador no lo permitió.', !ok);
  };

  const sinDatos = rangoValido && ev.length === 0;

  return (
    <PieContext.Provider value={pie}>
      <div className="page-head">
        <div>
          <h1>Uso de la plataforma</h1>
          <p className="muted" style={{ margin: 0 }}>Cómo se usa GLOBO: visitas, búsquedas, descargas y asistente, con los cinco indicadores de éxito del reto.</p>
        </div>
        <button className="btn btn-primary" onClick={copiarResumen}><Icon name="doc" size={18} /> Copiar resumen</button>
      </div>

      <div className="notice notice-info" role="note" style={{ marginBottom: 16 }}>
        <Icon name="shield" />
        <span>
          <strong>Vista interna para la Administración.</strong> Se mide con una herramienta propia, sin enviar datos a terceros y solo si la persona acepta «Solo medición»:
          páginas vistas (sin parámetros), búsquedas (truncadas y sin correos ni números largos), filtros, descargas, clics en elementos marcados, uso del asistente,
          inicios de sesión y acciones de gestión. No se guarda IP, documento ni lo que se escribe en los formularios. Los datos se conservan 12 meses.
        </span>
      </div>

      <section className="card card-pad" aria-labelledby="uso-filtros" style={{ marginBottom: 16 }}>
        <h2 id="uso-filtros" className="sr-only">Fuente de los datos y periodo</h2>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="small" style={{ fontWeight: 600, padding: 0 }}>Fuente de los datos</legend>
          <div className="row" style={{ gap: 16, marginTop: 6 }}>
            <label className="check"><input type="radio" name="fuente" checked={fuente === 'demo'} onChange={() => cambiarFuente('demo')} /> Datos de demostración</label>
            <label className="check"><input type="radio" name="fuente" checked={fuente === 'real'} onChange={() => cambiarFuente('real')} /> Medición real de este navegador</label>
          </div>
        </fieldset>
        <div className="row" style={{ gap: 16, marginTop: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="field"><label htmlFor="uso-desde">Desde</label><input id="uso-desde" type="date" className="input" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} aria-invalid={!rangoValido} aria-describedby={!rangoValido ? 'uso-rango-err' : undefined} /></div>
          <div className="field"><label htmlFor="uso-hasta">Hasta</label><input id="uso-hasta" type="date" className="input" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} aria-invalid={!rangoValido} aria-describedby={!rangoValido ? 'uso-rango-err' : undefined} /></div>
        </div>
        {!rangoValido && <p className="error" id="uso-rango-err" role="alert" style={{ marginBottom: 0 }}><Icon name="alert" size={14} /> La fecha inicial no puede ser posterior a la final, y las dos son obligatorias.</p>}
        {fuente === 'demo' && <div className="notice notice-warn" role="note" style={{ marginTop: 12 }}><Icon name="alert" /><span><strong>Datos de demostración:</strong> son eventos sintéticos generados de forma determinista para mostrar cómo se vería la vista. No corresponden a visitas reales.</span></div>}
        {sinDatos && fuente === 'real' && <div className="notice notice-info" role="status" style={{ marginTop: 12 }}><Icon name="info" /><span>Todavía no hay mediciones reales en este navegador en ese periodo. Se guardan solo si aceptas «Solo medición» y navegas por el sitio.</span></div>}
      </section>

      <p className="count" aria-live="polite" style={{ fontWeight: 600 }}>{num(r.visitas)} visitas · {num(r.sesiones)} sesiones · {num(r.consultas)} consultas · {etiquetaFuente}</p>
      <div className="kpis" style={{ marginBottom: 16 }}>
        <Kpi label="Visitas (páginas vistas)" value={r.visitas} icon="eye" />
        <Kpi label="Sesiones" value={r.sesiones} icon="clock" />
        <Kpi label="Visitantes recurrentes" value={r.recurrentes} icon="users" foot={`de ${num(r.visitantes)} visitantes (volvieron otro día)`} />
        <Kpi label="Consultas" value={r.consultas} icon="search" foot="Búsquedas, preguntas al asistente y filtros" />
        <Kpi label="Descargas" value={r.descargas} icon="download" />
      </div>

      <div className="stack" style={{ gap: 16 }}>
        <Bloque id="uso-resumen" titulo="a) Visitas en el tiempo">
          {serie.datos.length ? (
            <>
              <div style={{ maxWidth: 760, overflowX: 'auto' }}><ColumnChart label={`Visitas por ${serie.escala === 'dia' ? 'día' : serie.escala === 'semana' ? 'semana' : 'mes'}`} unit="visitas" data={serie.datos.map(([k, v]) => [etiquetaPeriodo(k), v])} /></div>
              <Tabla titulo={`Visitas por ${serie.escala === 'dia' ? 'día' : serie.escala === 'semana' ? 'semana (desde el lunes)' : 'mes'}`} filas={serie.datos} onCopiar={copiarCsv} cols={[
                { titulo: serie.escala === 'mes' ? 'Mes' : serie.escala === 'semana' ? 'Semana desde' : 'Día', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Visitas', valor: ([, v]) => num(v), csv: ([, v]) => num(v), num: true }]} />
            </>
          ) : <p className="muted">Sin visitas en el periodo.</p>}
        </Bloque>

        <Bloque id="uso-calor" titulo="b) Mapa de calor de clics por pantalla">
          <div className="field" style={{ maxWidth: 360 }}>
            <label htmlFor="uso-pantalla">Pantalla</label>
            <select id="uso-pantalla" className="select" value={rutaMapa} onChange={(e) => setPantalla(e.target.value)} disabled={!rutasClic.length}>
              {rutasClic.length ? rutasClic.map(([ruta, n]) => <option key={ruta} value={ruta}>{ruta} ({num(n)} clics)</option>) : <option>Sin clics en el periodo</option>}
            </select>
          </div>
          <MapaCalor datos={calor} />
          <Tabla titulo={`Elementos más clicados en ${rutaMapa}`} filas={clicados} onCopiar={copiarCsv} vacio="Sin clics en elementos marcados con data-track en esta pantalla." cols={[
            { titulo: 'Elemento (data-track)', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Clics', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
        </Bloque>

        <Bloque id="uso-contenido" titulo="c) Páginas, búsquedas y filtros">
          <h3 style={{ fontSize: '1rem' }}>Páginas más vistas</h3>
          <BarList data={paginas} unit="visitas" />
          <Tabla titulo="Páginas más vistas" filas={paginas} onCopiar={copiarCsv} cols={[{ titulo: 'Página', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Visitas', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
          <div className="grid grid-2">
            <Tabla titulo="Búsquedas más frecuentes" filas={busquedas} onCopiar={copiarCsv} vacio="Sin búsquedas en el periodo." cols={[{ titulo: 'Búsqueda (anonimizada)', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Veces', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
            <Tabla titulo="Búsquedas sin resultado" filas={sinResultado} onCopiar={copiarCsv} vacio="Todas las búsquedas tuvieron resultado." cols={[{ titulo: 'Búsqueda (anonimizada)', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Veces', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
          </div>
          <Tabla titulo="Filtros más usados" filas={filtros} onCopiar={copiarCsv} vacio="Sin filtros usados en el periodo." cols={[{ titulo: 'Filtro', valor: ([k]) => etiquetaFaceta(k), csv: ([k]) => etiquetaFaceta(k) }, { titulo: 'Veces', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
        </Bloque>

        <Bloque id="uso-embudo" titulo="d) Embudo: portada → consulta → descarga o contacto">
          <p className="small muted">Se cuenta por sesión: entró por la portada, hizo una consulta (o abrió una página de consulta) y descargó datos, dejó una sugerencia o se registró.</p>
          <Tabla titulo="Embudo de sesiones" filas={[{ paso: 'Portada', n: emb.portada, p: porcentaje(emb.portada, emb.portada) }, { paso: 'Consulta', n: emb.consulta, p: porcentaje(emb.consulta, emb.portada) }, { paso: 'Descarga o contacto', n: emb.accion, p: porcentaje(emb.accion, emb.portada) }]}
            onCopiar={copiarCsv} cols={[{ titulo: 'Paso', valor: (x) => x.paso, csv: (x) => x.paso }, { titulo: 'Sesiones', valor: (x) => num(x.n), csv: (x) => num(x.n), num: true }, { titulo: 'Sobre la portada', valor: (x) => x.p, csv: (x) => x.p, num: true }]} />
        </Bloque>

        <Bloque id="uso-asistente" titulo="e) Uso del asistente">
          <div className="kpis" style={{ marginBottom: 12 }}>
            <Kpi label="Preguntas" value={asistente.preguntas} icon="chat" />
            <Kpi label="«No entendí»" value={`${asistente.porcentajeSinEntender.toLocaleString('es-CO')} %`} foot={`${num(asistente.sinEntender)} preguntas sin respuesta útil`} icon="alert" />
          </div>
          <div className="grid grid-2">
            <Tabla titulo="Regiones más pedidas" filas={asistente.regiones} onCopiar={copiarCsv} vacio="Sin regiones pedidas." cols={[{ titulo: 'Región', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Preguntas', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
            <Tabla titulo="Temas (sectores) más pedidos" filas={asistente.temas} onCopiar={copiarCsv} vacio="Sin temas pedidos." cols={[{ titulo: 'Tema', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Preguntas', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
          </div>
          <Tabla titulo="Preguntas más frecuentes (anonimizadas)" filas={asistente.frecuentes} onCopiar={copiarCsv} vacio="Sin preguntas." cols={[{ titulo: 'Pregunta', valor: ([k]) => k, csv: ([k]) => k }, { titulo: 'Veces', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }]} />
        </Bloque>

        <Bloque id="uso-dispositivo" titulo="f) Dispositivo y origen">
          <div className="grid grid-2">
            <Tabla titulo="Sesiones por dispositivo" filas={dispositivos} onCopiar={copiarCsv} cols={[{ titulo: 'Dispositivo', valor: ([k]) => (k === 'celular' ? 'Celular' : 'Escritorio'), csv: ([k]) => k }, { titulo: 'Sesiones', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }, { titulo: 'Porcentaje', valor: ([, n]) => porcentaje(n, r.sesiones), csv: ([, n]) => porcentaje(n, r.sesiones), num: true }]} />
            <Tabla titulo="Sesiones por origen" filas={origenes} onCopiar={copiarCsv} cols={[{ titulo: 'Origen', valor: ([k]) => NOMBRE_ORIGEN[k], csv: ([k]) => k }, { titulo: 'Sesiones', valor: ([, n]) => num(n), csv: ([, n]) => num(n), num: true }, { titulo: 'Porcentaje', valor: ([, n]) => porcentaje(n, r.sesiones), csv: ([, n]) => porcentaje(n, r.sesiones), num: true }]} />
          </div>
        </Bloque>

        <Bloque id="uso-indicadores" titulo="g) Indicadores de éxito del reto">
          <p className="small muted">
            Línea base del sistema: {num(LINEA_BASE.relacionamientos)} relacionamientos, {num(LINEA_BASE.aliados)} aliados, {num(LINEA_BASE.instrumentos)} instrumentos, {num(LINEA_BASE.entidades)} entidades y uso externo cero.
            Las metas son propuestas para validar con la Consejería. Si un indicador no se puede medir todavía, aparece como «Sin medición» y se explica qué falta.
          </p>
          <Tabla titulo="Indicadores de éxito" filas={indicadores} onCopiar={copiarCsv} cols={[
            { titulo: 'Indicador', ancho: 220, valor: (i) => <><strong>{i.id}. {i.titulo}</strong><span className="cell-sub">{i.definicion}</span></>, csv: (i) => `${i.id}. ${i.titulo}` },
            { titulo: 'Línea base', ancho: 160, valor: (i) => i.lineaBase, csv: (i) => i.lineaBase },
            { titulo: 'Meta (propuesta)', ancho: 130, valor: (i) => i.meta, csv: (i) => i.meta },
            { titulo: 'Valor actual', ancho: 220, valor: (i) => (
              <>
                <span className={`chip ${i.estado === 'medido' ? 'chip-ok' : 'chip-neutral'}`}>{i.estado === 'medido' ? 'Medido' : 'Sin medición'}</span>{' '}
                <strong>{i.estado === 'medido' ? i.valor : ''}</strong>
                {i.faltante && <span className="cell-sub"><strong>Qué falta:</strong> {i.faltante}</span>}
                {i.nota && <span className="cell-sub">{i.nota}</span>}
              </>
            ), csv: (i) => i.valor },
          ]} />
        </Bloque>
      </div>
      {node}
    </PieContext.Provider>
  );
}
