// Edge Function «cargar-ofertas». El código vive en agente/ (TypeScript compartido con el servidor local);
// antes de desplegar ejecuta `npm run supabase:construir` para generar ../_compartido/agente.bundle.js.
import { manejarCargaOfertas } from '../_compartido/agente.bundle.js';

Deno.serve((req: Request) => manejarCargaOfertas(req, (clave: string) => Deno.env.get(clave)));
