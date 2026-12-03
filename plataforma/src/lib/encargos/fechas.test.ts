import { describe, expect, it } from 'vitest';
import {
  armarWhatsappPropuesta,
  calcularDiasEncargo,
  etiquetaAnticipacion,
} from './fechas';

describe('encargos · cálculo de fechas y cupo diario', () => {
  const baseMs = Date.UTC(2026, 11, 2, 18, 0, 0); // 2 dic 2026 12:00 p. m. GT

  it('respeta las horas mínimas de anticipación y marca días llenos o bloqueados', () => {
    const dias = calcularDiasEncargo({
      ahoraMs: baseMs,
      timezone: 'America/Guatemala',
      anticipacionHoras: 48,
      maxDiasAdelante: 14,
      cupoDiario: 3,
      fechasBloqueadas: ['2026-12-07'],
      ocupacionPorFecha: {
        '2026-12-05': 2,
        '2026-12-06': 3,
      },
    });

    // 2 dic + 48 h -> empieza en 2026-12-04
    expect(dias[0]?.fecha).toBe('2026-12-04');
    expect(dias[0]?.estado).toBe('disponible');
    expect(dias.find((d) => d.fecha === '2026-12-05')?.estado).toBe('pocos');
    expect(dias.find((d) => d.fecha === '2026-12-06')?.estado).toBe('lleno');
    expect(dias.find((d) => d.fecha === '2026-12-07')?.estado).toBe('bloqueado');
  });

  it('formatea la anticipación y el enlace de WhatsApp con el seguimiento', () => {
    expect(etiquetaAnticipacion(48)).toBe('2 días de anticipación');
    expect(etiquetaAnticipacion(36)).toBe('36 h de anticipación');

    const wa = armarWhatsappPropuesta({
      telefonoCliente: '5512 8890',
      nombreCliente: 'María López',
      nombreRestaurante: 'Rincón 502',
      folio: 4,
      titulo: 'Cheesecake entero de fresa',
      fechaLarga: 'viernes 5 de diciembre',
      precioTexto: 'Q265.00',
      nota: 'Se aparta con 50 % de anticipo.',
      enlaceSeguimiento: 'http://rincon502.localhost:3000/encargo/abc-123',
    });

    expect(wa).toContain('https://wa.me/50255128890?text=');
    expect(decodeURIComponent(wa!)).toContain('#E-004');
    expect(decodeURIComponent(wa!)).toContain('Q265.00');
  });
});
