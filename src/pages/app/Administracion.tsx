import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Dialog, Tabs, useToast } from '../../components/ui';
import { ALIADOS, ENTIDADES, entidadPorId, MONEDAS, nombrePais, PAISES } from '../../data/catalogos';
import { ROLES, type Rol, type Usuario } from '../../data/types';
import { num } from '../../lib/format';
import { useStore } from '../../state/store';
import { reiniciarVigia } from '../../state/vigiaStore';
import { FUENTES_VIGIA } from '../../data/vigia';

export default function Administracion() {
  const { usuario, usuarios, setUsuarios, restablecer } = useStore();
  const [tab, setTab] = useState('usuarios');
  const [nuevo, setNuevo] = useState<Usuario | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const { toast, node } = useToast();
  if (!usuario) return null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Catálogos y usuarios</h1>
          <p className="muted" style={{ margin: 0 }}>Datos de referencia que la Consejería autogestiona: países, monedas, entidades, aliados, usuarios y roles.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => setConfirmReset(true)}><Icon name="refresh" size={18} /> Restablecer datos de demostración</button>
      </div>

      <Tabs
        label="Catálogos"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'usuarios', label: 'Usuarios', icon: 'users' },
          { id: 'roles', label: 'Roles', icon: 'shield' },
          { id: 'entidades', label: `Entidades (${ENTIDADES.length})`, icon: 'building' },
          { id: 'aliados', label: `Aliados (${ALIADOS.length})`, icon: 'handshake' },
          { id: 'paises', label: `Países (${PAISES.length})`, icon: 'globe' },
          { id: 'monedas', label: 'Monedas', icon: 'chart' },
          { id: 'fuentes', label: `Fuentes del Vigía (${FUENTES_VIGIA.length})`, icon: 'eye' },
        ]}
      />

      <div role="tabpanel">
        {tab === 'usuarios' && (
          <>
            <div className="row" style={{ marginBottom: 12 }}>
              <span className="muted small">{usuarios.filter((u) => u.activo).length} usuarios activos</span>
              <span className="spacer" />
              <button className="btn btn-primary" onClick={() => setNuevo({ id: `U-${String(usuarios.length + 1).padStart(3, '0')}`, nombre: '', correo: '', rol: 'ENLACE_ENTIDAD', entidadId: ENTIDADES[0].id, activo: true })}>
                <Icon name="plus" size={18} /> Nuevo usuario
              </button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Entidad</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead>
                <tbody>
                  {usuarios.map((u) => (
                    <tr key={u.id}>
                      <td><strong>{u.nombre}</strong></td>
                      <td>{u.correo}</td>
                      <td>{ROLES[u.rol].nombre}</td>
                      <td>{entidadPorId.get(u.entidadId)?.sigla}</td>
                      <td>{u.activo ? <span className="chip chip-ok"><Icon name="check" size={14} />Activo</span> : <span className="chip chip-admin"><Icon name="x" size={14} />Inactivo</span>}</td>
                      <td>
                        <button className="btn btn-ghost btn-sm" disabled={u.id === usuario.id} onClick={() => setUsuarios(usuarios.map((x) => (x.id === u.id ? { ...x, activo: !x.activo } : x)))}>
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'roles' && (
          <div className="grid grid-3">
            {(Object.keys(ROLES) as Rol[]).map((r) => (
              <div key={r} className="card card-pad">
                <h3>{ROLES[r].nombre}</h3>
                <p className="small muted">{ROLES[r].descripcion}</p>
                <span className="tag">{usuarios.filter((u) => u.rol === r).length} usuarios</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'entidades' && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Sigla</th><th>Entidad</th><th>Sector</th></tr></thead>
              <tbody>{[...ENTIDADES].sort((a, b) => a.sector.localeCompare(b.sector)).map((e) => <tr key={e.id}><td>{e.sigla}</td><td>{e.nombre}</td><td>{e.sector}</td></tr>)}</tbody>
            </table>
          </div>
        )}

        {tab === 'fuentes' && (
          <>
            <div className="notice notice-info" style={{ marginBottom: 12 }}>
              <Icon name="info" />
              <span>Lista blanca del Vigía internacional: solo se leen fuentes oficiales y un hallazgo se descarta si su enlace no pertenece a los dominios de su fuente. Una fuente se activa cuando la Consejería la verifica. En este prototipo la lista es de ejemplo y ninguna URL ha sido verificada aún.</span>
            </div>
            <div className="table-wrap" style={{ maxHeight: 560 }}>
              <table className="table">
                <thead><tr><th>Fuente</th><th>Categoría</th><th>Tipo</th><th>Dominios autorizados</th><th>Produce</th><th>Estado</th></tr></thead>
                <tbody>{FUENTES_VIGIA.map((f) => (
                  <tr key={f.id}>
                    <td>{f.nombre}<span className="cell-sub">{f.aliado ? 'Aliado actual' : 'Sin relación registrada'} · {f.idioma}</span></td>
                    <td>{f.categoria.replace('_', ' ')}</td>
                    <td>{f.tipo.replace('_', ' ')}</td>
                    <td className="small">{f.dominios.join(', ')}</td>
                    <td className="small">{f.produce.join(', ')}</td>
                    <td>{!f.activa ? <span className="chip chip-neutral">Inactiva</span> : f.verificadaPor ? <span className="chip chip-ok">Verificada</span> : <span className="chip chip-draft">Por verificar</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'aliados' && (
          <div className="table-wrap" style={{ maxHeight: 560 }}>
            <table className="table">
              <thead><tr><th>Aliado</th><th>Naturaleza</th><th>País</th></tr></thead>
              <tbody>{[...ALIADOS].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((a) => <tr key={a.id}><td>{a.nombre}</td><td>{a.naturaleza}</td><td>{nombrePais(a.pais)}</td></tr>)}</tbody>
            </table>
          </div>
        )}

        {tab === 'paises' && (
          <div className="table-wrap" style={{ maxHeight: 560 }}>
            <table className="table">
              <thead><tr><th>País</th><th>Región</th><th>Código ISO</th></tr></thead>
              <tbody>{[...PAISES].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((p) => <tr key={p.iso}><td>{p.nombre}</td><td>{p.region}</td><td>{p.iso}</td></tr>)}</tbody>
            </table>
          </div>
        )}

        {tab === 'monedas' && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Código</th><th>Moneda</th><th className="num">Tasa de referencia (COP)</th></tr></thead>
              <tbody>{MONEDAS.map((m) => <tr key={m.codigo}><td>{m.codigo}</td><td>{m.nombre}</td><td className="num">{num(m.tasa)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>

      {nuevo && (
        <Dialog
          title="Nuevo usuario"
          onClose={() => setNuevo(null)}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setNuevo(null)}>Cancelar</button>
              <button className="btn btn-primary" disabled={nuevo.nombre.trim().length < 3 || !/^\S+@\S+\.\S+$/.test(nuevo.correo)} onClick={() => { setUsuarios([...usuarios, nuevo]); setNuevo(null); toast('Usuario creado.'); }}>
                Crear usuario
              </button>
            </>
          }
        >
          <div className="stack">
            <div className="field"><label htmlFor="u-nombre">Nombre</label><input id="u-nombre" className="input" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></div>
            <div className="field"><label htmlFor="u-correo">Correo institucional</label><input id="u-correo" type="email" className="input" value={nuevo.correo} onChange={(e) => setNuevo({ ...nuevo, correo: e.target.value })} /></div>
            <div className="field">
              <label htmlFor="u-rol">Rol</label>
              <select id="u-rol" className="select" value={nuevo.rol} onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value as Rol })}>
                {(Object.keys(ROLES) as Rol[]).map((r) => <option key={r} value={r}>{ROLES[r].nombre}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="u-ent">Entidad</label>
              <select id="u-ent" className="select" value={nuevo.entidadId} onChange={(e) => setNuevo({ ...nuevo, entidadId: e.target.value })}>
                {[...ENTIDADES].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </div>
          </div>
        </Dialog>
      )}

      {confirmReset && (
        <Dialog
          title="Restablecer datos de demostración"
          onClose={() => setConfirmReset(false)}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={() => { restablecer(); reiniciarVigia(); setConfirmReset(false); toast('Datos restablecidos.'); }}>Restablecer</button>
            </>
          }
        >
          <p className="muted">Se borrarán las interacciones creadas y los cambios hechos en este navegador. Los datos sintéticos originales se mantienen.</p>
        </Dialog>
      )}
      {node}
    </>
  );
}
