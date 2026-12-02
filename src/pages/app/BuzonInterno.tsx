import { useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Bloque, Tabla } from '../../components/Tablas';
import { Kpi, useToast } from '../../components/ui';
import { crearAlmacenBuzon, ESTADOS_SUGERENCIA, TIPOS_SUGERENCIA, type EstadoSugerencia } from '../../lib/buzon';
import { fecha, norm, num } from '../../lib/format';
import { copiarTexto } from '../../lib/portapapeles';

export default function BuzonInterno() {
  const almacen = useMemo(() => crearAlmacenBuzon(), []);
  const [version, setVersion] = useState(0);
  const [estado, setEstado] = useState('');
  const [tipo, setTipo] = useState('');
  const [texto, setTexto] = useState('');
  const { toast, node } = useToast();

  const todas = useMemo(() => almacen.listar(), [almacen, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtradas = todas.filter((s) => (!estado || s.estado === estado) && (!tipo || s.tipo === tipo) && (!texto.trim() || norm(`${s.radicado} ${s.mensaje} ${s.correo ?? ''}`).includes(norm(texto.trim()))));
  const cuenta = (e: EstadoSugerencia) => todas.filter((s) => s.estado === e).length;

  const cambiar = (radicado: string, nuevo: EstadoSugerencia) => {
    if (almacen.cambiarEstado(radicado, nuevo)) { setVersion((v) => v + 1); toast(`${radicado} ahora está «${nuevo}».`); }
  };
  const copiarCsv = async (csv: string) => { const ok = await copiarTexto(csv); toast(ok ? 'CSV copiado (separado por «;»).' : 'No se pudo copiar: tu navegador no lo permitió.', !ok); };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Buzón de sugerencias</h1>
          <p className="muted" style={{ margin: 0 }}>Mensajes que la ciudadanía envió desde el buzón público: sugerencias, errores en un dato y solicitudes de información.</p>
        </div>
      </div>
      <div className="notice notice-info" role="note" style={{ marginBottom: 16 }}>
        <Icon name="shield" />
        <span><strong>Vista interna para la Consejería y la Administración.</strong> Los mensajes pueden traer datos personales (correo, nombres en el texto): no los compartas ni los publiques. En el prototipo los mensajes viven solo en este navegador y los marcados «demostración» son de ejemplo.</span>
      </div>

      <div className="kpis" style={{ marginBottom: 16 }}>
        <Kpi label="Nuevos" value={cuenta('Nuevo')} icon="alert" />
        <Kpi label="En revisión" value={cuenta('En revisión')} icon="hourglass" />
        <Kpi label="Respondidos" value={cuenta('Respondido')} icon="checkCircle" />
        <Kpi label="Total" value={todas.length} icon="list" />
      </div>

      <section className="card card-pad" aria-labelledby="bi-filtros" style={{ marginBottom: 16 }}>
        <h2 id="bi-filtros" className="sr-only">Filtros del buzón</h2>
        <div className="row" style={{ gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="field"><label htmlFor="bi-estado">Estado</label>
            <select id="bi-estado" className="select" value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option>{ESTADOS_SUGERENCIA.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="field"><label htmlFor="bi-tipo">Tipo</label>
            <select id="bi-tipo" className="select" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos</option>{TIPOS_SUGERENCIA.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="field" style={{ flex: '1 1 220px' }}><label htmlFor="bi-texto">Buscar en el mensaje o el radicado</label>
            <input id="bi-texto" type="search" className="input" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
        </div>
      </section>

      <p className="count" aria-live="polite" style={{ fontWeight: 600 }}>{num(filtradas.length)} {filtradas.length === 1 ? 'mensaje' : 'mensajes'}{estado || tipo || texto ? ' con estos filtros' : ''}</p>
      <Bloque id="bi-lista" titulo="Mensajes" pie={`Fuente: buzón de sugerencias de GLOBO (almacén local de demostración). Fecha de corte: ${fecha(new Date().toISOString().slice(0, 10))}.`}>
        <Tabla titulo="Mensajes del buzón" filas={filtradas} onCopiar={copiarCsv} vacio="No hay mensajes con estos filtros." cols={[
          { titulo: 'Radicado', ancho: 150, valor: (s) => <>{s.radicado}{s.demo && <span className="chip chip-neutral" style={{ marginLeft: 6 }}>demostración</span>}</>, csv: (s) => s.radicado },
          { titulo: 'Fecha', ancho: 110, valor: (s) => fecha(s.creada), csv: (s) => s.creada.slice(0, 10) },
          { titulo: 'Tipo', ancho: 130, valor: (s) => s.tipo, csv: (s) => s.tipo },
          { titulo: 'Mensaje', ancho: 320, valor: (s) => <>{s.mensaje}{s.correo && <span className="cell-sub">Responder a: {s.correo}</span>}</>, csv: (s) => s.mensaje },
          { titulo: 'Estado', ancho: 150, valor: (s) => (
            <select className="select" aria-label={`Estado de ${s.radicado}`} value={s.estado} onChange={(e) => cambiar(s.radicado, e.target.value as EstadoSugerencia)}>
              {ESTADOS_SUGERENCIA.map((e) => <option key={e}>{e}</option>)}
            </select>
          ), csv: (s) => s.estado },
        ]} />
      </Bloque>
      {node}
    </>
  );
}
