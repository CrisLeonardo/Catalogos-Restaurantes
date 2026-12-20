import { describe, expect, it } from 'vitest';
import {
  hasModuleEntitlement,
  hasPlanFeature,
  isModuleIncluded,
  isUpgrade,
  nextPlan,
  mesasHabilitadas,
  planPermiteTomarPedido,
  withPlanFloor,
} from './plans';

/* ── Titularidad de módulos ─────────────────────────────────────
   Bug real que motiva estos tests: Premium entregaba 4 de 7 módulos
   incluidos porque restaurants.modules (jsonb, editado a mano) no
   coincidía con lo que plans.ts prometía. La regla es "el plan manda". */
describe('isModuleIncluded / hasModuleEntitlement', () => {
  it('Premium incluye los 7 módulos a la carta sin costo', () => {
    for (const key of ['llamada_mesero', 'encuestas', 'cupones', 'loyalty', 'recetas', 'reservaciones', 'lista_espera'] as const) {
      expect(isModuleIncluded('PREMIUM', key)).toBe(true);
    }
  });

  it('Básico y Estándar no incluyen ningún módulo a la carta', () => {
    expect(isModuleIncluded('BASICO', 'loyalty')).toBe(false);
    expect(isModuleIncluded('ESTANDAR', 'loyalty')).toBe(false);
  });

  it('hasModuleEntitlement da acceso si el plan lo incluye, aunque el jsonb no lo tenga', () => {
    expect(hasModuleEntitlement('PREMIUM', null, 'loyalty')).toBe(true);
    expect(hasModuleEntitlement('PREMIUM', {}, 'loyalty')).toBe(true);
  });

  it('hasModuleEntitlement también da acceso si Leogin lo activó manualmente fuera del plan', () => {
    expect(hasModuleEntitlement('BASICO', { loyalty: true }, 'loyalty')).toBe(true);
  });

  it('sin plan incluido ni compra a la carta, no hay acceso', () => {
    expect(hasModuleEntitlement('BASICO', { loyalty: false }, 'loyalty')).toBe(false);
    expect(hasModuleEntitlement('BASICO', null, 'loyalty')).toBe(false);
  });

  it('plan ausente/nulo se trata como BASICO (el más restrictivo)', () => {
    expect(hasModuleEntitlement(null, null, 'loyalty')).toBe(false);
    expect(hasModuleEntitlement(undefined, null, 'loyalty')).toBe(false);
  });
});

describe('withPlanFloor', () => {
  it('BASICO no fuerza ninguna bandera además de catalog', () => {
    expect(withPlanFloor('BASICO', {})).toEqual({ catalog: true });
  });

  it('Premium fuerza todas sus banderas y módulos incluidos', () => {
    const out = withPlanFloor('PREMIUM', {});
    expect(out.orders).toBe(true);
    expect(out.whatsapp_notify).toBe(true);
    expect(out.finanzas).toBe(true);
    expect(out.analitica).toBe(true);
    expect(out.loyalty).toBe(true);
    expect(out.reservaciones).toBe(true);
  });

  it('nunca apaga algo que ya estaba encendido a mano', () => {
    const out = withPlanFloor('BASICO', { proveedores: true });
    expect(out.proveedores).toBe(true);
  });

  it('el piso gana aunque el jsonb lo traiga apagado (el bug original)', () => {
    const out = withPlanFloor('PREMIUM', { loyalty: false });
    expect(out.loyalty).toBe(true);
  });
});

describe('hasPlanFeature', () => {
  it('Estándar ya incluye finanzas (piso del plan)', () => {
    expect(hasPlanFeature('ESTANDAR', null, 'finanzas')).toBe(true);
  });

  it('Básico no incluye finanzas por defecto', () => {
    expect(hasPlanFeature('BASICO', null, 'finanzas')).toBe(false);
  });

  it('un override manual en modules puede dar la función aunque el plan no la incluya', () => {
    expect(hasPlanFeature('BASICO', { finanzas: true }, 'finanzas')).toBe(true);
  });

  it('un código de plan inválido/corrupto cae a BASICO en vez de reventar', () => {
    expect(hasPlanFeature('NO_EXISTE', null, 'orders')).toBe(false);
  });
});

describe('isUpgrade / nextPlan', () => {
  it('Premium es upgrade sobre Básico', () => {
    expect(isUpgrade('BASICO', 'PREMIUM')).toBe(true);
  });

  it('Básico no es upgrade sobre Premium', () => {
    expect(isUpgrade('PREMIUM', 'BASICO')).toBe(false);
  });

  it('el mismo plan no cuenta como upgrade', () => {
    expect(isUpgrade('PREMIUM', 'PREMIUM')).toBe(false);
  });

  it('nextPlan avanza dentro de los planes públicos', () => {
    expect(nextPlan('BASICO')).toBe('EN_LINEA');
    expect(nextPlan('EN_LINEA')).toBe('ESTANDAR');
    expect(nextPlan('ESTANDAR')).toBe('PREMIUM');
  });

  it('nextPlan no ofrece nada después del último plan público', () => {
    expect(nextPlan('PREMIUM')).toBeNull();
  });

  it('nextPlan no recomienda planes pausados (fuera de PUBLIC_PLANS)', () => {
    expect(nextPlan('PRO')).toBeNull();
  });
});

describe('cambiar de plan desde el panel', () => {
  it('bajar de Premium a Emprendedor apaga lo que ya no paga', async () => {
    const { modulosAlCambiarDePlan } = await import('./plans');
    const premium = { catalog: true, orders: true, whatsapp_notify: true, finanzas: true, analitica: true, inventario: true, personal: true, loyalty: true, cupones: true, reservaciones: true, multi_branch: false };
    const m = modulosAlCambiarDePlan('PREMIUM', 'EN_LINEA', premium);
    expect(m.orders).toBe(true);
    expect(m.whatsapp_notify).toBe(true);
    expect(m.finanzas).toBe(true);
    expect(m.inventario).toBe(true);
    expect(m.personal).toBe(false);
    expect(m.analitica).toBe(false);
    expect(m.loyalty).toBe(false);
    expect(m.cupones).toBe(true);
    expect(m.multi_branch).toBe(false);
  });

  it('subir de En línea a Premium trae lo incluido', async () => {
    const { modulosAlCambiarDePlan } = await import('./plans');
    const m = modulosAlCambiarDePlan('EN_LINEA', 'PREMIUM', { catalog: true, orders: true, whatsapp_notify: true });
    expect(m.analitica).toBe(true);
    expect(m.loyalty).toBe(true);
    expect(m.reservaciones).toBe(true);
  });

  it('los modos de pedido se ajustan al plan nuevo', async () => {
    const { modosAlCambiarDePlan } = await import('./plans');
    expect(modosAlCambiarDePlan('EN_LINEA', ['dine_in', 'pickup', 'delivery'])).toEqual(['dine_in', 'pickup', 'delivery']);
    expect(modosAlCambiarDePlan('EN_LINEA', ['dine_in'])).toEqual(['dine_in']);
    expect(modosAlCambiarDePlan('ESTANDAR', ['dine_in', 'pickup', 'delivery'])).toEqual(['dine_in', 'pickup', 'delivery']);
    expect(modosAlCambiarDePlan('PREMIUM', ['pickup'])).toEqual(['pickup']);
    expect(modosAlCambiarDePlan('BASICO', ['delivery'])).toEqual(['pickup']);
  });

  it('avisa lo que se pierde al bajar y nada al subir', async () => {
    const { loQueSePierde } = await import('./plans');
    const bajar = loQueSePierde('PREMIUM', 'EN_LINEA');
    expect(bajar).toContain('Mesas por encima del cupo de 5');
    expect(bajar).toContain('Pantalla de cocina');
    expect(bajar).not.toContain('Reportes financieros y corte de caja');
    expect(loQueSePierde('EN_LINEA', 'PREMIUM')).toEqual([]);
  });
});

describe('mostrador', () => {
  it('Estándar lo trae y los planes superiores lo heredan', async () => {
    const { tieneMostrador } = await import('./plans');
    expect(tieneMostrador('BASICO')).toBe(false);
    expect(tieneMostrador('EN_LINEA')).toBe(true);
    expect(tieneMostrador('ESTANDAR')).toBe(true);
    expect(tieneMostrador('PREMIUM')).toBe(true);
    expect(tieneMostrador('PRO')).toBe(true);
    expect(tieneMostrador(null)).toBe(false);
  });
});

describe('loQueSePierde', () => {
  it('de Básico a En línea no anuncia que se pierde comer en local', async () => {
    const { loQueSePierde } = await import('./plans');
    expect(loQueSePierde('BASICO', 'EN_LINEA')).not.toContain('Pedidos para comer en local');
    expect(loQueSePierde('ESTANDAR', 'EN_LINEA')).toContain('Mesas por encima del cupo de 5');
    expect(loQueSePierde('ESTANDAR', 'EN_LINEA')).not.toContain('Pedidos para comer en local');
  });
});


describe('mesas y accesos de servicio', () => {
  it('respeta el cupo sin consumir la cantidad guardada', () => {
    expect(mesasHabilitadas('BASICO', 20)).toBe(0);
    expect(mesasHabilitadas('EN_LINEA', 20)).toBe(5);
    expect(mesasHabilitadas('ESTANDAR', 32)).toBe(10);
    expect(mesasHabilitadas('ESTANDAR', 3)).toBe(3);
    expect(mesasHabilitadas('PREMIUM', 51)).toBe(51);
  });
  it('el dueño de Emprendedor puede tomar pedidos y el mesero necesita Estándar', () => {
    expect(planPermiteTomarPedido('EN_LINEA', 'RESTAURANT_OWNER')).toBe(true);
    expect(planPermiteTomarPedido('EN_LINEA', 'RESTAURANT_STAFF')).toBe(false);
    expect(planPermiteTomarPedido('ESTANDAR', 'RESTAURANT_STAFF')).toBe(true);
    expect(planPermiteTomarPedido('BASICO', 'RESTAURANT_OWNER')).toBe(false);
  });
});
