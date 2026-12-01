import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';

const PASOS = [
  { t: 'Crear una interacción', d: 'Desde «Nueva interacción», completa las cinco secciones: información, aliados internacionales, entidades distritales, impacto y avance. Puedes guardar un borrador y terminar después.' },
  { t: 'Enviar a revisión', d: 'Cuando todas las secciones estén completas, usa «Enviar a revisión». La interacción pasa a la Consejería (CDRI).' },
  { t: 'Revisión de la Consejería', d: 'El enlace de la Consejería revisa la calidad de la información. Puede devolverla con observaciones o validarla y enviarla al administrador.' },
  { t: 'Corregir lo devuelto', d: 'Si te devuelven una interacción, verás las observaciones en la parte superior del formulario. Ajusta y envía de nuevo.' },
  { t: 'Aprobación', d: 'El administrador aprueba la interacción. Desde ese momento queda en firme en los reportes.' },
  { t: 'Reportes', d: 'En «Reportes» eliges un rango de fechas y descargas el archivo para Excel con las columnas de la matriz de cooperación.' },
];

export default function Manual() {
  return (
    <div style={{ maxWidth: 860 }}>
      <div className="page-head">
        <div>
          <h1>Manual de usuario</h1>
          <p className="muted" style={{ margin: 0 }}>Guía rápida para registrar y gestionar interacciones en GLOBO.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => window.print()}><Icon name="download" size={18} /> Imprimir o guardar PDF</button>
      </div>
      <ol className="stack" style={{ listStyle: 'none', padding: 0 }}>
        {PASOS.map((p, i) => (
          <li key={p.t} className="card card-pad feature">
            <span className="avatar">{i + 1}</span>
            <div>
              <h2 style={{ fontSize: '1.05rem' }}>{p.t}</h2>
              <p className="muted" style={{ margin: 0 }}>{p.d}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="notice notice-info" style={{ marginTop: 20 }}>
        <Icon name="info" />
        <span>¿Dudas sobre qué registrar? Consulta <Link to="/acerca">Acerca de GLOBO</Link> para ver los tipos de interacción.</span>
      </div>
    </div>
  );
}
