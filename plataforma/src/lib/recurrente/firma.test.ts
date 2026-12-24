import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { firmaValida } from './firma';

const SECRETO = `whsec_${Buffer.from('una llave de prueba').toString('base64')}`;
const CUERPO = '{"event_type":"intent.succeeded"}';
const AHORA = 1_798_000_000_000;

function firmar(cuerpo = CUERPO, { fecha = AHORA / 1000, secreto = SECRETO } = {}) {
  const llave = Buffer.from(secreto.slice(6), 'base64');
  const valor = crypto.createHmac('sha256', llave).update(`msg_1.${fecha}.${cuerpo}`).digest('base64');
  return new Headers({ 'svix-id': 'msg_1', 'svix-timestamp': String(fecha), 'svix-signature': `v1,${valor}` });
}

describe('firma de los avisos de Recurrente', () => {
  it('acepta el aviso bien firmado', () => {
    expect(firmaValida(CUERPO, firmar(), SECRETO, AHORA)).toBe(true);
  });

  it('acepta el ejemplo publicado por Svix', () => {
    // docs.svix.com/receiving/verifying-payloads/how-manual
    const cabeceras = new Headers({
      'svix-id': 'msg_p5jXN8AQM9LWM0D4loKWxJek',
      'svix-timestamp': '1614265330',
      'svix-signature': 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=',
    });
    expect(firmaValida('{"test": 2432232314}', cabeceras, 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw', 1614265330_000)).toBe(true);
  });

  it('acepta si una de varias firmas es la buena (cambio de secreto)', () => {
    const h = firmar();
    h.set('svix-signature', `v1,${Buffer.alloc(32).toString('base64')} ${h.get('svix-signature')}`);
    expect(firmaValida(CUERPO, h, SECRETO, AHORA)).toBe(true);
  });

  it.each([
    ['el cuerpo cambió', `${CUERPO} `, firmar()],
    ['lo firmó otro', CUERPO, firmar(CUERPO, { secreto: `whsec_${Buffer.from('otra llave').toString('base64')}` })],
    ['es de hace seis minutos', CUERPO, firmar(CUERPO, { fecha: AHORA / 1000 - 360 })],
    ['viene del futuro', CUERPO, firmar(CUERPO, { fecha: AHORA / 1000 + 360 })],
    ['no trae firma', CUERPO, new Headers()],
  ])('rechaza cuando %s', (_, cuerpo, cabeceras) => {
    expect(firmaValida(cuerpo, cabeceras, SECRETO, AHORA)).toBe(false);
  });

  it('rechaza todo con un secreto vacío', () => {
    expect(firmaValida(CUERPO, firmar(), 'whsec_', AHORA)).toBe(false);
  });
});
