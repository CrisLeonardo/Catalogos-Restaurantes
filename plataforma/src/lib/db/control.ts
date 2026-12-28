import 'server-only';

import { cache } from 'react';
import { createServiceClient } from '@/lib/supabase/service';
import { alertasDeSalud } from '@/lib/client-health';
import { getClientHealth } from '@/lib/db/client-health';
import { estadosDeLaCola, type EstadoCola } from '@/lib/db/super-cola';
import { isOnTrial, planLabel, trialDaysLeft } from '@/lib/db/billing';
import { todasLasFilas } from '@/lib/db/todas-las-filas';
import { cobroVencido, hoyEnGuatemala } from '@/lib/cobro-fechas';
import { PLANS, type PlanCode } from '@/lib/plans';
import { waDigits } from '@/lib/reminder';
import { leerFilasDeProspectos } from '@/lib/db/control-ventas';
import { armarProspecto, type Prospecto } from '@/lib/super/prospectos';
import { subdomainUrl } from '@/lib/tenant';
import { armarCola, type Cola, type CobroDeRestaurante } from '@/lib/super/cola';
import { etapaDe, mesDe, type Cliente, type MesDeCobros } from '@/lib/super/clientes';

/* ============================================================
   LO QUE SABE EL CONTROL — una sola lectura para todo /super
   ------------------------------------------------------------
   Hoy, Clientes, la ficha, Cobros y el buscador leen de aquí, así que no
   pueden decir cosas distintas del mismo local. Las cartas de muestra se
   apartan aquí mismo: ni cuentan, ni deben, ni salen en pendientes.

   El llamador ya comprobó la sesión (proxy y layout de /super).
   ============================================================ */

export type Control = {
  /** Todos, muestras incluidas: cada pantalla filtra por etapa. */
  clientes: Cliente[];
  /** A quienes se les quiere vender. El que ya es cliente no sale aquí. */
  prospectos: Prospecto[];
  cola: Cola;
  mes: MesDeCobros;
  estadoCola: EstadoCola;
  /** Lo que no se pudo leer. Con algo aquí, nadie puede decir «nada pendiente». */
  fallos: string[];
};

type Fila = Record<string, unknown>;
type FilaResumen = {
  restaurant_id: string; dueno_id: string | null; dueno_nombre: string | null; dueno_correo: string | null;
  personas: number; ultimo_acceso: string | null; pedidos30: number; venta30: number | string; visitas30: number;
  serie: number[]; serie_venta: (number | string)[];
};
type FilaCobro = {
  id: string; restaurant_id: string; status: string; amount: number | string; paid_amount: number | string | null;
  due_date: string | null; paid_at: string | null;
};

const n = (v: unknown) => Number(v ?? 0) || 0;
const VACIA = Array<number>(30).fill(0);

export const getControl = cache(async (): Promise<Control> => {
  const db = createServiceClient();
  const inicioDelMes = `${hoyEnGuatemala().slice(0, 7)}-01T06:00:00Z`;
  const fallos: string[] = [];
  const leer = async <T,>(que: string, vacio: T, pedir: () => Promise<T>): Promise<T> => {
    try { return await pedir(); } catch (e) {
      console.error(`[control] ${que}:`, e instanceof Error ? e.message : e);
      fallos.push(que);
      return vacio;
    }
  };
  const filas = async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Fila[]> => {
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []) as Fila[];
  };

  const [locales, resumen, config, cobros, comprobantes, enLinea, salud, guardado, posibles, accesos] = await Promise.all([
    leer('los locales', [], () => filas(db.from('restaurants')
      .select('id, name, slug, status, plan_actual, created_at, whatsapp_number, contact_email, es_muestra, organizations(id, name)')
      .order('created_at', { ascending: false }))),
    leer('la actividad', [], () => filas(db.rpc('leogin_super_clientes')) as unknown as Promise<FilaResumen[]>),
    leer('los planes acordados', [], () => filas(db.from('restaurant_billing')
      .select('restaurant_id, currency, monthly_fee, active, trial_ends_at'))),
    // Por páginas: la base entrega 1,000 filas como mucho y no avisa.
    leer('los cobros', [], async () => (await todasLasFilas<FilaCobro>((desde, hasta) => db.from('invoices')
      .select('id, restaurant_id, status, amount, paid_amount, due_date, paid_at')
      .in('status', ['PENDING', 'PAID']).order('created_at').order('id').range(desde, hasta), 50_000)).filas),
    leer('los comprobantes', [], () => filas(db.from('payment_proofs')
      .select('restaurant_id, amount, created_at').eq('status', 'SUBMITTED').order('created_at'))),
    leer('los pagos en línea', [], () => filas(db.from('pagos_en_linea')
      .select('restaurant_id, amount, paid_at').eq('status', 'POR_REVISAR').is('resuelto_en', null).order('paid_at'))),
    getClientHealth(),
    estadosDeLaCola(),
    leer('tus prospectos', [], leerFilasDeProspectos),
    leer('los accesos de muestra', null, () => filas(db.from('accesos_de_muestra').select('restaurant_id, clave'))),
  ]);
  if (salud.estado !== 'ok') fallos.push('la salud de los clientes');
  if (guardado.estado === 'error') fallos.push('lo que ya habías resuelto');

  const porId = <T extends object>(lista: T[]) => new Map(lista.map((f) => [(f as { restaurant_id: string }).restaurant_id, f]));
  const actividad = porId(resumen);
  const acuerdos = porId(config);
  const saludDe = new Map(salud.restaurantes.map((s) => [s.restaurantId, s]));

  const deuda = new Map<string, { vencido: number; desde: string | null; ultimoPago: string | null; cobradoMes: number }>();
  for (const c of cobros) {
    const d = deuda.get(c.restaurant_id) ?? { vencido: 0, desde: null, ultimoPago: null, cobradoMes: 0 };
    if (cobroVencido(c)) {
      d.vencido += n(c.amount);
      if (!d.desde || c.due_date! < d.desde) d.desde = c.due_date;
    }
    if (c.status === 'PAID' && c.paid_at) {
      if (!d.ultimoPago || c.paid_at > d.ultimoPago) d.ultimoPago = c.paid_at;
      if (c.paid_at >= inicioDelMes) d.cobradoMes += n(c.paid_amount ?? c.amount);
    }
    deuda.set(c.restaurant_id, d);
  }

  const revisar = new Map<string, NonNullable<Cliente['porRevisar']>>();
  for (const p of comprobantes) revisar.set(p.restaurant_id as string, { importe: n(p.amount), desde: p.created_at as string, enLinea: false });
  for (const p of enLinea) revisar.set(p.restaurant_id as string, { importe: n(p.amount), desde: p.paid_at as string, enLinea: true });

  // La misma regla que manda el aviso al teléfono: caída en horario de servicio.
  const sinSenal = new Set(alertasDeSalud(salud.restaurantes, [])
    .filter((a) => a.tone === 'danger' && a.key.startsWith('pc-')).map((a) => a.key.slice(3)));

  const clientes = locales.map((r): Cliente => {
    const id = r.id as string;
    const a = actividad.get(id);
    const cfg = acuerdos.get(id);
    const d = deuda.get(id);
    const plan = ((r.plan_actual as string) in PLANS ? r.plan_actual : 'BASICO') as PlanCode;
    const prueba = cfg ? { active: cfg.active !== false, trial_ends_at: (cfg.trial_ends_at as string | null) ?? null } : null;
    const enPrueba = isOnTrial(prueba);
    const mensualidad = n(cfg?.monthly_fee);
    const org = r.organizations as { id: string; name: string } | null;
    return {
      id,
      nombre: (r.name as string) ?? '—',
      slug: r.slug as string,
      plan,
      planNombre: planLabel(plan),
      etapa: etapaDe({
        esMuestra: r.es_muestra === true, status: r.status as string,
        cobroActivo: !!cfg && cfg.active !== false, mensualidad, enPrueba,
      }),
      desde: r.created_at as string,
      mensualidad,
      moneda: (cfg?.currency as string) ?? 'GTQ',
      pruebaDias: enPrueba ? trialDaysLeft(prueba) : null,
      grupo: org ? { id: org.id, nombre: org.name } : null,
      dueno: a?.dueno_id ? { id: a.dueno_id, nombre: a.dueno_nombre, correo: a.dueno_correo } : null,
      telefono: (r.whatsapp_number as string | null) || null,
      whatsapp: waDigits(r.whatsapp_number as string | null),
      correo: (r.contact_email as string | null) || a?.dueno_correo || null,
      personas: a?.personas ?? 0,
      ultimoAcceso: a?.ultimo_acceso ?? null,
      pedidos30: a?.pedidos30 ?? 0,
      venta30: n(a?.venta30),
      visitas30: a?.visitas30 ?? 0,
      serie: a?.serie ?? VACIA,
      serieVenta: (a?.serie_venta ?? VACIA).map(n),
      platillos: saludDe.get(id)?.platillos ?? null,
      recibePedidos: saludDe.get(id)?.pedidosActivos ?? PLANS[plan].hasOrders,
      pcSinSenal: sinSenal.has(id),
      vencido: d?.vencido ?? 0,
      vencidoDesde: d?.desde ?? null,
      porRevisar: revisar.get(id) ?? null,
      ultimoPago: d?.ultimoPago ?? null,
    };
  });

  const porLocal = new Map(clientes.map((c) => [c.id, c]));
  const claves = accesos && new Map(accesos.map((a) => [a.restaurant_id as string, a.clave as string]));
  const prospectos = posibles.map((f) => armarProspecto(f, porLocal, subdomainUrl, claves));

  const reales = clientes.filter((c) => c.etapa !== 'muestra');
  const esReal = new Set(reales.map((c) => c.id));
  const cola = armarCola({
    restaurantes: salud.restaurantes.filter((s) => esReal.has(s.restaurantId)),
    cuentas: salud.cuentas,
    guardados: guardado.guardados,
    prospectos,
    duenos: new Map(reales.map((c) => [c.id, c.dueno?.nombre ?? null])),
    cobros: reales.map((c) => ({
      restaurantId: c.id, nombre: c.nombre, activo: c.etapa !== 'pausado', planNombre: c.planNombre, moneda: c.moneda,
      vencido: c.vencido, vencidoDesde: c.vencidoDesde, pruebaDias: c.pruebaDias, porRevisar: c.porRevisar,
      // Un plan de pago al que nadie le puso precio no genera cobros y no se nota.
      sinTarifa: c.etapa === 'gratis' && c.plan !== 'BASICO',
    } satisfies CobroDeRestaurante)),
  });

  return {
    clientes, prospectos, cola, fallos, estadoCola: guardado.estado,
    mes: mesDe(clientes, reales.reduce((t, c) => t + (deuda.get(c.id)?.cobradoMes ?? 0), 0)),
  };
});

/** Los pedidos de todos los clientes, día por día (30 días, el último es hoy). */
export function pedidosPorDia(clientes: Cliente[]): number[] {
  return VACIA.map((_, i) => clientes.reduce((t, c) => t + (c.etapa === 'muestra' ? 0 : c.serie[i] ?? 0), 0));
}
