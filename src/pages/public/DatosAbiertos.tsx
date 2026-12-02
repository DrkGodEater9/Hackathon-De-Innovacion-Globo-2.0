import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Kpi, useToast } from '../../components/ui';
import { especificacionOpenApi, BASE, LIMITE_DEFECTO, POR_PAGINA_DEFECTO, POR_PAGINA_MAX } from '../../lib/apiPublica';
import { descarga } from '../../lib/analitica/rastreador';
import { aCsvAbierto, aJson, CONJUNTOS, FECHA_CORTE, filasDe, FILTROS, LICENCIA, NO_PUBLICADOS, resumenApertura, type Conjunto } from '../../lib/datosAbiertos';
import { descargarArchivo } from '../../lib/descarga';
import { fecha, num } from '../../lib/format';
import { copiarTexto } from '../../lib/portapapeles';
import { useStore } from '../../state/store';

const ERRORES: [string, string, string][] = [
  ['400', 'parametro_desconocido', 'Un parámetro de la consulta no existe.'],
  ['400', 'filtro_no_soportado', 'El conjunto no se puede filtrar por ese parámetro (el detalle lista los que sí acepta).'],
  ['400', 'valor_invalido', 'Un valor no es válido: año que no es de 4 cifras, región o país desconocido, página fuera de rango, por_pagina mayor al máximo.'],
  ['404', 'no_encontrado', 'La ruta o el conjunto no existen (el detalle lista los conjuntos disponibles).'],
  ['405', 'metodo_no_permitido', 'La API es de solo lectura: solo acepta GET, HEAD y OPTIONS.'],
  ['429', 'demasiadas_peticiones', 'Superaste el límite de uso. El encabezado Retry-After dice cuántos segundos esperar.'],
];

function Codigo({ texto, etiqueta, onCopiar }: { texto: string; etiqueta: string; onCopiar: (t: string) => void }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <pre className="codigo" tabIndex={0} aria-label={etiqueta}><code>{texto}</code></pre>
      <button type="button" className="btn btn-secondary btn-sm" data-track="copiar-api" onClick={() => onCopiar(texto)}><Icon name="doc" size={16} /> Copiar {etiqueta.toLowerCase()}</button>
    </div>
  );
}

export default function DatosAbiertos() {
  const { interacciones } = useStore();
  const { toast, node } = useToast();
  const apertura = useMemo(() => resumenApertura(), []);
  const filas = useMemo(() => new Map(CONJUNTOS.map((c) => [c.id, c.filas({ interacciones }).length])), [interacciones]);
  const origen = typeof window !== 'undefined' ? window.location.origin : 'https://globo.example';
  const base = `${origen}${BASE}`;
  const especificacion = useMemo(() => JSON.stringify(especificacionOpenApi(base), null, 2), [base]);

  const bajar = (c: Conjunto, formato: 'csv' | 'json') => {
    const datos = filasDe(c, { interacciones });
    const ok = descargarArchivo(`globo_${c.id}_${FECHA_CORTE}.${formato}`, formato === 'csv' ? aCsvAbierto(c, datos) : aJson(c, datos), formato === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8');
    if (ok) descarga(`datos_abiertos_${c.id}`, formato);
    toast(ok ? `Descarga lista: ${num(datos.length)} filas en ${formato.toUpperCase()}.` : 'No se pudo generar la descarga en este navegador.', !ok);
  };
  const copiar = async (texto: string) => { const ok = await copiarTexto(texto); toast(ok ? 'Copiado.' : 'No se pudo copiar: tu navegador no lo permitió.', !ok); };
  const curl = `curl "${base}/interacciones?anio=2025&region=Asia&por_pagina=5"`;
  const curlCsv = `curl -o aliados.csv "${base}/aliados?formato=csv&por_pagina=100"`;
  const js = `const respuesta = await fetch("${base}/interacciones?anio=2025&region=Asia&por_pagina=5");\nif (!respuesta.ok) throw new Error((await respuesta.json()).error.mensaje);\nconst { datos, paginacion } = await respuesta.json();\nconsole.log(paginacion.total, datos[0].nombre);`;

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 24 }}>
      <nav className="breadcrumb" aria-label="Ruta de navegación"><Link to="/">Inicio</Link> / Datos abiertos</nav>
      <div className="page-head">
        <div>
          <h1>Datos abiertos y API pública</h1>
          <p className="muted" style={{ margin: 0, maxWidth: '70ch' }}>
            Los conjuntos de datos no reservados de GLOBO, para descargar en formatos abiertos o consultar por una API de solo lectura. Licencia {LICENCIA.sigla}: puedes usarlos y compartirlos citando a la Consejería Distrital de Relaciones Internacionales.
          </p>
        </div>
      </div>

      <div className="kpis" style={{ marginBottom: 16 }}>
        <Kpi label="Conjuntos publicados" value={apertura.abiertos} icon="doc" foot="Todos en CSV y JSON" />
        <Kpi label="Datos no reservados en formato abierto" value={`${apertura.porcentaje} %`} icon="checkCircle" foot={`${apertura.abiertos} de ${apertura.noReservados} conjuntos no reservados`} />
        <Kpi label="Fecha de corte" value={fecha(FECHA_CORTE)} icon="clock" foot="Datos sintéticos de demostración" />
      </div>
      <div className="notice notice-info" role="note" style={{ marginBottom: 16 }}>
        <Icon name="shield" />
        <span><strong>Solo datos no reservados.</strong> No se publican datos personales ni campos reservados (por ejemplo, el nombre de quien hizo cada cambio). Cada conjunto indica qué deja por fuera. Las descargas incluyen las interacciones tal como están hoy en este navegador.</span>
      </div>

      <section aria-labelledby="da-conjuntos" className="stack" style={{ gap: 16 }}>
        <h2 id="da-conjuntos">Conjuntos de datos</h2>
        {CONJUNTOS.map((c) => (
          <article key={c.id} className="card card-pad" aria-labelledby={`da-${c.id}`}>
            <h3 id={`da-${c.id}`} style={{ marginTop: 0 }}>{c.nombre}</h3>
            <p>{c.descripcion}</p>
            <dl className="dl">
              <div><dt>Registros</dt><dd>{num(filas.get(c.id) ?? 0)}</dd></div>
              <div><dt>Fecha de corte</dt><dd>{fecha(FECHA_CORTE)}</dd></div>
              <div><dt>Frecuencia de actualización</dt><dd>{c.frecuencia}</dd></div>
              <div><dt>Licencia</dt><dd><a href={LICENCIA.url} target="_blank" rel="noreferrer">{LICENCIA.nombre}<span className="sr-only"> (abre en una pestaña nueva)</span></a></dd></div>
              <div><dt>Formatos</dt><dd>CSV (UTF-8, separado por comas) y JSON</dd></div>
              <div><dt>Filtros de la API</dt><dd>{c.filtros.join(', ')}</dd></div>
              <div><dt>Ruta de la API</dt><dd><code>{BASE}/{c.id}</code></dd></div>
            </dl>
            <div className="row" style={{ gap: 8, marginBottom: 8 }}>
              <button type="button" className="btn btn-primary" data-track="descargar-csv" onClick={() => bajar(c, 'csv')}><Icon name="download" size={18} /> Descargar CSV<span className="sr-only"> de {c.nombre}</span></button>
              <button type="button" className="btn btn-secondary" data-track="descargar-json" onClick={() => bajar(c, 'json')}><Icon name="download" size={18} /> Descargar JSON<span className="sr-only"> de {c.nombre}</span></button>
            </div>
            <details className="alt">
              <summary>Campos y tipos ({c.campos.length})</summary>
              <div className="table-wrap" tabIndex={0} role="region" aria-label={`Campos de ${c.nombre}`}>
                <table className="table">
                  <caption className="sr-only">Campos del conjunto {c.nombre}</caption>
                  <thead><tr><th scope="col">Campo</th><th scope="col">Tipo</th><th scope="col">Descripción</th></tr></thead>
                  <tbody>{c.campos.map((k) => <tr key={k.nombre}><th scope="row"><code>{k.nombre}</code></th><td>{k.tipo}</td><td>{k.descripcion}</td></tr>)}</tbody>
                </table>
              </div>
              {c.excluidos.length > 0 && <p className="small muted"><strong>No se publica:</strong> {c.excluidos.join('; ')}.</p>}
            </details>
          </article>
        ))}
      </section>

      <section aria-labelledby="da-no-publicado" className="card card-pad" style={{ marginTop: 16 }}>
        <h2 id="da-no-publicado" style={{ fontSize: '1.15rem', marginTop: 0 }}>Lo que no se publica</h2>
        <ul>{NO_PUBLICADOS.map((n) => <li key={n.nombre}><strong>{n.nombre}:</strong> {n.motivo}</li>)}</ul>
        <p className="small muted">¿Necesitas información que no está aquí? Escríbenos desde el <Link to="/buzon">buzón de sugerencias</Link> y elige «solicitud de información».</p>
      </section>

      <section aria-labelledby="da-api" className="card card-pad" style={{ marginTop: 16 }}>
        <h2 id="da-api" style={{ fontSize: '1.15rem', marginTop: 0 }}>API pública de solo lectura</h2>
        <p>Misma información que las descargas, con paginación y los mismos filtros de la interfaz. Sin escritura, sin datos de sesión y sin llaves de acceso. Todas las respuestas son JSON (o CSV con <code>formato=csv</code>).</p>
        <dl className="dl">
          <div><dt>URL base</dt><dd><code>{base}</code></dd></div>
          <div><dt>Versión</dt><dd>v1 (los cambios que rompan la compatibilidad saldrán como v2)</dd></div>
          <div><dt>Límite de uso</dt><dd>{LIMITE_DEFECTO.max} peticiones por minuto por IP. Los encabezados <code>X-RateLimit-Limit</code>, <code>X-RateLimit-Remaining</code> y <code>X-RateLimit-Reset</code> te dicen cuántas te quedan.</dd></div>
          <div><dt>Caché</dt><dd><code>Cache-Control: public, max-age=300</code> y <code>ETag</code>: si repites la consulta con <code>If-None-Match</code>, recibes 304 sin cuerpo.</dd></div>
          <div><dt>Paginación</dt><dd><code>pagina</code> (desde 1) y <code>por_pagina</code> (por defecto {POR_PAGINA_DEFECTO}, máximo {POR_PAGINA_MAX}). La respuesta trae <code>paginacion.total</code>, <code>paginas</code>, <code>anterior</code> y <code>siguiente</code>.</dd></div>
        </dl>

        <h3 style={{ fontSize: '1rem' }}>Rutas</h3>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Rutas de la API">
          <table className="table">
            <caption className="sr-only">Rutas de la API pública</caption>
            <thead><tr><th scope="col">Ruta</th><th scope="col">Qué devuelve</th></tr></thead>
            <tbody>
              <tr><th scope="row"><code>GET {BASE}</code></th><td>Índice con los conjuntos y enlaces.</td></tr>
              <tr><th scope="row"><code>GET {BASE}/conjuntos</code></th><td>Catálogo: descripción, campos y tipos, filtros, frecuencia y licencia.</td></tr>
              {CONJUNTOS.map((c) => <tr key={c.id}><th scope="row"><code>GET {BASE}/{c.id}</code></th><td>{c.nombre}.</td></tr>)}
              <tr><th scope="row"><code>GET {BASE}/openapi.json</code></th><td>Especificación OpenAPI 3.</td></tr>
            </tbody>
          </table>
        </div>

        <h3 style={{ fontSize: '1rem' }}>Filtros</h3>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Filtros de la API">
          <table className="table">
            <caption className="sr-only">Filtros de la API</caption>
            <thead><tr><th scope="col">Parámetro</th><th scope="col">Qué hace</th><th scope="col">Conjuntos</th></tr></thead>
            <tbody>{Object.entries(FILTROS).map(([k, d]) => <tr key={k}><th scope="row"><code>{k}</code></th><td>{d}</td><td>{CONJUNTOS.filter((c) => c.filtros.includes(k as never)).map((c) => c.id).join(', ')}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="small muted">Varios valores se separan con coma y funcionan como «o» (<code>anio=2024,2025</code>); filtros distintos se combinan con «y».</p>

        <h3 style={{ fontSize: '1rem' }}>Ejemplos</h3>
        <Codigo texto={curl} etiqueta="Ejemplo con curl" onCopiar={copiar} />
        <Codigo texto={curlCsv} etiqueta="Ejemplo con curl en CSV" onCopiar={copiar} />
        <Codigo texto={js} etiqueta="Ejemplo con JavaScript" onCopiar={copiar} />

        <h3 style={{ fontSize: '1rem' }}>Errores</h3>
        <p>Los errores devuelven un código HTTP y un cuerpo <code>{'{ "error": { "codigo", "mensaje", "detalle" } }'}</code> y no se guardan en caché.</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Errores de la API">
          <table className="table">
            <caption className="sr-only">Errores de la API</caption>
            <thead><tr><th scope="col">HTTP</th><th scope="col">Código</th><th scope="col">Cuándo</th></tr></thead>
            <tbody>{ERRORES.map(([h, c, d]) => <tr key={c}><th scope="row">{h}</th><td><code>{c}</code></td><td>{d}</td></tr>)}</tbody>
          </table>
        </div>

        <h3 style={{ fontSize: '1rem' }}>Especificación OpenAPI</h3>
        <p><a href={`${BASE}/openapi.json`}>Abrir {BASE}/openapi.json</a>, o copiarla aquí:</p>
        <details className="alt">
          <summary>Ver la especificación OpenAPI 3</summary>
          <pre className="codigo" tabIndex={0} aria-label="Especificación OpenAPI"><code>{especificacion}</code></pre>
        </details>
        <button type="button" className="btn btn-secondary btn-sm" data-track="copiar-api" onClick={() => copiar(especificacion)}><Icon name="doc" size={16} /> Copiar la especificación OpenAPI</button>
      </section>
      {node}
    </div>
  );
}
