import { describe, expect, it } from 'vitest';
import { coincide, diasSinPedidos, estadoDe, etapaDe, iniciales, mesDe, pasaElFiltro, type Cliente } from './clientes';

const AHORA = new Date('2026-12-24T18:00:00Z').getTime();
const con = (p: Partial<Cliente> = {}): Cliente => ({
  id: 'c1', nombre: 'El Faro de Las Lisas', slug: 'el-faro', plan: 'ESTANDAR', planNombre: 'Estándar', etapa: 'paga',
  desde: '2026-10-01T00:00:00Z', mensualidad: 149, moneda: 'GTQ', pruebaDias: null, grupo: null,
  dueno: { id: 'u1', nombre: 'José Méndez', correo: 'jose@ejemplo.com' }, telefono: '5555-0147', whatsapp: '50255550147',
  correo: 'faro@ejemplo.com', personas: 2, ultimoAcceso: null, pedidos30: 60, venta30: 4000, visitas30: 300,
  serie: Array(30).fill(2), serieVenta: Array(30).fill(133), platillos: 40, recibePedidos: true, pcSinSenal: false,
  vencido: 0, vencidoDesde: null, porRevisar: null, ultimoPago: '2026-12-08T18:00:00Z', ...p,
});
const revision = { importe: 149, desde: '2026-12-24T15:00:00Z', enLinea: false };

describe('etapa', () => {
  const base = { esMuestra: false, status: 'active', cobroActivo: true, mensualidad: 149, enPrueba: false };
  it('una carta de muestra nunca es cliente, aunque tenga precio o esté en pausa', () => {
    expect(etapaDe({ ...base, esMuestra: true })).toBe('muestra');
    expect(etapaDe({ ...base, esMuestra: true, status: 'suspended' })).toBe('muestra');
  });
  it('pausado manda sobre lo que pague', () => expect(etapaDe({ ...base, status: 'suspended' })).toBe('pausado'));
  it('en prueba todavía no paga', () => expect(etapaDe({ ...base, cobroActivo: false, enPrueba: true })).toBe('prueba'));
  it('sin precio o con el cobro apagado no paga', () => {
    expect(etapaDe({ ...base, mensualidad: 0 })).toBe('gratis');
    expect(etapaDe({ ...base, cobroActivo: false })).toBe('gratis');
    expect(etapaDe(base)).toBe('paga');
  });
});

describe('cómo va', () => {
  const t = (p: Partial<Cliente>) => estadoDe(con(p), AHORA);
  it('primero lo que le cuesta ahora, luego el dinero', () => {
    expect(t({ pcSinSenal: true, vencido: 149 })).toEqual({ texto: 'PC sin señal', tono: 'mal' });
    expect(t({ platillos: 0 })).toEqual({ texto: 'Carta vacía', tono: 'ojo' });
    expect(t({ vencido: 149, vencidoDesde: '2026-12-12' })).toEqual({ texto: 'Debe Q149, 12 días', tono: 'ojo' });
    expect(t({ vencido: 149, porRevisar: revision }).texto).toBe('Pago por revisar');
    expect(t({}).texto).toMatch(/^Pagó el 8 dic/);
  });
  it('avisa si dejó de vender, no si nunca vendió por aquí', () => {
    const callado = [...Array(21).fill(4), ...Array(9).fill(0)];
    expect(t({ serie: callado }).texto).toBe('9 días sin pedidos');
    expect(t({ serie: Array(30).fill(0), pedidos30: 0 }).texto).toMatch(/^Pagó/);
    expect(t({ serie: callado, recibePedidos: false }).texto).toMatch(/^Pagó/);
  });
  it('la prueba y la pausa se dicen con palabras', () => {
    expect(t({ etapa: 'prueba', pruebaDias: 3 })).toEqual({ texto: 'Prueba, le quedan 3 días', tono: 'ojo' });
    expect(t({ etapa: 'prueba', pruebaDias: 1 }).texto).toBe('Prueba, último día');
    expect(t({ etapa: 'pausado', vencido: 298 }).texto).toBe('Pausado, debe Q298');
  });
  it('cuenta los días callados desde hoy hacia atrás', () => {
    expect(diasSinPedidos([1, 0, 0])).toBe(2);
    expect(diasSinPedidos([0, 0, 0])).toBe(3);
    expect(diasSinPedidos([0, 0, 5])).toBe(0);
  });
});

describe('listas y mes', () => {
  it('las muestras solo salen si se piden', () => {
    const m = con({ etapa: 'muestra' });
    expect(pasaElFiltro(m, 'todos')).toBe(false);
    expect(pasaElFiltro(m, 'atender')).toBe(false);
    expect(pasaElFiltro(m, 'muestra')).toBe(true);
  });
  it('busca sin tildes, por dueño, dirección web o teléfono', () => {
    for (const q of ['faro', 'LISAS', 'mendez', 'jose@', '5555-0147', '55550147', '+502 5555', '']) expect(coincide(con(), q), q).toBe(true);
    for (const q of ['pizza', '9999']) expect(coincide(con(), q), q).toBe(false);
  });
  it('el mes no suma muestras, ni dos veces lo que ya se está revisando', () => {
    const m = mesDe([con(), con({ vencido: 149 }), con({ vencido: 149, porRevisar: revision }), con({ etapa: 'muestra', vencido: 999 }), con({ etapa: 'prueba' })], 149);
    expect(m).toMatchObject({ esperado: 447, cobrado: 149, porRevisar: 149, vencido: 149 });
  });
  it('las iniciales saltan el artículo', () => {
    expect(iniciales('El Faro de Las Lisas')).toBe('LL');
    expect(iniciales('Rincón 502')).toBe('R');
    expect(iniciales('Comedor Ana')).toBe('CA');
    expect(iniciales('tacos')).toBe('T');
  });
});
