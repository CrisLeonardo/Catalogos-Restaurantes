import type { LogRow } from '@/lib/db/super-admin-log';
import { fmtMoney } from '@/lib/money';
import { PLANS, type PlanCode } from '@/lib/plans';
import type { AccionSuper } from '@/lib/super-admin-log';

/* ============================================================
   LA BITÁCORA EN PALABRAS — qué dice cada nota y en qué grupo va
   ------------------------------------------------------------
   Dos redacciones: con a quién se le hizo («Repuso la contraseña de Ana»)
   y sin él, para la ficha de esa persona, donde ya se sabe.

   El tipo es `Record<AccionSuper, …>` a propósito: una acción nueva sin su
   frase no compila. Si no, la fila enseñaría el nombre interno.
   ============================================================ */

export type GrupoDeNotas = 'dinero' | 'accesos' | 'paneles';

type Frase = {
  con: string; solo: string; grupo?: GrupoDeNotas;
  /** Hizo desaparecer a quién se le hizo: enlazar ahí lleva a un 404. */
  borra?: true;
};

const FRASES: Record<AccionSuper, Frase> = {
  'cuenta.contrasena': { con: 'Repuso la contraseña de', solo: 'Repuso la contraseña', grupo: 'accesos' },
  'cuenta.correo': { con: 'Corrigió el correo de', solo: 'Corrigió el correo', grupo: 'accesos' },
  'cuenta.enlace-recuperacion': { con: 'Mandó el enlace de recuperación a', solo: 'Mandó el enlace de recuperación', grupo: 'accesos' },
  'cuenta.verificado': { con: 'Dio por bueno el correo de', solo: 'Dio su correo por bueno', grupo: 'accesos' },
  'cuenta.suspender': { con: 'Suspendió la cuenta de', solo: 'Suspendió su cuenta', grupo: 'accesos' },
  'cuenta.reactivar': { con: 'Reactivó la cuenta de', solo: 'Reactivó su cuenta', grupo: 'accesos' },
  'cuenta.borrar': { con: 'Borró la cuenta de', solo: 'Borró esta cuenta', grupo: 'accesos', borra: true },
  'acceso.crear': { con: 'Creó el acceso', solo: 'Creó un acceso', grupo: 'accesos' },
  'acceso.dar': { con: 'Dio acceso a', solo: 'Le dio acceso al restaurante', grupo: 'accesos' },
  'acceso.rol': { con: 'Cambió el papel de', solo: 'Cambió su papel', grupo: 'accesos' },
  'acceso.contrasena': { con: 'Repuso la contraseña del acceso', solo: 'Repuso la contraseña de su acceso', grupo: 'accesos' },
  'acceso.pin': { con: 'Cambió el PIN de', solo: 'Cambió su PIN', grupo: 'accesos' },
  'acceso.quitar': { con: 'Quitó el acceso', solo: 'Quitó su acceso', grupo: 'accesos', borra: true },
  'panel.entrar': { con: 'Entró a mirar el panel de', solo: 'Entró a mirar su panel', grupo: 'paneles' },
  'panel.cambios': { con: 'Pidió hacer cambios en el panel de', solo: 'Pidió hacer cambios en su panel', grupo: 'paneles' },
  'panel.salir': { con: 'Salió del panel de', solo: 'Salió de su panel', grupo: 'paneles' },
  'restaurante.borrar': { con: 'Borró el restaurante', solo: 'Borró su restaurante', borra: true },
  'restaurante.cobros-guardados': { con: 'Guardó los cobros de Leogin de', solo: 'Guardó sus cobros de Leogin', grupo: 'dinero', borra: true },
  'restaurante.plan': { con: 'Cambió el plan de', solo: 'Cambió el plan', grupo: 'dinero' },
  'restaurante.estado': { con: 'Cambió el estado de', solo: 'Cambió el estado' },
  'grupo.borrar': { con: 'Borró el grupo', solo: 'Borró un grupo', borra: true },
  'cobro.aprobar': { con: 'Aprobó el comprobante de pago de', solo: 'Aprobó un comprobante de pago', grupo: 'dinero' },
  'cobro.rechazar': { con: 'Rechazó el comprobante de pago de', solo: 'Rechazó un comprobante de pago', grupo: 'dinero' },
  'cobro.en-linea-resuelto': { con: 'Resolvió el pago en línea de', solo: 'Resolvió un pago en línea', grupo: 'dinero' },
  'restaurante.crear': { con: 'Creó el restaurante', solo: 'Creó el restaurante' },
  'restaurante.duplicar': { con: 'Creó una copia:', solo: 'Creó una copia' },
  'restaurante.datos': { con: 'Cambió los datos de', solo: 'Cambió sus datos' },
  'restaurante.apariencia': { con: 'Cambió la apariencia de', solo: 'Cambió la apariencia' },
  'restaurante.canales': { con: 'Cambió cómo recibe pedidos', solo: 'Cambió cómo recibe pedidos' },
  'grupo.agregar': { con: 'Metió en un grupo a', solo: 'Lo metió en un grupo' },
  'grupo.sacar': { con: 'Sacó de su grupo a', solo: 'Lo sacó de su grupo' },
  'cobro.configurar': { con: 'Cambió el cobro de', solo: 'Cambió su cobro', grupo: 'dinero' },
  'cobro.precio-vigente': { con: 'Pasó al precio vigente a', solo: 'Lo pasó al precio vigente', grupo: 'dinero' },
  'cobro.crear': { con: 'Creó un cobro para', solo: 'Creó un cobro', grupo: 'dinero' },
  'cobro.generar-mes': { con: 'Generó los cobros del mes', solo: 'Generó los cobros del mes', grupo: 'dinero' },
  'cobro.pagado': { con: 'Registró un pago de', solo: 'Registró un pago', grupo: 'dinero' },
  'cobro.reabrir': { con: 'Volvió a dejar pendiente un pago de', solo: 'Volvió a dejar pendiente un pago', grupo: 'dinero' },
  'cobro.anular': { con: 'Anuló un cobro de', solo: 'Anuló un cobro', grupo: 'dinero' },
  'cobro.habilitar': { con: 'Habilitó, sin haber pagado, a', solo: 'Lo habilitó sin haber pagado', grupo: 'dinero' },
  'ajustes.precios': { con: 'Cambió', solo: 'Cambió los precios', grupo: 'dinero' },
  'ajustes.contacto': { con: 'Cambió', solo: 'Cambió tu contacto' },
  'ajustes.portada': { con: 'Cambió', solo: 'Cambió la portada de la web' },
  'plantilla.guardar': { con: 'Guardó la plantilla', solo: 'Guardó una plantilla' },
  'plantilla.borrar': { con: 'Borró la plantilla', solo: 'Borró una plantilla' },
  'llave.crear': { con: 'Creó la llave', solo: 'Creó una llave', grupo: 'accesos' },
  'llave.revocar': { con: 'Apagó una llave', solo: 'Apagó una llave', grupo: 'accesos' },
  'cola.posponer': { con: 'Pospuso un pendiente de', solo: 'Pospuso un pendiente' },
  'cola.resolver': { con: 'Dio por resuelto un pendiente de', solo: 'Dio por resuelto un pendiente' },
  'cola.reabrir': { con: 'Reabrió un pendiente de', solo: 'Reabrió un pendiente' },
  'cola.nota': { con: 'Anotó algo sobre', solo: 'Dejó una nota' },
  'prospecto.crear': { con: 'Agregó como prospecto a', solo: 'Agregó un prospecto' },
  'prospecto.cambiar': { con: 'Cambió los datos del prospecto', solo: 'Cambió un prospecto' },
  'prospecto.visita': { con: 'Anotó una visita a', solo: 'Anotó una visita' },
  'prospecto.carta': { con: 'Le puso carta de muestra a', solo: 'Puso una carta de muestra' },
  'prospecto.borrar': { con: 'Borró el prospecto', solo: 'Borró un prospecto', borra: true },
  'prospecto.importar': { con: 'Trajo de un Excel', solo: 'Trajo prospectos de un Excel' },
  'ajustes.reglas': { con: 'Cambió', solo: 'Cambió las reglas de cobro', grupo: 'dinero' },
  'ajustes.cuenta': { con: 'Cambió', solo: 'Cambió la cuenta donde te pagan', grupo: 'dinero' },
  'ajustes.avisos': { con: 'Cambió el aviso', solo: 'Cambió un aviso al celular' },
  'ajustes.revision': { con: 'Cambió', solo: 'Cambió la revisión de cada hora' },
  'seguridad.entrar': { con: 'Entró a Leogin', solo: 'Entró a Leogin', grupo: 'accesos' },
  'seguridad.puerta': { con: 'Cambió por dónde se entra al control', solo: 'Cambió por dónde se entra al control', grupo: 'accesos' },
  'seguridad.telefono-empezar': { con: 'Empezó a agregar otro teléfono', solo: 'Empezó a agregar otro teléfono', grupo: 'accesos' },
  'seguridad.telefono': { con: 'Agregó otro teléfono', solo: 'Agregó otro teléfono', grupo: 'accesos' },
  'seguridad.quitar-telefono': { con: 'Quitó un teléfono', solo: 'Quitó un teléfono', grupo: 'accesos' },
  'seguridad.sesiones': { con: 'Cerró sesiones', solo: 'Cerró sesiones', grupo: 'accesos' },
  'seguridad.quitar-control': { con: 'Le quitó el control de Leogin a', solo: 'Le quitó el control de Leogin', grupo: 'accesos' },
};

export const accionesDelGrupo = (grupo: GrupoDeNotas) => (Object.keys(FRASES) as AccionSuper[]).filter((a) => FRASES[a].grupo === grupo);

/** La acción viene de la base, donde es texto libre: una más nueva que este código se enseña tal cual. */
export function fraseDeNota(accion: string): Frase {
  return FRASES[accion as AccionSuper] ?? { con: accion, solo: accion };
}

const CAMPO: Record<string, string> = {
  name: 'nombre', slug: 'dirección', tagline: 'lema', address: 'ubicación', whatsapp_number: 'WhatsApp',
  contact_email: 'correo', status: 'estado', support_whatsapp: 'tu WhatsApp', support_email: 'tu correo',
  payment_instructions: 'cómo pagan', pay_bank: 'banco', pay_account_type: 'tipo de cuenta',
  pay_account_number: 'número de cuenta', pay_account_holder: 'a nombre de', billing_grace_days: 'días de gracia',
  billing_auto_suspend: 'pausar a quien no pague', billing_auto_generate: 'generar los cobros', cobro_avisos_correo: 'correos de cobro',
  prueba_voluntaria_activa: 'prueba gratis', group_panel_fee: 'panel de grupo', revision_url: 'dirección', super_avisos_apagados: 'apagados',
};

const PAPEL: Record<string, string> = {
  OWNER: 'dueño', MANAGER: 'gerente', STAFF: 'personal', WAITER: 'mesero',
};

/** «plan_price_ESTANDAR» → «Estándar al mes». */
function campo(que: string): string {
  const precio = /^(plan_price|setup_fee)_(\w+)$/.exec(que);
  if (precio) return `${PLANS[precio[2] as PlanCode]?.name ?? precio[2]} ${precio[1] === 'plan_price' ? 'al mes' : 'instalación'}`;
  return CAMPO[que] ?? que;
}
const valor = (v: unknown) => (v === 'true' || v === true ? 'sí' : v === 'false' || v === false ? 'no' : v === null || v === undefined || v === '' ? 'vacío' : String(v));

/** El «de X a Y» de las acciones que cambian un valor. */
export function detalleDeNota(row: Pick<LogRow, 'action' | 'meta'>): string | null {
  const m = row.meta;
  if (!m) return null;

  if (row.action === 'cuenta.correo' && m.antes) return `antes ${String(m.antes)}`;
  if (row.action === 'restaurante.plan') {
    return `${m.antes ? String(m.antes) : '—'} → ${m.despues ? String(m.despues) : '—'}`;
  }
  if (row.action === 'restaurante.cobros-guardados' && Number(m.cuantos) > 0) {
    const n = Number(m.cuantos);
    return `${n} ${n === 1 ? 'cobro' : 'cobros'}, antes de borrarlo`;
  }
  if (row.action === 'restaurante.estado' && m.estado) {
    return m.estado === 'suspended' ? 'suspendido' : 'activo';
  }
  if (Array.isArray(m.cambios)) {
    const c = m.cambios as { que: string; antes: unknown; despues: unknown }[];
    const uno = (x: (typeof c)[number]) => `${campo(x.que)}: ${valor(x.antes)} → ${valor(x.despues)}`;
    return c.length > 3 ? `${c.slice(0, 3).map(uno).join(' · ')} y ${c.length - 3} más` : c.map(uno).join(' · ');
  }
  if (row.action === 'cobro.anular' || row.action === 'cobro.reabrir') {
    const antes = m.antes as { paid_amount?: number } | null | undefined;
    const monto = Number(m.amount ?? antes?.paid_amount ?? 0);
    return [monto ? fmtMoney(monto, 'GTQ') : null, m.motivo ? String(m.motivo) : null].filter(Boolean).join(' · ') || null;
  }
  if (row.action === 'cobro.pagado') return `${fmtMoney(Number(m.monto ?? 0), 'GTQ')} · ${String(m.metodo ?? '')}`;
  if (row.action === 'cobro.crear') return `${String(m.concepto ?? 'cobro')} · ${fmtMoney(Number(m.monto ?? 0), 'GTQ')}`;
  if (row.action === 'cobro.generar-mes') return `${Number(m.cobros ?? 0)} ${Number(m.cobros) === 1 ? 'cobro' : 'cobros'}`;
  if (row.action === 'cola.nota' || row.action === 'cola.posponer' || row.action === 'cola.resolver') return m.nota ? String(m.nota) : null;
  if (row.action === 'seguridad.entrar') return m.aparato ? `desde ${String(m.aparato)}` : null;
  if (row.action === 'seguridad.sesiones') return Number(m.cerradas) === 1 ? '1 sesión' : `${Number(m.cerradas ?? 0)} sesiones`;
  if (row.action === 'llave.crear') return m.local ? `para ${String(m.local)}` : null;
  if (row.action === 'acceso.crear' && m.muestra) return 'para enseñarle su panel';
  if (row.action === 'acceso.crear' && m.rol) {
    return m.rol === 'RESTAURANT_OWNER' ? 'como dueño' : 'como personal';
  }
  if (row.action === 'acceso.dar' && m.rol) return `como ${PAPEL[String(m.rol)] ?? String(m.rol)}`;
  if (row.action === 'acceso.rol') {
    return `${PAPEL[String(m.antes)] ?? '—'} → ${PAPEL[String(m.despues)] ?? '—'}`;
  }
  return null;
}
