import { useId, useState } from 'react';
import { MAX_COMENTARIO, PERFILES_INTERES, type PerfilInteres } from '../lib/interesReglas';
import { num } from '../lib/format';
import { registrarInteres, resumenInteres, useVigiaEstado } from '../state/vigiaStore';
import { Icon } from './Icon';

/**
 * Filtro ciudadano: cualquier persona, sin sesión, marca que una publicación le interesa para Bogotá.
 * Se ve el conteo, nunca quién marcó. Perfil y comentario son opcionales; el comentario no admite datos personales.
 */
export function MeInteresa({ clave, esAliado, titulo, tipo }: { clave: string; esAliado?: boolean; titulo: string; tipo?: 'noticia' | 'oferta' }) {
  const e = useVigiaEstado();
  const r = resumenInteres(e, clave);
  const [abierto, setAbierto] = useState(false);
  const [perfil, setPerfil] = useState<PerfilInteres | ''>('');
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [gracias, setGracias] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const uid = useId();

  const confirmar = async () => {
    setEnviando(true);
    const err = await registrarInteres(clave, perfil || undefined, comentario, tipo);
    setEnviando(false);
    setError(err);
    if (!err) { setAbierto(false); setGracias(true); setComentario(''); }
  };

  return (
    <div className="interest">
      {esAliado === false && (
        <p className="interest-new"><Icon name="info" size={14} /> Organización sin relación registrada con Bogotá{r.total > 0 && ` · ${num(r.total)} ${r.total === 1 ? 'persona interesada' : 'personas interesadas'}`}</p>
      )}
      <div className="interest-row">
        <button
          type="button"
          className={`interest-btn ${r.propio ? 'on' : ''}`}
          aria-pressed={r.propio}
          aria-expanded={abierto}
          aria-controls={`${uid}-f`}
          disabled={r.propio}
          onClick={() => { setAbierto(!abierto); setGracias(false); setError(null); }}
        >
          <Icon name={r.propio ? 'checkCircle' : 'star'} size={16} />
          {r.propio ? 'Te interesa' : 'Me interesa para Bogotá'}
          {r.total > 0 && <span className="interest-count" aria-label={`${r.total} personas interesadas`}>{num(r.total)}</span>}
        </button>
        {gracias && <span className="small" role="status" style={{ color: 'var(--st-ok-fg)' }}>¡Gracias! La Consejería verá tu interés.</span>}
      </div>
      {abierto && !r.propio && (
        <div id={`${uid}-f`} className="interest-form" role="group" aria-label={`Marcar interés en: ${titulo}`}>
          <p className="small" style={{ margin: '0 0 6px' }}>¿Desde dónde te interesa? <span className="muted">(opcional)</span></p>
          <div className="interest-profiles">
            {(Object.entries(PERFILES_INTERES) as [PerfilInteres, string][]).map(([k, v]) => (
              <button key={k} type="button" aria-pressed={perfil === k} onClick={() => setPerfil(perfil === k ? '' : k)}>{v}</button>
            ))}
          </div>
          <label htmlFor={`${uid}-c`} className="small" style={{ display: 'block', margin: '8px 0 4px' }}>Comentario <span className="muted">(opcional, sin datos personales)</span></label>
          <textarea id={`${uid}-c`} className="textarea" rows={2} maxLength={MAX_COMENTARIO} value={comentario} onChange={(ev) => setComentario(ev.target.value)} placeholder="¿Por qué le sirve a Bogotá?" />
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <span className="small muted">{comentario.length} / {MAX_COMENTARIO}</span>
            <span className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAbierto(false)}>Cancelar</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={confirmar} disabled={enviando}>{enviando ? 'Enviando…' : 'Confirmar'}</button>
            </span>
          </div>
          {error && <p className="small" role="alert" style={{ color: 'var(--st-back-fg)', margin: '6px 0 0' }}>{error}</p>}
          <p className="small muted" style={{ margin: '6px 0 0' }}>No guardamos tu nombre, correo ni IP. Se cuenta un interés por publicación al día.</p>
        </div>
      )}
    </div>
  );
}
