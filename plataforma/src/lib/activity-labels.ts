/* ============================================================
   LA BITÁCORA EN PALABRAS
   ------------------------------------------------------------
   `activity_log` guarda claves (`order_void`, `descuento_mesa`,
   `channel_toggle`…) y la pantalla de Personal las enseñaba tal
   cual cuando no conocía la acción: el dueño leía «order_void»,
   «auto_archive», «pedido → SERVED» (auditoría 2026-10-02, T-15).

   Aquí se traduce cada acción a una frase. Lo que no se conozca
   todavía se dice con palabras sueltas, nunca con la clave cruda.
   ============================================================ */

import { STATUS_LABEL } from '@/lib/order-status';
import type { OrderStatus } from '@/types';
import { fmtMoney } from '@/lib/money';

export type ActivityLike = {
  action: string;
  entity: string | null;
  meta: Record<string, unknown> | null;
  actor_name: string | null;
};

const CANAL: Record<string, string> = {
  delivery: 'A domicilio',
  pickup: 'Para llevar',
  dine_in: 'Comer en el local',
};

const ORIGEN_MESA: Record<string, string> = {
  reservation: 'de una reservación',
  waitlist: 'de la lista de espera',
  walk_in: '',
};

const esUuid = (s: string | null | undefined) =>
  !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

const MOTIVO_AJUSTE: Record<string, string> = {
  reposicion: 'reposición', merma: 'merma', conteo: 'conteo físico', correccion: 'corrección', consumo: 'consumo del personal', otro: 'otro',
};

/** Importe de una opción: «+Q5.00», «−Q2.00», «Q0.00». */
const signo = (n: number) => (n > 0 ? `+${fmtMoney(n)}` : n < 0 ? `−${fmtMoney(-n)}` : fmtMoney(0));

/** «10 % de descuento» / «Q20.00 de descuento»; vacío si no se sabe. */
function descuentoDeCupon(tipo: unknown, valor: unknown): string {
  const v = num(valor);
  if (v == null) return '';
  return tipo === 'PERCENT' ? `${v} % de descuento` : `${fmtMoney(v)} de descuento`;
}

/** «order_void» → «Order void»: lo último que se dice si no hay traducción. */
export function humanizarClave(clave: string): string {
  const t = clave.replace(/[_-]+/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : clave;
}

/** «, con la firma de Marta»: quién puso su PIN, si no fue quien lo hizo. */
const autorizo = (m: Record<string, unknown>) =>
  typeof m.autorizo === 'string' && m.autorizo ? `, con la firma de ${m.autorizo}` : '';

/** El verbo y su complemento, sin el sujeto («anuló un plato…»). */
function queHizo(r: ActivityLike): string {
  const m = r.meta ?? {};
  const e = r.entity ?? '';
  switch (r.action) {
    case 'order_status': {
      const estado = STATUS_LABEL[e as OrderStatus] ?? humanizarClave(e);
      return `pasó un pedido a «${estado}»`;
    }
    case 'order_void':
      return `anuló ${m.itemId ? 'un platillo' : 'un pedido'}${e ? ` — «${e}»` : ''}`;
    case 'descuento_mesa': {
      const valor = num(m.valor);
      const monto = num(m.monto);
      const cuanto = m.tipo === 'percent' && valor != null
        ? `del ${valor} %`
        : monto != null ? `de ${fmtMoney(monto)}` : '';
      if (valor === 0) return `quitó el descuento de la mesa ${e}${autorizo(m)}`;
      const motivo = typeof m.motivo === 'string' && m.motivo ? ` («${m.motivo}»)` : '';
      return `aplicó un descuento ${cuanto} en la mesa ${e}${motivo}${autorizo(m)}`.replace(/\s+/g, ' ');
    }
    case 'articulo_libre':
      return `agregó un artículo fuera del menú al pedido ${e}`;
    case 'mesa': {
      if (m.soltar) return `liberó la mesa ${e}`;
      if (m.sentar) {
        const pax = num(m.pax);
        const origen = ORIGEN_MESA[String(m.source ?? '')] ?? '';
        return `sentó ${pax ? plural(pax, 'persona', 'personas') : 'clientes'} en la mesa ${e}${origen ? ` ${origen}` : ''}`;
      }
      return `corrigió los datos de la mesa ${e}`;
    }
    case 'auto_archive': {
      const n = num(String(e).match(/\d+/)?.[0]);
      return n != null
        ? `cerró solo ${plural(n, 'mesa abandonada', 'mesas abandonadas')}`
        : 'cerró solas las mesas abandonadas';
    }
    case 'staff': {
      const nombre = esUuid(e) ? '' : e;
      if (m.added) return `dio de alta a ${nombre || 'un miembro del personal'}`;
      if (m.removed) return `quitó a ${nombre || 'un miembro del personal'}`;
      if (m.pin_nuevo) return `le creó un PIN nuevo a ${nombre || 'un miembro del personal'}`;
      if (m.password_reset) return `cambió la contraseña de ${nombre || 'un miembro del personal'}`;
      return `editó ${nombre ? `a ${nombre}` : 'el personal'}`;
    }
    case 'permisos': {
      // Auditoría 1.7: la migración 177 deja constancia sin actor; el dueño
      // o un encargado, con el suyo.
      const nombre = esUuid(e) ? 'un miembro del personal' : e;
      if (m.motivo === 'migracion_177') {
        return m.heredado ? `se conservó el acceso completo de ${nombre}; revisa su trabajo` : `se separaron las tareas de Caja para ${nombre}`;
      }
      return `cambió lo que puede hacer ${nombre}`;
    }
    case 'reserva_sobrecupo':
      return `reservó por encima del aforo${e ? ` — ${e}` : ''}${num(m.personas) != null ? ` (${m.personas} personas, ${m.ocupadas} de ${m.aforo} ya ocupados)` : ''}`;
    case 'reserva_no_asistio':
      return `marcó que no asistió la reserva de ${e || 'un cliente'}`;
    case 'espera_no_llego':
      return `marcó que no llegó ${e || 'un grupo de la lista de espera'}`;
    case 'ajuste':
      if (typeof m.arqueo_ciego === 'boolean') return m.arqueo_ciego ? 'activó el arqueo ciego' : 'desactivó el arqueo ciego';
      if (num(m.duracion_reserva_min) != null) return `fijó la duración de las reservas en ${m.duracion_reserva_min} min`;
      return `cambió un ajuste${e ? ` — ${e}` : ''}`;
    case 'staff_pin_login':
      return 'entró con su PIN';
    case 'pin_bloqueado':
      return `se bloqueó su PIN por ${num(m.intentos) ?? 5} intentos fallidos (5 min)`;
    case 'channel_toggle':
      return `${m.active ? 'encendió' : 'apagó'} «${CANAL[e] ?? humanizarClave(e)}»`;
    case 'vale': {
      const usado = num(m.redeemed);
      const monto = num(m.amount);
      if (usado != null) return `cobró ${fmtMoney(usado)} con el vale ${e}`;
      return `creó el vale ${e}${monto != null ? ` de ${fmtMoney(monto)}` : ''}`;
    }
    case 'dispositivo':
      if (m.nuevo) return `registró un aparato del local${e ? `: ${e}` : ''}`;
      return e ? `cambió los dispositivos del local: ${e}` : 'cambió los dispositivos del local';
    case 'driver_assign':
      return 'le asignó un pedido a un repartidor';
    case 'driver_delivered':
      return 'marcó un pedido como entregado';
    case 'cocina': {
      /* Auditoría 28-nov (LOG-01): se leía «cocina — anulacion». */
      const lineas = Array.isArray(m.lineas) ? m.lineas.length : 0;
      const numero = typeof m.numero === 'string' && m.numero ? ` ${m.numero}` : '';
      switch (e) {
        case 'aceptar': return `aceptó la comanda${numero} en cocina`;
        case 'preparar': return lineas > 1 ? `marcó ${lineas} platillos como preparados${numero ? ` del${numero}` : ''}` : `marcó un platillo como preparado${numero ? ` del${numero}` : ''}`;
        case 'reabrir': return `devolvió a preparación la comanda${numero}`;
        case 'salida': return `confirmó la salida de la comanda${numero}`;
        case 'anulacion': return `confirmó la anulación de la comanda${numero} en cocina`;
        case 'reimpresion': return `pidió una copia de la comanda${typeof m.motivo === 'string' && m.motivo ? ` («${m.motivo}»)` : ''}`;
        default: return `actualizó una comanda en cocina`;
      }
    }
    case 'whatsapp_connect':
      return 'conectó WhatsApp';
    case 'whatsapp_disconnect':
      return 'desconectó WhatsApp';
    case 'stock': {
      // Desde la 180 la entidad es el nombre del platillo y lleva motivo (1.10).
      const delta = num(m.delta);
      const quien = e && !esUuid(e) ? ` de «${e}»` : '';
      const por = typeof m.motivo === 'string' && MOTIVO_AJUSTE[m.motivo] ? ` · ${MOTIVO_AJUSTE[m.motivo]}` : '';
      const nota = typeof m.nota === 'string' && m.nota ? ` — «${m.nota}»` : '';
      return delta != null && delta !== 0
        ? `ajustó las existencias${quien} (${delta > 0 ? '+' : '−'}${Math.abs(delta)}${por})${nota}`
        : `ajustó las existencias${quien}`;
    }
    /* ── Inventario y agotados (auditoría 1.10) ── */
    case 'agotado': {
      const hasta = m.hasta === 'manana' ? 'hasta mañana' : m.hasta === 'reponer' ? 'hasta reponer' : 'hasta que lo active';
      return `agotó «${e}» ${hasta}`;
    }
    case 'ingrediente_agotado': {
      const n = num(m.platillos) ?? 0;
      return `marcó que se acabó ${e}${n > 0 ? ` (${plural(n, 'platillo agotado', 'platillos agotados')})` : ''}`;
    }
    case 'ingrediente_repuesto': {
      const n = num(m.platillos) ?? 0;
      return `marcó que ya hay ${e}${n > 0 ? ` (${plural(n, 'platillo vuelve', 'platillos vuelven')})` : ''}`;
    }
    case 'inventario_activado':
      return `activó el control de existencias de ${e}`;
    case 'inventario_desactivado':
      return `dejó de contar las existencias de «${e}»`;
    case 'promo':
      return `cambió la promoción «${e}»`;
    /* ── Antifraude (PROD-10): precios, borrados, cupones, gastos,
       pausa y horario. Siempre con el importe, que es lo que se
       pregunta cuando algo no cuadra. */
    case 'precio': {
      const partes: string[] = [];
      const base = m.precio as { antes?: unknown; despues?: unknown } | null | undefined;
      if (base && num(base.antes) != null && num(base.despues) != null) {
        partes.push(`${fmtMoney(num(base.antes)!)} → ${fmtMoney(num(base.despues)!)}`);
      }
      const opciones = Array.isArray(m.opciones) ? (m.opciones as { que?: unknown; antes?: unknown; despues?: unknown }[]) : [];
      for (const o of opciones.slice(0, 2)) {
        const a = num(o.antes);
        const d = num(o.despues);
        if (a == null || d == null) continue;
        partes.push(`${String(o.que ?? 'una opción')}: ${signo(a)} → ${signo(d)}`);
      }
      if (opciones.length > 2) partes.push(`y ${plural(opciones.length - 2, 'opción más', 'opciones más')}`);
      return `cambió el precio de «${e}»${partes.length ? ` (${partes.join('; ')})` : ''}`;
    }
    case 'platillo_borrado': {
      const precio = num(m.precio);
      return `borró el platillo «${e}»${precio != null ? ` de ${fmtMoney(precio)}` : ''}`;
    }
    case 'categoria_borrada': {
      // Desde la 179 dice a dónde pasaron sus platillos (auditoría 1.9, R09.4).
      const movidos = num(m.movidos) ?? 0;
      return movidos > 0 && typeof m.destino === 'string'
        ? `borró la categoría «${e}» y pasó ${plural(movidos, 'platillo', 'platillos')} a «${m.destino}»`
        : `borró la categoría «${e}»`;
    }
    /* ── Catálogo (auditoría 1.9) ── */
    case 'catalogo_lote': {
      const n = num(m.productos) ?? 0;
      const c = (m.cambio ?? {}) as { disponible?: boolean; visible?: boolean; categoria?: string; precio?: { modo?: string; valor?: unknown } };
      const que: string[] = [];
      if (c.precio) {
        const v = num(c.precio.valor) ?? 0;
        const cuanto = c.precio.modo === 'porcentaje' ? `${Math.abs(v)} %` : fmtMoney(Math.abs(v));
        que.push(`${v >= 0 ? 'subió' : 'bajó'} el precio ${cuanto}`);
      }
      if (c.disponible === false) que.push('los marcó agotados');
      if (c.disponible === true) que.push('los marcó disponibles');
      if (c.visible === false) que.push('los ocultó del menú');
      if (c.visible === true) que.push('los mostró en el menú');
      if (c.categoria) que.push('los cambió de categoría');
      return `cambió ${plural(n, 'platillo', 'platillos')} a la vez${que.length ? `: ${que.join(', ')}` : ''}`;
    }
    case 'catalogo_sellos_a_dietas': {
      const n = num(m.productos);
      return `pasó a dietas los sellos repetidos${n != null ? ` de ${plural(n, 'platillo', 'platillos')}` : ''}`;
    }
    case 'platillo_duplicado':
      return `duplicó el platillo «${e}» (la copia quedó oculta)`;
    case 'combo_creado': {
      const precio = num(m.precio), porSeparado = num(m.porSeparado);
      return `puso «${e}» en la carta${precio != null ? ` a Q${precio}${porSeparado != null ? ` (por separado, Q${porSeparado})` : ''}` : ''}`;
    }
    case 'oferta': {
      if (m.evento === 'quitada') return `quitó la oferta de ${e}`;
      const precio = num(m.precio), normal = num(m.normal);
      return `activó una oferta por horas de ${e}${precio != null && normal != null ? ` (Q${normal} → Q${precio})` : ''}`;
    }
    case 'cupon': {
      const cuanto = descuentoDeCupon(m.tipo, m.valor);
      switch (m.evento) {
        case 'creado': return `creó el cupón ${e}${cuanto ? ` (${cuanto})` : ''}`;
        case 'borrado': return `borró el cupón ${e}${cuanto ? ` (${cuanto})` : ''}`;
        case 'activado': return `activó el cupón ${e}`;
        case 'desactivado': return `desactivó el cupón ${e}`;
        default: {
          const antes = m.antes as { tipo?: unknown; valor?: unknown } | null | undefined;
          const antesTxt = antes ? descuentoDeCupon(antes.tipo, antes.valor) : '';
          if (antesTxt && cuanto && antesTxt !== cuanto) return `editó el cupón ${e} (${antesTxt} → ${cuanto})`;
          return `editó el cupón ${e}${cuanto ? ` (${cuanto})` : ''}`;
        }
      }
    }
    case 'gasto': {
      const monto = num(m.monto);
      const verbo = m.evento === 'borrado' ? 'borró' : 'anotó';
      return `${verbo} un gasto de caja${monto != null ? ` de ${fmtMoney(monto)}` : ''}${e ? ` — «${e}»` : ''}`;
    }
    case 'plan_cambiado':
      return `cambió el plan a ${e}`;
    case 'pausa_pedidos':
      return m.pausado ? 'pausó los pedidos en línea' : 'reanudó los pedidos en línea';
    case 'horario':
      return 'cambió el horario del restaurante';
    /* Caja (migración 145). */
    case 'turno_abierto': {
      const fondo = num(m.fondo);
      return `abrió el turno de caja${fondo != null ? ` con ${fmtMoney(fondo)} de fondo` : ''}`;
    }
    case 'turno_cerrado': {
      const dif = num(m.diferencia);
      const cuadre = dif == null ? '' : Math.abs(dif) < 0.005 ? ' (cuadrada)'
        : dif > 0 ? ` (sobraron ${fmtMoney(dif)})` : ` (faltaron ${fmtMoney(-dif)})`;
      return `cerró el turno de caja${cuadre}`;
    }
    case 'corte_anulado':
      return `anuló un corte de caja${e ? ` — «${e}»` : ''}`;
    case 'cobro_metodo_corregido': {
      const motivo = typeof m.motivo === 'string' && m.motivo ? ` («${m.motivo}»)` : '';
      return `corrigió cómo se pagó el pedido ${e}${motivo}`;
    }
    case 'mesa_reabierta': {
      const motivo = typeof m.motivo === 'string' && m.motivo ? ` («${m.motivo}»)` : '';
      return `reabrió la mesa ${e}, cobrada por error${motivo}`;
    }
    case 'devolucion': {
      const monto = num(m.monto);
      const motivo = typeof m.motivo === 'string' && m.motivo ? ` («${m.motivo}»)` : '';
      return `devolvió ${monto != null ? fmtMoney(monto) : 'dinero'} del pedido ${e}${motivo}`;
    }
    case 'turno_practica': {
      const min = num(m.minutos);
      return `hizo el turno de práctica${min ? ` en ${plural(min, 'minuto', 'minutos')}` : ''}`;
    }
    case 'impresion_reintento': {
      const n = num(m.n) ?? 0;
      const papel = m.papel === 'receipt' ? plural(n, 'recibo', 'recibos') : plural(n, 'comanda', 'comandas');
      return `volvió a mandar ${papel} que no ${n === 1 ? 'salió' : 'salieron'}`;
    }
    case 'aparato_uso':
      return `dejó un aparato para ${typeof m.uso === 'string' ? m.uso : 'otro uso'}${e && !esUuid(e) ? ` — ${e}` : ''}`;
    default:
      return humanizarClave(r.action).toLowerCase() + (e && !esUuid(e) ? ` — ${e}` : '');
  }
}

/** Una línea de la bitácora: «Carlos anuló un plato — «se acabó»». */
export function describirActividad(r: ActivityLike): string {
  // Soporte de Leogin dentro del panel: el actor no es del restaurante, así
  // que el nombre va en `entity` y no en `actor_name` (no está en su staff).
  if (r.action === 'soporte') return `Soporte de Leogin entró al panel${r.entity ? ` (${r.entity})` : ''}`;
  const frase = queHizo(r);
  if (r.actor_name) return `${r.actor_name} ${frase}`;
  return frase.charAt(0).toUpperCase() + frase.slice(1);
}
