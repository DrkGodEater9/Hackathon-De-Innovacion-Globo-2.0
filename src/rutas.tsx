// Rutas de la aplicación. Están aquí (y no en main.tsx) para poder probarlas: quién entra a qué, con y sin sesión.
import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { PublicLayout } from './components/Chrome';
const Administracion = lazy(() => import('./pages/app/Administracion'));
const InteraccionDetalle = lazy(() => import('./pages/app/InteraccionDetalle'));
const InteraccionForm = lazy(() => import('./pages/app/InteraccionForm'));
const Interacciones = lazy(() => import('./pages/app/Interacciones'));
const Manual = lazy(() => import('./pages/app/Manual'));
const Relacionamiento = lazy(() => import('./pages/app/Relacionamiento'));
const Reportes = lazy(() => import('./pages/app/Reportes'));
const Vigia = lazy(() => import('./pages/app/Vigia'));
const Tendencias = lazy(() => import('./pages/app/Tendencias'));
const Uso = lazy(() => import('./pages/app/Uso'));
const DatosAbiertos = lazy(() => import('./pages/public/DatosAbiertos'));
const Buzon = lazy(() => import('./pages/public/Buzon'));
const Registro = lazy(() => import('./pages/public/Registro'));
const BuzonInterno = lazy(() => import('./pages/app/BuzonInterno'));
const Actualidad = lazy(() => import('./pages/public/Actualidad'));
const Indices = lazy(() => import('./pages/public/Indices'));
const Oportunidades = lazy(() => import('./pages/public/Oportunidades'));
const Pais = lazy(() => import('./pages/public/Pais'));
const Tipologia = lazy(() => import('./pages/public/Tipologia'));
const Acerca = lazy(() => import('./pages/public/Acerca'));
import Ingresar from './pages/public/Ingresar';
import Inicio from './pages/public/Inicio';
import { esAdmin, puedeVerBuzon } from './lib/permisos';
import { useRastreoClics, useRastreoRuta } from './lib/analitica/react';
import { useStore } from './state/store';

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
  [/^\/app\/tendencias/, 'Tendencias y patrones'],
  [/^\/app\/uso/, 'Uso de la plataforma'],
  [/^\/datos-abiertos/, 'Datos abiertos y API pública'],
  [/^\/buzon/, 'Buzón de sugerencias'],
  [/^\/registro/, 'Registro de interesados'],
  [/^\/app\/buzon/, 'Buzón de sugerencias (interno)'],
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
  useRastreoRuta(pathname);
  useRastreoClics();
  return null;
}

const P = (el: JSX.Element) => <PublicLayout>{el}</PublicLayout>;

/** Páginas que exigen sesión; usan el mismo encabezado y pie que el inicio. */
export function ConSesion() {
  const { usuario } = useStore();
  if (!usuario) return <Navigate to="/ingresar" replace />;
  return P(<div className="container app-main"><Outlet /></div>);
}

/** Secciones solo para el administrador: el funcionario vuelve al inicio. */
export function SoloAdmin() {
  const { usuario } = useStore();
  return esAdmin(usuario) ? <Outlet /> : <Navigate to="/" replace />;
}

/** Secciones para la Consejería y el administrador (buzón con datos personales): el funcionario vuelve al inicio. */
export function SoloConsejeria() {
  const { usuario } = useStore();
  return puedeVerBuzon(usuario) ? <Outlet /> : <Navigate to="/" replace />;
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

/** Todas las rutas con su control de acceso. Debe renderizarse dentro de un Router y del StoreProvider. */
export function Rutas() {
  return (
    <>
    <RouteEffects />
    <Suspense fallback={<p role="status" className="container muted" style={{ paddingTop: 48 }}>Cargando…</p>}>
    <Routes>
      <Route path="/" element={P(<Inicio />)} />
      <Route path="/cifras" element={<Navigate to="/?vista=mapa" replace />} />
      <Route path="/acerca" element={P(<Acerca />)} />
      <Route path="/actualidad" element={P(<Actualidad />)} />
      <Route path="/indices" element={P(<Indices />)} />
      <Route path="/oportunidades" element={P(<Oportunidades />)} />
      <Route path="/datos-abiertos" element={P(<DatosAbiertos />)} />
      <Route path="/buzon" element={P(<Buzon />)} />
      <Route path="/registro" element={P(<Registro />)} />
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
        <Route element={<SoloConsejeria />}>
          <Route path="buzon" element={<BuzonInterno />} />
        </Route>
        <Route element={<SoloAdmin />}>
          <Route path="vigia" element={<Vigia />} />
          <Route path="tendencias" element={<Tendencias />} />
          <Route path="uso" element={<Uso />} />
          <Route path="administracion" element={<Administracion />} />
        </Route>
        <Route path="manual" element={<Manual />} />
      </Route>
      <Route path="*" element={P(<div className="container empty" style={{ paddingTop: 64 }}><h1>Página no encontrada</h1><a href="#/">Volver al inicio</a></div>)} />
    </Routes>
    </Suspense>
    </>
  );
}
