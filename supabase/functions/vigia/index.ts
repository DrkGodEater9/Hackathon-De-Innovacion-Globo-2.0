// Edge Function «vigia» (6:00 y 13:00 desde pg_cron). El código vive en agente/ (docs/PLAN-VIGIA.md);
// antes de desplegar ejecuta `npm run supabase:construir` para generar ../_compartido/agente.bundle.js.
import { manejarVigia } from '../_compartido/agente.bundle.js';

Deno.serve((req: Request) => manejarVigia(req, (clave: string) => Deno.env.get(clave)));
