import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { abrirPreferenciasMedicion } from '../../components/BannerMedicion';
import { TIPOLOGIA } from '../../data/catalogos';
import { useConsentimiento } from '../../lib/analitica/react';

export default function Acerca() {
  const consentimiento = useConsentimiento();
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

        <section className="card card-pad" id="datos" aria-labelledby="datos-t">
          <h2 id="datos-t">Política de tratamiento de datos</h2>
          <p>
            GLOBO observa la Ley 1712 de 2014 de transparencia y acceso a la información pública y la Ley 1581 de 2012 de protección de datos
            personales. Por transparencia sobre lo que hace la Consejería, cualquier persona puede consultar todas las interacciones, aprobadas o
            no, con su estado a la vista. Los datos de personas naturales no se publican: la trazabilidad muestra el rol y la entidad, no el nombre.
          </p>

          <h3 id="medicion">Medición del uso de la plataforma</h3>
          <dl className="dl">
            <div><dt>Qué se mide</dt><dd>Páginas vistas (sin parámetros ni identificadores), búsquedas y preguntas al asistente (truncadas a 60 y 100 caracteres, sin correos, teléfonos ni números largos), filtros usados, descargas, clics en elementos marcados, inicios de sesión y acciones de gestión, el tipo de dispositivo (celular o escritorio) y el origen simplificado (directo, interno o externo).</dd></div>
            <div><dt>Para qué</dt><dd>Saber si el portal sirve: cuánta gente lo consulta, qué busca y no encuentra, qué datos descarga, y así mejorarlo y reportar los indicadores de éxito del reto.</dd></div>
            <div><dt>Qué NO se guarda</dt><dd>Dirección IP, documento de identidad, nombre, correo ni lo que se escribe en los formularios. Tampoco se usan Google Analytics, Hotjar ni otras herramientas de terceros: la medición es propia y no sale de la plataforma.</dd></div>
            <div><dt>Con qué identificadores</dt><dd>Un código aleatorio de sesión (se borra al cerrar la pestaña) y un código aleatorio de visitante, solo para contar quién vuelve (se borra a los 12 meses). No identifican a la persona.</dd></div>
            <div><dt>Por cuánto tiempo</dt><dd>12 meses. Pasado ese plazo los eventos se eliminan automáticamente.</dd></div>
            <div><dt>Cómo rechazarla</dt><dd>En el aviso del primer ingreso elige «Rechazar». Puedes cambiar la decisión cuando quieras con «Preferencias de medición», en el pie de página. Si rechazas, no se guarda nada que te identifique y se borra lo que hubiera en este navegador. Rechazarla no limita ninguna función del sitio.</dd></div>
            <div><dt>Tus derechos</dt><dd>Como titular puedes conocer, actualizar, rectificar y suprimir tus datos, y revocar la autorización (Ley 1581 de 2012). Escríbenos por el <Link to="/buzon">buzón de sugerencias</Link> indicando «solicitud de información».</dd></div>
          </dl>
          <p>
            <button type="button" className="btn btn-secondary" onClick={abrirPreferenciasMedicion}>Cambiar mi decisión de medición</button>
            <span className="small muted" style={{ marginLeft: 12 }} aria-live="polite">Decisión actual: {consentimiento === 'medicion' ? 'solo medición' : consentimiento === 'rechazo' ? 'rechazada' : 'aún no has elegido'}.</span>
          </p>

          <div className="notice notice-info">
            <Icon name="info" />
            <span>En este prototipo todos los registros son sintéticos y se generan automáticamente con fines demostrativos. La medición real queda guardada solo en tu navegador.</span>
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
