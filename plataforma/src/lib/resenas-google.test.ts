import { describe, expect, it } from 'vitest';
import {
  agradecimiento, avisaAlDueno, avisoCalificacionBaja, invitacionAComentar, invitacionAGoogle,
  normalizarEnlaceGoogle, whatsappAlCliente,
} from './resenas-google';

describe('reseñas en Google desde la encuesta', () => {
  it('acepta los enlaces de Google que da «Pedir reseñas» y les pone https', () => {
    expect(normalizarEnlaceGoogle('https://g.page/r/CbX123abc/review')).toEqual({ ok: true, url: 'https://g.page/r/CbX123abc/review' });
    expect(normalizarEnlaceGoogle('  g.page/r/CbX123abc/review ')).toEqual({ ok: true, url: 'https://g.page/r/CbX123abc/review' });
    expect(normalizarEnlaceGoogle('http://maps.app.goo.gl/abc')).toEqual({ ok: true, url: 'https://maps.app.goo.gl/abc' });
    expect(normalizarEnlaceGoogle('https://search.google.com/local/writereview?placeid=ChIJ123')).toMatchObject({ ok: true });
    expect(normalizarEnlaceGoogle('https://www.google.com.gt/maps/place/Rincon')).toMatchObject({ ok: true });
  });

  it('vacío quiere decir quitar el enlace', () => {
    expect(normalizarEnlaceGoogle('')).toEqual({ ok: true, url: null });
    expect(normalizarEnlaceGoogle('   ')).toEqual({ ok: true, url: null });
    expect(normalizarEnlaceGoogle(null)).toEqual({ ok: true, url: null });
  });

  it('rechaza lo que no es de Google, aunque lo imite', () => {
    expect(normalizarEnlaceGoogle('https://facebook.com/rincon502')).toMatchObject({ ok: false });
    expect(normalizarEnlaceGoogle('https://google.com.estafa.net/review')).toMatchObject({ ok: false });
    expect(normalizarEnlaceGoogle('https://notgoogle.com/x')).toMatchObject({ ok: false });
    expect(normalizarEnlaceGoogle('javascript:alert(1)')).toMatchObject({ ok: false });
    expect(normalizarEnlaceGoogle(`https://g.page/${'a'.repeat(600)}`)).toMatchObject({ ok: false });
  });

  it('la invitación a Google es la misma idea para cualquier calificación', () => {
    for (const n of [1, 2, 3, 4, 5]) expect(invitacionAGoogle(n)).toMatch(/^¿Quieres contarlo también en Google\?/);
  });

  it('con 1 a 3 estrellas pregunta qué salió mal', () => {
    expect(invitacionAComentar(2, 'Rincón 502')).toBe('¿Qué salió mal? Rincón 502 lo lee en este momento');
    expect(invitacionAComentar(3, 'Rincón 502')).toContain('¿Qué salió mal?');
    expect(invitacionAComentar(5, 'Rincón 502')).toBe('Comentario opcional…');
  });

  it('agradece por el primer nombre y solo promete el aviso cuando lo hay', () => {
    expect(agradecimiento(5, 'Ana López', 'Rincón 502')).toEqual({ titulo: '¡Gracias, Ana!', detalle: 'Le pasamos tu calificación a Rincón 502.' });
    expect(agradecimiento(2, 'Ana López', 'Rincón 502')).toEqual({ titulo: 'Gracias por decírnoslo, Ana', detalle: 'Rincón 502 ya lo recibió en su teléfono.' });
    expect(agradecimiento(3, '', 'Rincón 502').titulo).toBe('¡Gracias!');
  });

  it('avisa al dueño solo con 1 o 2 estrellas', () => {
    expect([1, 2, 3, 4, 5].map(avisaAlDueno)).toEqual([true, true, false, false, false]);
  });

  it('el aviso dice quién, cuánto, qué pedido y abre las bajas', () => {
    expect(avisoCalificacionBaja({ calificacion: 2, nombre: 'Ana López', numero: '#121', comentario: 'La hamburguesa llegó fría.' })).toEqual({
      title: '2★ de Ana · pedido #121',
      body: '«La hamburguesa llegó fría.» Toca para verla.',
      tag: 'calificacion-baja',
      url: '/admin/encuestas?filtro=bajas',
    });
    expect(avisoCalificacionBaja({ calificacion: 1 }).title).toBe('1★ de Un cliente');
  });

  it('WhatsApp al cliente solo si dejó teléfono', () => {
    const url = whatsappAlCliente('5555 1234', 'Ana López', 'Rincón 502');
    expect(url).toMatch(/^https:\/\/wa\.me\/50255551234\?text=/);
    expect(decodeURIComponent(url!.split('text=')[1])).toContain('Hola Ana, te escribimos de Rincón 502');
    expect(whatsappAlCliente(null, 'Ana', 'Rincón 502')).toBeNull();
  });
});
