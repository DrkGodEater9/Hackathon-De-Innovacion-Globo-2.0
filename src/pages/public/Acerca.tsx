import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { TIPOLOGIA } from '../../data/catalogos';

export default function Acerca() {
  return (
    <div className="container" style={{ paddingTop: 32, maxWidth: 880 }}>
      <nav className="breadcrumb" aria-label="Ruta de navegación"><a href="#/">Inicio</a> / Acerca de GLOBO</nav>
      <h1>Acerca de GLOBO</h1>
      <p style={{ fontSize: '1.1rem' }} className="muted">
        El Sistema de Información Bogotá Global (GLOBO) es una herramienta tecnológica desarrollada por iniciativa de la Consejería
        Distrital de Relaciones Internacionales, con participación de la Oficina de Tecnologías de la Información y las Comunicaciones
        (OTIC), que estandariza el registro y la consulta de la gestión de interacciones de cooperación y posicionamiento internacional de
        Bogotá con todos sus enlaces distritales.
      </p>

      <div className="stack" style={{ marginTop: 32 }}>
        <section className="card card-pad">
          <h2>¿Para qué sirve?</h2>
          <ul>
            <li>Administrar los datos de referencia del sistema (países, monedas, enlaces distritales, usuarios y roles).</li>
            <li>Crear y actualizar las interacciones por parte del enlace de cada entidad distrital.</li>
            <li>Revisar las interacciones por parte del enlace de la Consejería.</li>
            <li>Aprobar las interacciones por parte del administrador.</li>
            <li>Generar reportes y tableros que alimentan el Informe Anual de Cooperación Internacional al Concejo de Bogotá, el seguimiento en SEGPLAN y la Estrategia de Internacionalización 2024-2027.</li>
          </ul>
        </section>

        <section className="card card-pad">
          <h2>¿Qué es una interacción?</h2>
          <p>
            Es cualquier actividad internacional de Bogotá, no solo la cooperación: también los eventos y rodajes en la ciudad, los anuncios
            de inversión, la conectividad aérea y la presencia en redes e índices. Cada interacción registra sus aliados, las entidades
            participantes, su impacto en el Plan Distrital de Desarrollo y los ODS, y su avance.
          </p>
          <dl className="dl">
            {TIPOLOGIA.map((c) => <div key={c.nombre}><dt>{c.nombre}</dt><dd>{c.descripcion}</dd></div>)}
          </dl>
          <p className="small"><Link to="/tipologia">Ver la tipología completa con definiciones</Link></p>
        </section>

        <section className="card card-pad" id="datos">
          <h2>Tratamiento de la información</h2>
          <p>
            Solo se publican las interacciones aprobadas. GLOBO observa la Ley 1712 de 2014 de transparencia y acceso a la información
            pública y la Ley 1581 de 2012 de protección de datos personales: los datos de personas naturales no se publican.
          </p>
          <div className="notice notice-info">
            <Icon name="info" />
            <span>En este prototipo todos los registros son sintéticos y se generan automáticamente con fines demostrativos.</span>
          </div>
        </section>

        <section className="card card-pad" id="accesibilidad">
          <h2>Accesibilidad</h2>
          <ul>
            <li>Navegación completa con teclado, foco visible y enlace para saltar al contenido.</li>
            <li>Ajuste del tamaño del texto y modo de alto contraste desde la barra superior.</li>
            <li>Los estados se comunican con ícono y texto, nunca solo con color; los gráficos muestran sus valores y el mapa tiene una vista de tabla.</li>
            <li>Diseño adaptable a celulares y respeto a la preferencia de movimiento reducido.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
