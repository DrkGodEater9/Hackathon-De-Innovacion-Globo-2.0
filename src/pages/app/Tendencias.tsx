import { useMemo, type ReactNode } from 'react';
import { ConFiltros, FiltrosActivos, PanelFiltros } from '../../components/Filtros';
import { Icon } from '../../components/Icon';
import { Bloque as BloqueBase, Tabla, type Col } from '../../components/Tablas';
import { BarList, ColumnChart, Kpi, useToast } from '../../components/ui';
import { HOY } from '../../data/radar';
import { facetar, useFiltrosURL } from '../../lib/facetas';
import { F } from '../../lib/filtrosInteracciones';
import { fecha, num } from '../../lib/format';
import { descarga } from '../../lib/analitica/rastreador';
import { copiarTexto } from '../../lib/portapapeles';
import { aCsv, anioTexto, calcular, matrizCsv, paisesDe, quienBaja, quienSube, resumenTexto, signo, type Cambio, type Etiqueta } from '../../lib/tendencias';
import { useStore } from '../../state/store';

const FACETAS = ['anio', 'pdd', 'region', 'sector', 'entidad'].map((k) => F[k]);

function EtiquetaChip({ e }: { e: Etiqueta | null }) {
  if (!e) return <span className="muted">—</span>;
  const cls = e === 'Sube' ? 'chip-ok' : e === 'Baja' ? 'chip-back' : 'chip-neutral';
  const simbolo = e === 'Sube' ? '▲' : e === 'Baja' ? '▼' : '■';
  return <span className={`chip ${cls}`}><span aria-hidden="true">{simbolo}</span> {e}</span>;
}

/** El pie de cada bloque de Tendencias: fuente, fecha de corte y aviso de datos sintéticos. */
function Bloque({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return <BloqueBase id={id} titulo={titulo} pie={`Fuente: GLOBO, interacciones aprobadas. Fecha de corte: ${fecha(HOY)}. Datos sintéticos de demostración.`}>{children}</BloqueBase>;
}

/** Muestra las primeras entidades y un «y N más» que se despliega con teclado (si no, las filas quedan altísimas). */
function ListaPlegable({ items, visibles = 3 }: { items: string[]; visibles?: number }) {
  const resto = items.slice(visibles);
  return (
    <>
      <ul className="lista-compacta">{items.slice(0, visibles).map((e) => <li key={e}>{e}</li>)}</ul>
      {resto.length > 0 && (
        <details className="lista-mas">
          <summary>y {resto.length} más</summary>
          <ul className="lista-compacta">{resto.map((e) => <li key={e}>{e}</li>)}</ul>
        </details>
      )}
    </>
  );
}

const colsCambio = (rotulo: string, y1: number, y2: number): Col<Cambio>[] => [
  { titulo: rotulo, valor: (c) => c.clave, csv: (c) => c.clave },
  { titulo: String(y1), valor: (c) => num(c.antes), csv: (c) => num(c.antes), num: true },
  { titulo: String(y2), valor: (c) => num(c.despues), csv: (c) => num(c.despues), num: true },
  { titulo: 'Cambio', valor: (c) => signo(c.delta), csv: (c) => signo(c.delta), num: true },
  { titulo: 'Variación', valor: (c) => c.pct ?? 'nuevo', csv: (c) => c.pct ?? 'nuevo', num: true },
  { titulo: 'Tendencia', valor: (c) => <EtiquetaChip e={c.etiqueta} />, csv: (c) => c.etiqueta },
];

function SubenBajan({ rotulo, plural, lista, y1, y2, sube, baja, onCopiar }: { rotulo: string; plural: string; lista: Cambio[]; y1: number | null; y2: number | null; sube: Cambio[]; baja: Cambio[]; onCopiar: (c: string) => void }) {
  if (!y1 || !y2) return <p className="muted">Para ver subidas y bajadas elige un periodo con al menos dos años consecutivos.</p>;
  const cols = colsCambio(rotulo, y1, y2);
  return (
    <div className="grid grid-2">
      <Tabla titulo={`${plural} que más suben (${y1} → ${y2})`} filas={sube} cols={cols} onCopiar={onCopiar} vacio={`Ninguno subió entre ${y1} y ${y2}.`} />
      <Tabla titulo={`${plural} que más bajan (${y1} → ${y2})`} filas={baja} cols={cols} onCopiar={onCopiar} vacio={`Ninguno bajó entre ${y1} y ${y2}.`} />
      <span className="sr-only">{lista.length} {plural.toLowerCase()} comparados.</span>
    </div>
  );
}

export default function Tendencias() {
  const { interacciones } = useStore();
  const { toast, node } = useToast();
  const f = useFiltrosURL(FACETAS.map((d) => d.id));
  const texto = f.texto.trim().toLowerCase();
  const { resultado: items, facetas } = useMemo(() => facetar(interacciones, FACETAS, f.sel, (i) => !texto || i.nombre.toLowerCase().includes(texto)), [interacciones, f.sel, texto]);
  // Las brechas no dependen del filtro de año: se calculan con los mismos filtros pero sin el de año.
  const itemsBrechas = useMemo(() => facetar(interacciones, FACETAS, { ...f.sel, anio: [] }, (i) => !texto || i.nombre.toLowerCase().includes(texto)).resultado, [interacciones, f.sel, texto]);
  const r = useMemo(() => calcular(items, HOY, undefined, itemsBrechas), [items, itemsBrechas]);

  const copiarCsv = async (csv: string) => { descarga('tendencias', 'csv'); const ok = await copiarTexto(csv); toast(ok ? 'CSV copiado (separado por «;»).' : 'No se pudo copiar: tu navegador no lo permitió.', !ok); };
  const filtrosTxt = facetas.flatMap((fc) => fc.opciones.filter((o) => o.sel).map((o) => `${fc.label}: ${o.label}`)).join(' · ');
  const copiarResumen = async () => { const ok = await copiarTexto(resumenTexto(r, filtrosTxt, fecha(HOY))); toast(ok ? 'Resumen copiado.' : 'No se pudo copiar: tu navegador no lo permitió.', !ok); };

  const conEstado = (e: string) => r.enProceso.porEstado[e] ?? 0;
  const maxCelda = Math.max(1, ...r.matriz.flatMap((m) => Object.values(m.celdas)));
  const nivel = (v: number) => (v === 0 ? 0 : Math.ceil((v / maxCelda) * 4));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tendencias y patrones</h1>
          <p className="muted" style={{ margin: 0 }}>Qué está cambiando, con quién se relaciona Bogotá y dónde hay brechas. Es un análisis descriptivo de las interacciones aprobadas: no hace pronósticos ni afirma causas.</p>
        </div>
        <button className="btn btn-primary" onClick={copiarResumen}><Icon name="doc" size={18} /> Copiar resumen</button>
      </div>

      <div className="notice notice-info" role="note" style={{ marginBottom: 16 }}>
        <Icon name="shield" />
        <span><strong>Vista interna para la Administración.</strong> Es un análisis de apoyo a la gestión, no una cifra oficial publicada. No compartir sin revisión de la Consejería. Los datos son sintéticos.</span>
      </div>

      <ConFiltros panel={
        <PanelFiltros facetas={facetas} onToggle={f.alternar} onClear={f.quitarFaceta} onClearAll={f.limpiar} activos={f.activos}
          total={items.length} unidad="interacciones" texto={{ valor: f.texto, set: f.setTexto, placeholder: 'Palabra en el nombre' }} />
      }>
        <FiltrosActivos facetas={facetas} onToggle={f.alternar} onClearAll={f.limpiar} />
        <p className="count" aria-live="polite" style={{ fontWeight: 600 }}>
          {num(r.aprobadas.length)} {r.aprobadas.length === 1 ? 'interacción aprobada analizada' : 'interacciones aprobadas analizadas'} · Excluidas por estar en proceso: {num(r.enProceso.total)}
          {' '}(diligenciamiento {num(conEstado('BORRADOR') + conEstado('DEVUELTA'))}, revisión CDRI {num(conEstado('REVISION_CDRI'))}, revisión Admin {num(conEstado('REVISION_ADMIN'))})
        </p>

        <div className="kpis kpis-5" style={{ marginBottom: 8 }}>
          <Kpi label="Aprobadas analizadas" value={r.aprobadas.length} icon="checkCircle" />
          <Kpi label="En proceso (excluidas)" value={r.enProceso.total} icon="hourglass" />
          <Kpi label="Aliados distintos" value={r.aliados.length} icon="users" />
          <Kpi label="Países de aliados" value={new Set(r.aprobadas.flatMap(paisesDe)).size} icon="globe" />
          <Kpi label="Año más reciente" value={anioTexto(r.anioReciente)} icon="clock" />
        </div>

        <p className="small muted" style={{ marginTop: 0, marginBottom: 16 }}>
          «Aliados distintos» y «Países de aliados» se cuentan sobre los años que elijas. En los datos sintéticos todos los aliados y países del catálogo aparecen en cada año, por eso estas dos cifras no cambian al filtrar por año.
        </p>

        <div className="stack" style={{ gap: 16 }}>
          <section className="card card-pad" aria-labelledby="th-hallazgos" style={{ borderLeft: '4px solid var(--red-700)' }}>
            <h2 id="th-hallazgos" style={{ fontSize: '1.15rem', marginTop: 0 }}>Hallazgos</h2>
            <ul style={{ paddingLeft: 20, margin: '0 0 8px' }}>{r.hallazgos.map((h) => <li key={h} style={{ margin: '6px 0' }}>{h}</li>)}</ul>
            <p className="small muted" style={{ margin: 0 }}>Frases generadas con reglas fijas a partir de los números de abajo. Con menos de 3 registros no se concluye nada. La frase de brechas no cambia con el filtro de año. Fuente: GLOBO, interacciones aprobadas. Fecha de corte: {fecha(HOY)}.</p>
          </section>

          <Bloque id="tb-anio" titulo="a) Tendencias por año">
            {r.anios.length ? (
              <>
                <div style={{ maxWidth: 560 }}><ColumnChart label="Interacciones aprobadas por año" data={r.porAnio.map((x) => [String(x.anio), x.total])} /></div>
                <Tabla titulo="Año a año" filas={r.porAnio} onCopiar={copiarCsv} cols={[
                  { titulo: 'Año', valor: (x) => x.anio, csv: (x) => x.anio },
                  { titulo: 'Interacciones aprobadas', valor: (x) => num(x.total), csv: (x) => num(x.total), num: true },
                  { titulo: 'Variación vs. año anterior', valor: (x) => x.variacion ?? '—', csv: (x) => x.variacion ?? '', num: true },
                  { titulo: 'Tendencia', valor: (x) => <EtiquetaChip e={x.etiqueta} />, csv: (x) => x.etiqueta ?? '' },
                ]} />
                <p className="small muted">Regla de la etiqueta: «Estable» si el cambio es menor al 10 %; si no, «Sube» o «Baja». Con pocas interacciones, un solo registro mueve mucho el porcentaje.</p>
                <h3 style={{ fontSize: '1rem' }}>Objetivos del Plan de Desarrollo</h3>
                <SubenBajan rotulo="Objetivo" plural="Objetivos" lista={r.temas} y1={r.y1} y2={r.y2} sube={quienSube(r.temas)} baja={quienBaja(r.temas)} onCopiar={copiarCsv} />
                <h3 style={{ fontSize: '1rem' }}>Países de los aliados</h3>
                <SubenBajan rotulo="País" plural="Países" lista={r.paises} y1={r.y1} y2={r.y2} sube={quienSube(r.paises)} baja={quienBaja(r.paises)} onCopiar={copiarCsv} />
              </>
            ) : <p className="muted">Sin interacciones aprobadas con estos filtros.</p>}
          </Bloque>

          <Bloque id="tb-patrones" titulo="b) Patrones de relacionamiento">
            <h3 style={{ fontSize: '1rem' }}>Objetivo del Plan × región del aliado</h3>
            {r.matriz.length ? (
              <>
                <div className="table-wrap" tabIndex={0} role="region" aria-label="Matriz de objetivo por región">
                  <table className="table heat-table">
                    <caption className="sr-only">Interacciones aprobadas por objetivo del Plan y región del aliado</caption>
                    <thead><tr><th scope="col">Objetivo</th>{r.regiones.map((g) => <th key={g} scope="col" className="num">{g}</th>)}<th scope="col" className="num">Total</th></tr></thead>
                    <tbody>{r.matriz.map((m) => (
                      <tr key={m.tema}>
                        <th scope="row">{m.tema}</th>
                        {r.regiones.map((g) => <td key={g} className={`num heat heat-${nivel(m.celdas[g])}`} title={`${m.tema} · ${g}: ${m.celdas[g]}`}><strong>{m.celdas[g]}</strong></td>)}
                        <td className="num"><strong>{m.total}</strong></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <p className="small muted">El número de cada celda es el dato exacto; el sombreado y el grosor del borde crecen con la cantidad (0 = sin interacciones), así se entiende también sin colores. Una interacción con aliados de varias regiones cuenta una vez en cada una; la columna Total cuenta cada interacción una sola vez.</p>
                <button className="btn btn-secondary btn-sm" onClick={() => copiarCsv(aCsv(matrizCsv(r)))}><Icon name="doc" size={16} /> Copiar CSV de esta tabla</button>
              </>
            ) : <p className="muted">Sin datos con estos filtros.</p>}
            <div style={{ marginTop: 16 }}>
              <Tabla titulo="Pares objetivo–país más frecuentes" filas={r.pares} onCopiar={copiarCsv} cols={[
                { titulo: 'Objetivo', valor: (x) => x.tema, csv: (x) => x.tema }, { titulo: 'País', valor: (x) => x.pais, csv: (x) => x.pais }, { titulo: 'Interacciones', valor: (x) => num(x.n), csv: (x) => num(x.n), num: true }]} />
              <Tabla titulo="Tipos de interacción más usados por objetivo" filas={r.tiposPorTema} onCopiar={copiarCsv} cols={[
                { titulo: 'Objetivo', valor: (x) => x.tema, csv: (x) => x.tema }, { titulo: 'Más usado', valor: (x) => x.primero, csv: (x) => x.primero }, { titulo: 'Segundo', valor: (x) => x.segundo, csv: (x) => x.segundo }]} />
            </div>
          </Bloque>

          <Bloque id="tb-actores" titulo="c) Actores estratégicos">
            <Tabla titulo="Aliados más recurrentes" filas={r.aliados.slice(0, 8)} onCopiar={copiarCsv} cols={[
              { titulo: 'Aliado', valor: (x) => x.nombre, csv: (x) => x.nombre }, { titulo: 'Interacciones', valor: (x) => num(x.n), csv: (x) => num(x.n), num: true },
              { titulo: 'Entidades distintas', valor: (x) => x.entidades.length, csv: (x) => num(x.entidades.length), num: true }, { titulo: 'Años activos', valor: (x) => x.anios.join(', '), csv: (x) => x.anios.join(', ') }]} />
            <h3 style={{ fontSize: '1rem' }}>Entidades del Distrito más activas</h3>
            <BarList data={r.entidades} completo />
            <details className="alt"><summary>Ver datos como tabla</summary><div className="table-wrap"><table className="table"><caption className="sr-only">Entidades más activas</caption><thead><tr><th scope="col">Entidad</th><th scope="col" className="num">Interacciones</th></tr></thead><tbody>{r.entidades.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td className="num">{num(v)}</td></tr>)}</tbody></table></div></details>
            <div style={{ marginTop: 16 }}>
              <Tabla titulo="Aliados que conectan a varias entidades (puentes)" filas={r.puentes.slice(0, 6)} onCopiar={copiarCsv} vacio="Ningún aliado aparece con dos o más entidades en estos filtros." cols={[
                { titulo: 'Aliado', valor: (x) => x.nombre, csv: (x) => x.nombre, ancho: 190 }, { titulo: 'Entidades distintas', valor: (x) => x.entidades.length, csv: (x) => num(x.entidades.length), num: true },
                { titulo: 'Entidades', valor: (x) => <ListaPlegable items={x.entidades} />, csv: (x) => x.entidades.join('; '), ancho: 380 }]} />
            </div>
          </Bloque>

          <Bloque id="tb-brechas" titulo="d) Brechas">
            <p className="small muted">Las brechas ignoran el filtro de año: miran el año más reciente ({anioTexto(r.anioBrechas)}) y todos los instrumentos aprobados. Sí aplican el objetivo, la región, el sector, la entidad y la búsqueda por texto.</p>
            <Tabla titulo={`Programas del Plan sin interacciones aprobadas en ${anioTexto(r.anioBrechas)}`} filas={r.programasSinActividad.slice(0, 12)} onCopiar={copiarCsv} vacio="Todos los programas tuvieron al menos una interacción aprobada." cols={[
              { titulo: 'Programa', valor: (x) => x.programa, csv: (x) => x.programa }, { titulo: 'Objetivo', valor: (x) => x.objetivo, csv: (x) => x.objetivo }]} />
            {r.programasSinActividad.length > 12 && <p className="small muted">Se muestran 12 de {r.programasSinActividad.length} programas.</p>}
            <Tabla titulo="Países con aliados pero sin instrumento firmado" filas={r.paisesSinInstrumento.slice(0, 15)} onCopiar={copiarCsv} cols={[
              { titulo: 'País', valor: (x) => x.pais, csv: (x) => x.pais }, { titulo: 'Interacciones aprobadas', valor: (x) => num(x.n), csv: (x) => num(x.n), num: true }, { titulo: 'Situación', valor: (x) => x.situacion, csv: (x) => x.situacion }]} />
            <Tabla titulo={`Instrumentos sin firmar y su antigüedad (los 10 más antiguos de ${num(r.totalInstrumentosSinFirmar)})`} filas={r.instrumentosSinFirmar} onCopiar={copiarCsv} vacio="No hay instrumentos sin firmar con estos filtros." cols={[
              { titulo: 'Código', valor: (x) => x.id, csv: (x) => x.id }, { titulo: 'Interacción', valor: (x) => <>{x.nombre}<span className="cell-sub">{x.entidad} · {x.paises}</span></>, csv: (x) => x.nombre },
              { titulo: 'Registrada en', valor: (x) => x.anio, csv: (x) => x.anio, num: true }, { titulo: 'Antigüedad', valor: (x) => x.antiguedad, csv: (x) => x.antiguedad }, { titulo: 'Formalización', valor: (x) => x.formalizacion, csv: (x) => x.formalizacion }]} />
          </Bloque>

          <Bloque id="tb-opo" titulo="e) Oportunidades cruzadas">
            <p className="small muted">Se cruzan las ofertas del Boletín que no han cerrado con los aliados, países y temas que ya tiene GLOBO. Puntaje = 3 por cada interacción con el aliado oferente + las de aliados del mismo país + las del tema. Es una coincidencia descriptiva, no una recomendación.</p>
            <Tabla titulo="Tres mejores coincidencias" filas={r.oportunidades} onCopiar={copiarCsv} vacio="No hay ofertas abiertas que coincidan con estos filtros." cols={[
              { titulo: 'Oferta', valor: (x) => <a href={x.oferta.u} target="_blank" rel="noreferrer">{x.oferta.n}<span className="sr-only"> (abre en una pestaña nueva)</span></a>, csv: (x) => x.oferta.n, ancho: 220 },
              { titulo: 'Cierra', valor: (x) => fecha(x.oferta.f), csv: (x) => x.oferta.f }, { titulo: 'Por qué coincide', valor: (x) => x.razon, csv: (x) => x.razon, ancho: 360 }]} />
          </Bloque>
        </div>
      </ConFiltros>
      {node}
    </>
  );
}
