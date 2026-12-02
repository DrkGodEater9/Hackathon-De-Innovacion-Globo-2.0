import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { entidadPorId } from '../data/catalogos';
import { ROLES } from '../data/types';
import { esAdmin, puedeVerBuzon } from '../lib/permisos';
import { useStore } from '../state/store';
import { abrirPreferenciasMedicion, BannerMedicion } from './BannerMedicion';
import { Asistente } from './Asistente';
import { Icon } from './Icon';

/** Logotipo GLOBO: globo aerostático con meridianos (reinterpretación del logo de GLOBO 1.0). */
export function GloboMark({ size = 40, light = false }: { size?: number; light?: boolean }) {
  const c = light ? '#fff' : 'var(--red-600)';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="16" r="12.5" fill="none" stroke={c} strokeWidth="2.6" />
      <path d="M7.5 16h25M20 3.5c-4.5 4-4.5 21 0 25M20 3.5c4.5 4 4.5 21 0 25M9.5 9.5h21M9.5 22.5h21" fill="none" stroke={c} strokeWidth="1.8" />
      <path d="M15 31h10l-1.6 5.5h-6.8z" fill="var(--yellow-400)" />
      <path d="M16 28.5 16.5 31M24 28.5 23.5 31" stroke={c} strokeWidth="1.6" />
    </svg>
  );
}

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="brand" aria-label="GLOBO, Sistema de Información Bogotá Global – inicio">
      <GloboMark />
      <span className="brand-text">
        <strong>GLOBO</strong>
        <span>Sistema de Información Bogotá Global</span>
      </span>
      <span className="brand-sep" aria-hidden="true" />
      <span className="bogota-mark" aria-hidden="true">
        BOGOTÁ
        <Icon name="star" size={14} />
      </span>
    </Link>
  );
}

/** Barra superior GOV.CO con herramientas de accesibilidad. */
export function GovBar() {
  const { prefs, setPrefs } = useStore();
  const setEscala = (d: number) => setPrefs({ escala: Math.min(1.5, Math.max(0.875, +(prefs.escala + d).toFixed(3))) });
  return (
    <div className="govbar">
      <div className="container">
        <a href="https://www.gov.co" target="_blank" rel="noreferrer">
          <Icon name="globe" size={16} />
          GOV.CO
          <span className="sr-only">(abre en una pestaña nueva)</span>
        </a>
        <div className="a11y" role="group" aria-label="Herramientas de accesibilidad">
          <span className="small" style={{ marginRight: 6, opacity: 0.9 }}>Accesibilidad</span>
          <button type="button" onClick={() => setEscala(-0.125)} aria-label="Reducir tamaño del texto">A−</button>
          <button type="button" onClick={() => setPrefs({ escala: 1 })} aria-label="Tamaño de texto normal">A</button>
          <button type="button" onClick={() => setEscala(0.125)} aria-label="Aumentar tamaño del texto">A+</button>
          <button type="button" aria-pressed={prefs.contraste} onClick={() => setPrefs({ contraste: !prefs.contraste })} aria-label="Alto contraste">
            <Icon name="contrast" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProtoBanner() {
  return (
    <div className="proto-banner" role="note">
      <strong>Prototipo · Hackathon de Innovación 2026</strong> — Los datos mostrados son sintéticos y no corresponden a registros reales de GLOBO.
    </div>
  );
}

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const { usuario, salir } = useStore();
  const nav = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);
  return (
    <header className="site-header">
      <div className="container" style={{ position: 'relative' }}>
        <Brand />
        <button className="btn btn-ghost btn-icon menu-toggle" aria-expanded={open} aria-controls="nav-publica" onClick={() => setOpen(!open)}>
          <Icon name={open ? 'x' : 'menu'} />
          <span className="sr-only">Menú</span>
        </button>
        <nav id="nav-publica" className={`nav-main ${open ? 'open' : ''}`} aria-label="Navegación principal">
          <NavLink to="/" end data-track="nav-inicio">Inicio</NavLink>
          <NavLink to="/actualidad" data-track="nav-actualidad">Actualidad</NavLink>
          <NavLink to="/indices" data-track="nav-indices">Índices</NavLink>
          <NavLink to="/oportunidades" data-track="nav-oportunidades">Oportunidades</NavLink>
          <NavLink to="/interacciones" data-track="nav-interacciones">Interacciones</NavLink>
          <NavLink to="/datos-abiertos" data-track="nav-datos-abiertos">Datos abiertos</NavLink>
          {usuario ? (
            <>
              <NavLink to="/app/reportes">Reportes</NavLink>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { nav('/'); salir(); }}>
                <Icon name="logout" size={16} /> Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <NavLink to="/acerca">Acerca de GLOBO</NavLink>
              <Link to="/ingresar" data-track="iniciar-sesion" className="btn btn-primary btn-sm" style={{ color: '#fff', marginLeft: 8 }}>
                <Icon name="login" size={16} /> Iniciar sesión
              </Link>
            </>
          )}
        </nav>
      </div>
      {usuario && (
        <div className="session-bar">
          <div className="container">
            <span><Icon name="building" size={14} /> {entidadPorId.get(usuario.entidadId)?.nombre} · {ROLES[usuario.rol].nombre}</span>
            <span className="row" style={{ gap: 4 }}>
              {esAdmin(usuario) && <Link to="/app/vigia" className="btn btn-ghost btn-sm"><Icon name="eye" size={16} /> Vigía internacional</Link>}
              {esAdmin(usuario) && <Link to="/app/tendencias" className="btn btn-ghost btn-sm"><Icon name="chart" size={16} /> Tendencias y patrones</Link>}
              {esAdmin(usuario) && <Link to="/app/uso" className="btn btn-ghost btn-sm"><Icon name="users" size={16} /> Uso de la plataforma</Link>}
              {puedeVerBuzon(usuario) && <Link to="/app/buzon" className="btn btn-ghost btn-sm"><Icon name="chat" size={16} /> Buzón</Link>}
              <Link to="/app/relacionamiento" className="btn btn-ghost btn-sm"><Icon name="shield" size={16} /> ¿Con quién conversar?</Link>
              <Link to="/app/manual" className="btn btn-ghost btn-sm"><Icon name="download" size={16} /> Descargar manual</Link>
            </span>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="row" style={{ marginBottom: 12 }}>
              <GloboMark light size={36} />
              <div>
                <strong style={{ color: '#fff', fontFamily: 'var(--font-head)', fontSize: '1.1rem' }}>GLOBO</strong>
                <div className="small">Sistema de Información Bogotá Global</div>
              </div>
            </div>
            <p className="small">
              Herramienta de la Consejería Distrital de Relaciones Internacionales, con la Oficina de Tecnologías de la
              Información y las Comunicaciones (OTIC) de la Secretaría General, que estandariza el registro y la consulta de la
              gestión de cooperación y posicionamiento internacional de Bogotá.
            </p>
          </div>
          <div>
            <h2>Alcaldía Mayor de Bogotá</h2>
            <p className="small mt-0">
              Consejería Distrital de Relaciones Internacionales
              <br />
              Carrera 8 No. 10-65, Bogotá D.C.
              <br />
              Línea 195
            </p>
          </div>
          <div>
            <h2>Enlaces de interés</h2>
            <ul className="small" style={{ listStyle: 'none', padding: 0, margin: 0, lineHeight: 2 }}>
              <li><Link to="/acerca">Acerca de GLOBO</Link></li>
              <li><Link to="/tipologia">Tipología de interacciones</Link></li>
              <li><Link to="/datos-abiertos">Datos abiertos y API</Link></li>
              <li><Link to="/buzon">Buzón de sugerencias</Link></li>
              <li><Link to="/registro">Registro de interesados</Link></li>
              <li><Link to="/acerca#datos">Política de tratamiento de datos</Link></li>
              <li><Link to="/acerca#accesibilidad">Accesibilidad</Link></li>
              <li><button type="button" className="link-btn" onClick={abrirPreferenciasMedicion}>Preferencias de medición</button></li>
              <li><a href="https://www.alcaldiabogota.gov.co" target="_blank" rel="noreferrer">alcaldiabogota.gov.co</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom small">
          <span>Prototipo GLOBO 2.0 · Hackathon de Innovación · Retos de Gestión Pública 2026 · Reto 2</span>
          <span>Datos sintéticos con fines demostrativos</span>
        </div>
      </div>
      <div className="govco-foot">
        <div className="container">
          <span>GOV.CO</span>
          <span className="small" style={{ fontWeight: 500 }}>Portal único del Estado colombiano</span>
        </div>
      </div>
    </footer>
  );
}

export function SkipLink() {
  return (
    <a href="#contenido" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('contenido')?.focus(); }}>
      Saltar al contenido principal
    </a>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <GovBar />
      <ProtoBanner />
      <PublicHeader />
      <main id="contenido" tabIndex={-1} style={{ outline: 'none' }}>
        {children}
      </main>
      <Footer />
      <Asistente />
      <BannerMedicion />
    </>
  );
}
