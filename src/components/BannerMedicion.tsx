import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { guardarConsentimiento, reiniciarConsentimiento } from '../lib/analitica/consentimiento';
import { useConsentimiento } from '../lib/analitica/react';

let pedirFoco = false;

/** Vuelve a mostrar el banner (desde «Preferencias de medición» del pie de página) y le pasa el foco. */
export function abrirPreferenciasMedicion() {
  pedirFoco = true;
  reiniciarConsentimiento();
}

/** Aviso de medición del primer ingreso. Sin elegir, no se guarda nada que identifique a la persona. */
export function BannerMedicion() {
  const consentimiento = useConsentimiento();
  const titulo = useRef<HTMLHeadingElement>(null);
  const visible = consentimiento === null;
  useEffect(() => { if (visible && pedirFoco) { pedirFoco = false; titulo.current?.focus(); } }, [visible]);
  if (!visible) return null;
  return (
    <section className="banner-medicion" role="region" aria-labelledby="banner-medicion-t">
      <div className="container">
        <div>
          <h2 id="banner-medicion-t" tabIndex={-1} ref={titulo} style={{ fontSize: '1rem', margin: 0 }}>Medición de uso, sin datos personales</h2>
          <p className="small" style={{ margin: '4px 0 0' }}>
            Medimos cómo se usa GLOBO (páginas vistas, búsquedas, descargas) para mejorarlo. Es una medición propia: no usamos Google Analytics ni
            herramientas de terceros, no guardamos tu IP, tu documento ni lo que escribes en los formularios, y los datos se borran a los 12 meses.
            Puedes rechazarla y seguir usando todo el sitio. <Link to="/acerca#datos">Leer la política de tratamiento de datos</Link>.
          </p>
        </div>
        <div className="row banner-medicion-acciones">
          <button type="button" className="btn btn-primary" data-testid="medicion-aceptar" onClick={() => guardarConsentimiento('medicion')}>Solo medición</button>
          <button type="button" className="btn btn-secondary" data-testid="medicion-rechazar" onClick={() => guardarConsentimiento('rechazo')}>Rechazar</button>
        </div>
      </div>
    </section>
  );
}
