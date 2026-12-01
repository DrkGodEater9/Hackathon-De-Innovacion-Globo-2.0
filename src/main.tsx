import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { PublicLayout } from './components/Chrome';
import Administracion from './pages/app/Administracion';
import InteraccionDetalle from './pages/app/InteraccionDetalle';
import InteraccionForm from './pages/app/InteraccionForm';
import Interacciones from './pages/app/Interacciones';
import Manual from './pages/app/Manual';
import Relacionamiento from './pages/app/Relacionamiento';
import Reportes from './pages/app/Reportes';
import Vigia from './pages/app/Vigia';
import Actualidad from './pages/public/Actualidad';
import Indices from './pages/public/Indices';
import Oportunidades from './pages/public/Oportunidades';
import Pais from './pages/public/Pais';
import Tipologia from './pages/public/Tipologia';
import Acerca from './pages/public/Acerca';
import Ingresar from './pages/public/Ingresar';
import Inicio from './pages/public/Inicio';
import { StoreProvider, useStore } from './state/store';
import './styles/global.css';

const TITULOS: [RegExp, string][] = [
  [/^\/$/, 'Inicio'],
  [/^\/acerca/, 'Acerca de GLOBO'],
  [/^\/actualidad/, 'Actualidad'],
  [/^\/indices/, 'Bogotá en los índices'],
  [/^\/oportunidades/, 'Oportunidades'],
  [/^\/tipologia/, 'Tipología de interacciones'],
  [/^\/pais\//, 'Ficha de país'],
  [/^\/app\/relacionamiento/, '¿Con quién conversar?'],
  [/^\/app\/vigia/, 'Vigía internacional'],
  [/^\/ingresar/, 'Iniciar sesión'],
  [/^\/interacciones\/.+/, 'Detalle de interacción'],
  [/^\/interacciones/, 'Interacciones'],
  [/^\/app\/interacciones\/nueva/, 'Nueva interacción'],
  [/^\/app\/interacciones\/.+\/editar/, 'Editar interacción'],
  [/^\/app\/interacciones\/.+/, 'Detalle de interacción'],
  [/^\/app\/interacciones/, 'Interacciones'],
  [/^\/app\/reportes/, 'Reportes'],
  [/^\/app\/administracion/, 'Administración'],
  [/^\/app\/manual/, 'Manual de usuario'],
];

/** Título del documento y desplazamiento al inicio en cada cambio de página. */
function RouteEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    const t = TITULOS.find(([re]) => re.test(pathname))?.[1];
    document.title = `${t ? t + ' · ' : ''}GLOBO · Bogotá Global`;
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const P = (el: JSX.Element) => <PublicLayout>{el}</PublicLayout>;

/** Páginas que exigen sesión; usan el mismo encabezado y pie que el inicio. */
function ConSesion() {
  const { usuario } = useStore();
  if (!usuario) return <Navigate to="/ingresar" replace />;
  return P(<div className="container app-main"><Outlet /></div>);
}

/** Páginas de consulta pública con el mismo marco que las internas. */
const Publica = (el: JSX.Element) => P(<div className="container app-main">{el}</div>);

/** Las rutas antiguas /app/interacciones… siguen funcionando: llevan a la consulta pública y conservan los filtros. */
function RedirigirListado() {
  return <Navigate to={{ pathname: '/interacciones', search: useLocation().search }} replace />;
}
function RedirigirDetalle() {
  const { id } = useParams();
  return <Navigate to={`/interacciones/${id}`} replace />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <HashRouter>
        <RouteEffects />
        <Routes>
          <Route path="/" element={P(<Inicio />)} />
          <Route path="/cifras" element={<Navigate to="/?vista=mapa" replace />} />
          <Route path="/acerca" element={P(<Acerca />)} />
          <Route path="/actualidad" element={P(<Actualidad />)} />
          <Route path="/indices" element={P(<Indices />)} />
          <Route path="/oportunidades" element={P(<Oportunidades />)} />
          <Route path="/tipologia" element={P(<Tipologia />)} />
          <Route path="/pais/:iso" element={P(<Pais />)} />
          <Route path="/ingresar" element={P(<Ingresar />)} />
          {/* Consulta pública: cualquier persona puede ver las interacciones y su trazabilidad. Registrar y modificar exige sesión. */}
          <Route path="/interacciones" element={Publica(<Interacciones />)} />
          <Route path="/interacciones/:id" element={Publica(<InteraccionDetalle />)} />
          {/* Enlaces antiguos: fuera del guard para que también funcionen sin sesión */}
          <Route path="/app/interacciones" element={<RedirigirListado />} />
          <Route path="/app/interacciones/:id" element={<RedirigirDetalle />} />
          <Route path="/app" element={<ConSesion />}>
            <Route index element={<Navigate to="/" replace />} />
            <Route path="interacciones/nueva" element={<InteraccionForm key="nueva" />} />
            <Route path="interacciones/:id/editar" element={<InteraccionForm />} />
            <Route path="reportes" element={<Reportes />} />
            <Route path="relacionamiento" element={<Relacionamiento />} />
            <Route path="vigia" element={<Vigia />} />
            <Route path="administracion" element={<Administracion />} />
            <Route path="manual" element={<Manual />} />
          </Route>
          <Route path="*" element={P(<div className="container empty" style={{ paddingTop: 64 }}><h1>Página no encontrada</h1><a href="#/">Volver al inicio</a></div>)} />
        </Routes>
      </HashRouter>
    </StoreProvider>
  </StrictMode>,
);
