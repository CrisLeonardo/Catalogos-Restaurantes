import { describe, expect, it } from 'vitest';
import { antiguedad, armarCola, type CobroDeRestaurante, type EstadoGuardado } from './cola';
import type { SaludRestaurante } from '@/lib/client-health';
import type { Prospecto } from './prospectos';

const AHORA = new Date('2026-11-18T18:00:00Z').getTime();
const RID = '11111111-1111-4111-8111-111111111111';
const RID2 = '22222222-2222-4222-8222-222222222222';

function rest(p: Partial<SaludRestaurante> = {}): SaludRestaurante {
  return {
    restaurantId: RID, nombre: 'Rincón 502', creadoEn: '2026-08-04T12:00:00Z', pedidosActivos: true,
    ultimoPedidoEn: '2026-11-18T17:00:00Z', platillos: 30, pcActiva: false, pcVistoEn: null,
    impresionesFallidas24h: 0, horario: null, excepciones: null, zonaHoraria: 'America/Guatemala',
    ...p,
  };
}

function cobro(p: Partial<CobroDeRestaurante> = {}): CobroDeRestaurante {
  return {
    restaurantId: RID2, nombre: 'Comedor Ana', activo: true, planNombre: 'Estándar', moneda: 'GTQ',
    vencido: 398, vencidoDesde: '2026-11-13', sinTarifa: false, pruebaDias: null, porRevisar: null, ...p,
  };
}

describe('las visitas por hacer', () => {
  const p = { id: 'p1', nombre: 'Café La Esquina', tipo: 'Cafetería', lugar: 'Jutiapa', etapa: 'carta', sigue: 'Volver con el QR', volverEl: '2026-11-18' } as Prospecto;

  it('la de hoy va en «Ahora» y abre la hoja del prospecto', () => {
    const { asuntos } = armar({ prospectos: [p, { ...p, id: 'p2', volverEl: '2026-11-20' }, { ...p, id: 'p3', volverEl: '2026-12-20' }] });
    expect(asuntos.map((a) => [a.clave, a.cuando])).toEqual([['visita:p1', 'ahora'], ['visita:p2', 'semana']]);
    expect(asuntos[0]).toMatchObject({ tipo: 'visita', href: '/super/ventas?p=p1', mensaje: null, plazo: 'hoy', frase: 'Volver con el QR. Cafetería en Jutiapa.' });
  });
});

const armar = (p: Partial<Parameters<typeof armarCola>[0]> = {}) => armarCola({
  restaurantes: [], cuentas: [], cobros: [], guardados: new Map<string, EstadoGuardado>(), ahora: AHORA, ...p,
});

describe('armarCola', () => {
  it('junta la PC caída y las comandas sin imprimir del mismo local en un asunto, y va en «Ahora»', () => {
    const { asuntos } = armar({
      restaurantes: [rest({ pcActiva: true, pcVistoEn: '2026-11-18T17:40:00Z', impresionesFallidas24h: 4 })],
      duenos: new Map([[RID, 'Marta Lidia Coc']]),
    });
    expect(asuntos).toHaveLength(1);
    expect(asuntos[0]).toMatchObject({
      cuando: 'ahora', boton: 'Escribirle',
      frase: 'Su PC no responde y está en horario de servicio. 4 comandas no se imprimieron en las últimas 24 horas.',
    });
    expect(asuntos[0].evidencia).toHaveLength(2);
    expect(asuntos[0].mensaje).toMatch(/^Hola Marta, te escribo de Leogin\. .*con internet\? .*con papel\?$/);
  });

  it('una PC que lleva días sin conectarse no es una emergencia', () => {
    const { asuntos } = armar({ restaurantes: [rest({ pcActiva: true, pcVistoEn: '2026-11-10T17:40:00Z' })] });
    expect(asuntos[0].cuando).toBe('calma');
  });

  it('un cobro vencido va en «Esta semana», con su antigüedad y el mensaje escrito', () => {
    const { asuntos } = armar({ cobros: [cobro()] });
    expect(asuntos[0]).toMatchObject({ cuando: 'semana', boton: 'Recordar pago', frase: 'Debe Q398.00 desde el 13 de noviembre.' });
    expect(asuntos[0].mensaje).toContain('Q398.00');
    expect(antiguedad(asuntos[0].desde, AHORA)).toBe('5 días');
  });

  it('si ya mandó su comprobante se revisa el pago, no se le recuerda que debe', () => {
    const { asuntos } = armar({ cobros: [cobro({ porRevisar: { importe: 398, desde: '2026-11-18T15:00:00Z', enLinea: false } })] });
    expect(asuntos).toHaveLength(1);
    expect(asuntos[0]).toMatchObject({ cuando: 'ahora', tipo: 'revision', boton: 'Revisar pago', mensaje: null });
  });

  it('un pago por revisar se ve aunque el local esté en pausa; lo que debe, no', () => {
    const pausado = { activo: false };
    expect(armar({ cobros: [cobro(pausado)] }).asuntos).toHaveLength(0);
    expect(armar({ cobros: [cobro({ ...pausado, porRevisar: { importe: 149, desde: '2026-11-18T15:00:00Z', enLinea: true } })] }).asuntos).toHaveLength(1);
  });

  it('la prueba por terminar dice cuánto le queda', () => {
    const { asuntos } = armar({ cobros: [cobro({ vencido: 0, vencidoDesde: null, pruebaDias: 3 })] });
    expect(asuntos[0]).toMatchObject({ cuando: 'semana', plazo: 'quedan 3 días', frase: 'Su prueba termina en 3 días.' });
    expect(armar({ cobros: [cobro({ vencido: 0, pruebaDias: 9 })] }).asuntos).toHaveLength(0);
  });

  it('resuelto con la misma evidencia no vuelve; con otra evidencia vuelve marcado', () => {
    const { firma } = armar({ cobros: [cobro()] }).asuntos[0];
    const guardados = new Map<string, EstadoGuardado>([[`cobranza:${RID2}`, { estado: 'resuelto', hasta: null, motivo: null, evidencia: firma }]]);
    expect(armar({ cobros: [cobro()], guardados })).toMatchObject({ asuntos: [], resueltos: 1 });
    expect(armar({ cobros: [cobro({ vencido: 747 })], guardados }).asuntos[0].volvio).toBe('evidencia');
  });

  it('pospuesto se aparta hasta su fecha y luego vuelve', () => {
    const { firma } = armar({ cobros: [cobro()] }).asuntos[0];
    const guardados = new Map<string, EstadoGuardado>([[`cobranza:${RID2}`, {
      estado: 'pospuesto', hasta: '2026-11-20T12:00:00Z', motivo: 'Espera un pago', evidencia: firma,
    }]]);
    const antes = armar({ cobros: [cobro()], guardados });
    expect(antes.asuntos).toHaveLength(0);
    expect(antes.pospuestos[0].motivo).toBe('Espera un pago');
    const despues = armar({ cobros: [cobro()], guardados, ahora: new Date('2026-11-21T00:00:00Z').getTime() });
    expect(despues.asuntos[0].volvio).toBe('fecha');
  });

  it('sin pedidos es seguimiento, sin prisa', () => {
    const { asuntos } = armar({ restaurantes: [rest({ ultimoPedidoEn: '2026-11-09T12:00:00Z' })] });
    expect(asuntos[0]).toMatchObject({ tipo: 'seguimiento', cuando: 'calma', frase: 'Lleva 9 días sin pedidos.' });
  });

  it('una cuenta a medias se ve, sin mensaje de WhatsApp porque no hay teléfono', () => {
    const { asuntos } = armar({ cuentas: [{ userId: 'u1', email: 'ana@ejemplo.com', nombre: 'Ana', creadaEn: '2026-11-15T12:00:00Z' }] });
    expect(asuntos[0]).toMatchObject({ nombre: 'Ana', boton: 'Ver cuenta', mensaje: null, href: '/super/cuentas/u1' });
  });

  it('pone primero lo de «Ahora»', () => {
    const { asuntos } = armar({ restaurantes: [rest({ pcActiva: true, pcVistoEn: '2026-11-18T17:30:00Z' })], cobros: [cobro()] });
    expect(asuntos.map((a) => a.cuando)).toEqual(['ahora', 'semana']);
  });
});

describe('antiguedad', () => {
  it('dice minutos, horas o días', () => {
    expect(antiguedad('2026-11-18T17:40:00Z', AHORA)).toBe('hace 20 min');
    expect(antiguedad('2026-11-18T15:00:00Z', AHORA)).toBe('hace 3 h');
    expect(antiguedad('2026-11-17T12:00:00Z', AHORA)).toBe('1 día');
    expect(antiguedad(null, AHORA)).toBeNull();
  });
});
