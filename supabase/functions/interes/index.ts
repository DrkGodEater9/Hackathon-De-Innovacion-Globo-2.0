// Edge Function «interes» (pública, sin sesión): filtro ciudadano «Me interesa para Bogotá».
// Requiere el secreto INTERES_SAL. No guarda IP, nombres ni correos: solo una huella diaria.
import { manejarInteres } from '../_compartido/agente.bundle.js';

Deno.serve((req: Request) => manejarInteres(req, (clave: string) => Deno.env.get(clave)));
