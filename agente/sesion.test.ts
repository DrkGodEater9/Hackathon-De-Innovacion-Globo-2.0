import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { firmarToken, hashClave, iguales, llaveDocumento, tokenVencido, verificarToken, type Reclamaciones } from './sesion';

const hmac = (m: string, s: string) => createHmac('sha256', s).update(m, 'utf8').digest('hex');
const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const SECRETO = 'secreto-de-prueba-largo';
const AHORA = 1_800_000_000_000;
const r: Reclamaciones = { sub: 'U-001', rol: 'ENLACE_ENTIDAD', ent: 'EN-03', nom: 'Funcionario IDT', exp: AHORA + 3_600_000 };

describe('token de sesión', () => {
  it('un token recién firmado se verifica y devuelve las reclamaciones', () => {
    expect(verificarToken(firmarToken(r, SECRETO, hmac), SECRETO, hmac, AHORA)).toEqual(r);
  });
  it('rechaza otra clave de firma', () => {
    expect(verificarToken(firmarToken(r, SECRETO, hmac), 'otro-secreto', hmac, AHORA)).toBeNull();
  });
  it('rechaza un token vencido y lo reconoce como vencido (no como inválido)', () => {
    const t = firmarToken(r, SECRETO, hmac);
    expect(verificarToken(t, SECRETO, hmac, r.exp + 1)).toBeNull();
    expect(tokenVencido(t, SECRETO, hmac, r.exp + 1)).toBe(true);
    expect(tokenVencido(t, SECRETO, hmac, AHORA)).toBe(false);
  });
  it('un token manipulado no se considera vencido, solo inválido', () => {
    const t = firmarToken({ ...r, exp: AHORA - 1 }, SECRETO, hmac);
    expect(tokenVencido(t.slice(0, -2) + 'zz', SECRETO, hmac, AHORA)).toBe(false);
  });
  it('cambiar el rol dentro del token invalida la firma', () => {
    const t = firmarToken(r, SECRETO, hmac);
    const carga = encodeURIComponent(JSON.stringify({ ...r, rol: 'ADMIN' }));
    expect(verificarToken(`${carga}.${t.slice(t.lastIndexOf('.') + 1)}`, SECRETO, hmac, AHORA)).toBeNull();
  });
  it('rechaza basura, tipos equivocados y roles inexistentes', () => {
    for (const x of [undefined, null, 42, '', 'sin-punto', '.firma', 'a'.repeat(3000)]) expect(verificarToken(x, SECRETO, hmac, AHORA)).toBeNull();
    const rolFalso = firmarToken({ ...r, rol: 'SUPER' as never }, SECRETO, hmac);
    expect(verificarToken(rolFalso, SECRETO, hmac, AHORA)).toBeNull();
  });
  it('sin secreto configurado nada se verifica', () => {
    expect(verificarToken(firmarToken(r, '', hmac), '', hmac, AHORA)).toBeNull();
  });
});

describe('contraseñas y llaves', () => {
  it('iguales compara sin importar dónde difieren', () => {
    expect(iguales('abc', 'abc')).toBe(true);
    expect(iguales('abc', 'abd')).toBe(false);
    expect(iguales('abc', 'abcd')).toBe(false);
  });
  it('la llave del documento depende del secreto, del tipo y del número (sin importar mayúsculas ni espacios)', () => {
    const k = llaveDocumento(sha, SECRETO, 'Pasaporte', 'ab123456');
    expect(llaveDocumento(sha, SECRETO, 'Pasaporte', ' AB123456 ')).toBe(k);
    expect(llaveDocumento(sha, 'otro', 'Pasaporte', 'ab123456')).not.toBe(k);
    expect(llaveDocumento(sha, SECRETO, 'Cédula de ciudadanía', 'ab123456')).not.toBe(k);
    expect(k).not.toContain('123456');
  });
  it('el hash de la clave cambia con la sal y con la clave', () => {
    const h = hashClave(sha, 'sal1', 'clave-uno-segura');
    expect(hashClave(sha, 'sal2', 'clave-uno-segura')).not.toBe(h);
    expect(hashClave(sha, 'sal1', 'clave-dos-segura')).not.toBe(h);
    expect(hashClave(sha, 'sal1', 'clave-uno-segura')).toBe(h);
  });
});
