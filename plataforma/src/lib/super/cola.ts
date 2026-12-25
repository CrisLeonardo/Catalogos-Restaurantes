import { hoyEnGuatemala } from '@/lib/cobro-fechas';
import { alertasDeSalud, type CuentaSinRestaurante, type SaludRestaurante } from '@/lib/client-health';
import { fmtMoney } from '@/lib/money';
import { cuandoToca, queEs, visitaPorHacer, type Prospecto } from './prospectos';

/* ============================================================
   LO QUE HAY QUE ATENDER — un asunto por local y motivo
   ------------------------------------------------------------
   Maqueta aprobada el 2026-12-24 (MAQUETA_SUPERADMIN_NUEVO). Los asuntos
   se agrupan por CUÁNDO hay que atenderlos, no por área: a quien abre esto
   le importa qué va primero. Cada uno dice qué pasa en una frase, trae las
   pruebas y el mensaje ya escrito, y tiene UN botón.

   Puro: los datos vienen de lib/db/control.ts y lo guardado (pospuesto,
   resuelto) de la migración 187.
   ============================================================ */

export type TipoAsunto = 'servicio' | 'revision' | 'cobranza' | 'activacion' | 'seguimiento' | 'visita';
export type Cuando = 'ahora' | 'semana' | 'calma';

export const MOMENTOS: { cuando: Cuando; titulo: string }[] = [
  { cuando: 'ahora', titulo: 'Ahora' },
  { cuando: 'semana', titulo: 'Esta semana' },
  { cuando: 'calma', titulo: 'Sin prisa' },
];

/** Lo que se sabe del cobro de cada cliente. */
export type CobroDeRestaurante = {
  restaurantId: string;
  nombre: string;
  activo: boolean;
  planNombre: string;
  moneda: string;
  vencido: number;
  /** YYYY-MM-DD del vencimiento más viejo. */
  vencidoDesde: string | null;
  sinTarifa: boolean;
  /** Días que le quedan de prueba, o null si no está en prueba. */
  pruebaDias: number | null;
  /** Lo que mandó y espera tu visto bueno. */
  porRevisar: { importe: number; desde: string; enLinea: boolean } | null;
};

/** El estado guardado de un asunto (migración 187). */
export type EstadoGuardado = {
  estado: 'pospuesto' | 'resuelto';
  hasta: string | null;
  motivo: string | null;
  evidencia: string;
};

export type Asunto = {
  clave: string;
  tipo: TipoAsunto;
  cuando: Cuando;
  restaurantId: string | null;
  nombre: string;
  /** Qué pasa, en frases completas. */
  frase: string;
  /** Las pruebas, una por síntoma, para la hoja. */
  evidencia: { etiqueta: string; texto: string }[];
  /** El mensaje ya escrito, o null si lo que toca no es escribirle. */
  mensaje: string | null;
  /** Lo que dice el botón de la fila. */
  boton: string;
  /** Firma de la evidencia: lo que se guarda al resolver o posponer. */
  firma: string;
  /** Desde cuándo pasa (ISO), si se sabe. */
  desde: string | null;
  /** «quedan 3 días»: lo que se lee en vez de la antigüedad. */
  plazo: string | null;
  /** A dónde va lo que no se arregla escribiéndole. */
  href: string;
  /** Se había resuelto o pospuesto y volvió porque cambió la evidencia o venció la fecha. */
  volvio: 'evidencia' | 'fecha' | null;
};

export type Pospuesto = Asunto & { hasta: string; motivo: string | null };
export type Cola = { asuntos: Asunto[]; pospuestos: Pospuesto[]; resueltos: number };

type Parte = { cuando: Cuando; frase: string; firma: string; mensaje?: string; boton: string; plazo?: string };
type Borrador = Pick<Asunto, 'clave' | 'tipo' | 'restaurantId' | 'nombre' | 'evidencia' | 'desde' | 'href'> & { partes: Parte[] };

const ORDEN: Record<Cuando, number> = { ahora: 0, semana: 1, calma: 2 };

/** «1 de octubre» de un YYYY-MM-DD o de un instante, en Guatemala. */
export function diaLargo(v: string): string {
  const sola = v.length === 10;
  const d = new Date(sola ? `${v}T12:00:00Z` : v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString('es-GT', { day: 'numeric', month: 'long', timeZone: sola ? 'UTC' : 'America/Guatemala' });
}

/** «hace 20 min», «hace 3 h», «12 días». */
export function antiguedad(desde: string | null, ahora: number = Date.now()): string | null {
  if (!desde) return null;
  const t = new Date(desde.length === 10 ? `${desde}T12:00:00Z` : desde).getTime();
  if (Number.isNaN(t)) return null;
  const min = Math.max(0, Math.floor((ahora - t) / 60_000));
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.floor(min / 60)} h`;
  const d = Math.floor(min / (24 * 60));
  return d === 1 ? '1 día' : `${d} días`;
}

const nombrePila = (nombre: string | null | undefined) => (nombre ?? '').trim().split(/\s+/)[0] ?? '';

export function armarCola({
  restaurantes, cuentas, cobros, prospectos = [], guardados, duenos = new Map(), ahora = Date.now(),
}: {
  restaurantes: SaludRestaurante[];
  cuentas: CuentaSinRestaurante[];
  cobros: CobroDeRestaurante[];
  prospectos?: Prospecto[];
  guardados: Map<string, EstadoGuardado>;
  /** Cómo se llama el dueño de cada local, para el saludo. */
  duenos?: Map<string, string | null>;
  ahora?: number;
}): Cola {
  const porClave = new Map<string, Borrador>();
  const salud = new Map(restaurantes.map((r) => [r.restaurantId, r]));
  const dia = new Date(ahora).toISOString().slice(0, 10);
  const dias = (n: number) => (n === 1 ? '1 día' : `${n} días`);

  function agregar(base: Omit<Borrador, 'partes' | 'evidencia'>, parte: Parte, evidencia: { etiqueta: string; texto: string }) {
    const b = porClave.get(base.clave) ?? { ...base, partes: [], evidencia: [] };
    b.partes.push(parte);
    b.evidencia.push(evidencia);
    if (base.desde && (!b.desde || base.desde < b.desde)) b.desde = base.desde;
    porClave.set(base.clave, b);
  }

  for (const a of alertasDeSalud(restaurantes, cuentas, ahora)) {
    if (a.key.startsWith('cuenta-')) {
      const id = a.key.slice('cuenta-'.length);
      const c = cuentas.find((x) => x.userId === id);
      agregar({
        clave: `activacion:cuenta:${id}`, tipo: 'activacion', restaurantId: null,
        nombre: c?.nombre || c?.email || 'Cuenta nueva', desde: c?.creadaEn ?? null, href: a.href,
      }, {
        cuando: 'calma', frase: 'Se registró y no llegó a crear su restaurante.', firma: 'sin-restaurante', boton: 'Ver cuenta',
      }, { etiqueta: 'Alta', texto: a.body });
      continue;
    }
    // pc-<id>, impresion-<id>, sin-platillos-<id>, sin-pedidos-<id>
    const que = ['sin-platillos', 'sin-pedidos', 'impresion', 'pc'].find((p) => a.key.startsWith(`${p}-`))!;
    const rid = a.key.slice(que.length + 1);
    const r = salud.get(rid);
    const nombre = r?.nombre ?? 'Restaurante';
    const base = { restaurantId: rid, nombre, href: `/super/restaurantes/${rid}` };

    if (que === 'pc') {
      const caida = a.tone === 'danger';
      agregar({ ...base, clave: `servicio:${rid}`, tipo: 'servicio', desde: r?.pcVistoEn ?? null }, {
        cuando: caida ? 'ahora' : 'calma', boton: 'Escribirle', firma: `pc@${r?.pcVistoEn ?? ''}`,
        frase: caida ? 'Su PC no responde y está en horario de servicio.' : 'Su PC lleva días sin conectarse.',
        mensaje: caida
          ? `Vemos que la PC de ${nombre} dejó de responder y las comandas no se están imprimiendo. ¿Está encendida y con internet?`
          : `La PC de ${nombre} no se conecta desde el ${diaLargo(r!.pcVistoEn!)}. ¿La siguen usando para imprimir?`,
      }, { etiqueta: 'PC principal', texto: a.body });
    } else if (que === 'impresion') {
      const n = r?.impresionesFallidas24h ?? 0;
      agregar({ ...base, clave: `servicio:${rid}`, tipo: 'servicio', desde: null }, {
        cuando: a.tone === 'danger' ? 'ahora' : 'semana', boton: 'Escribirle', firma: `imp@${dia}`,
        frase: `${n} comandas no se imprimieron en las últimas 24 horas.`,
        mensaje: `Vemos ${n} comandas de ${nombre} que no se imprimieron. ¿Me ayudas a revisar que la impresora esté encendida y con papel?`,
      }, { etiqueta: 'Impresión', texto: a.body });
    } else if (que === 'sin-platillos') {
      agregar({ ...base, clave: `activacion:${rid}`, tipo: 'activacion', desde: r?.creadoEn ?? null }, {
        cuando: 'calma', boton: 'Escribirle', firma: 'sin-platillos', frase: 'Se registró y su carta sigue vacía.',
        mensaje: `Vi que creaste la carta de ${nombre}. Si me mandas una foto de tu menú, te ayudo a subirla.`,
      }, { etiqueta: 'Carta', texto: a.body });
    } else {
      const ultimo = r?.ultimoPedidoEn ?? null;
      agregar({ ...base, clave: `seguimiento:${rid}`, tipo: 'seguimiento', desde: ultimo ?? r?.creadoEn ?? null }, {
        cuando: 'calma', boton: 'Escribirle', firma: `ultimo@${ultimo ?? 'nunca'}`,
        frase: ultimo
          ? `Lleva ${dias(Math.floor((ahora - new Date(ultimo).getTime()) / 86_400_000))} sin pedidos.`
          : 'Todavía no recibe su primer pedido.',
        mensaje: ultimo
          ? `Vimos que ${nombre} no recibe pedidos desde el ${diaLargo(ultimo)}. ¿Cerraron unos días o algo no está funcionando?`
          : `Vi que ${nombre} todavía no recibe su primer pedido. ¿Te ayudo a compartir tu carta?`,
      }, { etiqueta: 'Pedidos', texto: a.body });
    }
  }

  for (const c of cobros) {
    const base = { restaurantId: c.restaurantId, nombre: c.nombre, href: `/super/restaurantes/${c.restaurantId}/cobro` };
    // Un pago por revisar se atiende aunque el local esté en pausa: puede ser lo que lo reactiva.
    if (c.porRevisar) {
      const q = fmtMoney(c.porRevisar.importe, c.moneda);
      agregar({ ...base, clave: `revision:${c.restaurantId}`, tipo: 'revision', desde: c.porRevisar.desde, href: '/super/cobros?ver=revisar' }, {
        cuando: 'ahora', boton: 'Revisar pago', firma: `rev@${c.porRevisar.desde}`,
        frase: c.porRevisar.enLinea ? `Entró un pago en línea de ${q} que no cuadró.` : `Mandó un comprobante de ${q}.`,
      }, { etiqueta: 'Pago', texto: `${q}, recibido el ${diaLargo(c.porRevisar.desde)}` });
    }
    if (!c.activo) continue;
    if (c.vencido > 0 && !c.porRevisar) {
      const q = fmtMoney(c.vencido, c.moneda);
      const desde = c.vencidoDesde ? diaLargo(c.vencidoDesde) : null;
      agregar({ ...base, clave: `cobranza:${c.restaurantId}`, tipo: 'cobranza', desde: c.vencidoDesde }, {
        cuando: 'semana', boton: 'Recordar pago', firma: `pend@${c.vencido.toFixed(2)}`,
        frase: `Debe ${q}${desde ? ` desde el ${desde}` : ''}.`,
        mensaje: `Quedó pendiente un pago de ${c.nombre}: ${q}. Puedes hacerlo desde tu panel, en Mi suscripción. ¿Te ayudo con algo?`,
      }, { etiqueta: 'Debe', texto: `${q}${desde ? `, venció el ${desde}` : ''}. Sigue activo.` });
    }
    if (c.sinTarifa && c.pruebaDias == null) {
      agregar({ ...base, clave: `cobranza:${c.restaurantId}`, tipo: 'cobranza', desde: null }, {
        cuando: 'semana', boton: 'Poner su precio', firma: 'sin-tarifa', frase: `Usa ${c.planNombre} y no tiene mensualidad.`,
      }, { etiqueta: 'Mensualidad', texto: 'Está activo y no se le genera ningún cobro.' });
    }
    if (c.pruebaDias != null && c.pruebaDias <= 5) {
      const n = c.pruebaDias;
      agregar({ ...base, clave: `activacion:${c.restaurantId}`, tipo: 'activacion', desde: null, href: `/super/restaurantes/${c.restaurantId}` }, {
        cuando: 'semana', boton: 'Escribirle', firma: `prueba@${n <= 1 ? 'fin' : 'pronto'}`, plazo: n <= 1 ? 'último día' : `quedan ${n} días`,
        frase: `Su prueba termina en ${n <= 1 ? 'menos de un día' : `${n} días`}.`,
        mensaje: `La prueba de ${c.nombre} en Leogin termina en ${n <= 1 ? 'menos de un día' : `${n} días`}. ¿Seguimos con ${c.planNombre}?`,
      }, { etiqueta: 'Prueba', texto: `Plan ${c.planNombre}, ${n <= 1 ? 'último día' : `le quedan ${n} días`}` });
    }
  }

  const hoy = hoyEnGuatemala(new Date(ahora));
  for (const p of prospectos) {
    const cuando = visitaPorHacer(p, hoy);
    if (!cuando) continue;
    const toca = cuandoToca(p.volverEl!, hoy);
    agregar({
      clave: `visita:${p.id}`, tipo: 'visita', restaurantId: null, nombre: p.nombre, href: `/super/ventas?p=${p.id}`,
      desde: p.volverEl! < hoy ? p.volverEl : null,
    }, {
      cuando, boton: 'Ver visita', firma: `visita@${p.volverEl}`, plazo: `${toca[0].toLowerCase()}${toca.slice(1)}`,
      frase: `${p.sigue ?? 'Volver a visitarlo'}${queEs(p) ? `. ${queEs(p)}` : ''}.`,
    }, { etiqueta: 'Visita', texto: toca });
  }

  const asuntos: Asunto[] = [];
  const pospuestos: Pospuesto[] = [];
  let resueltos = 0;

  for (const { partes, ...resto } of porClave.values()) {
    // Lo más urgente primero: manda en la frase, el botón y el grupo.
    partes.sort((a, b) => ORDEN[a.cuando] - ORDEN[b.cuando]);
    const mensajes = partes.flatMap((p) => p.mensaje ?? []);
    const quien = nombrePila(resto.restaurantId ? duenos.get(resto.restaurantId) : null);
    const asunto: Asunto = {
      ...resto,
      cuando: partes[0].cuando,
      boton: partes[0].boton,
      plazo: partes[0].plazo ?? null,
      frase: partes.map((p) => p.frase).join(' '),
      firma: partes.map((p) => p.firma).sort().join('|').slice(0, 200),
      mensaje: mensajes.length ? `Hola${quien ? ` ${quien}` : ''}, te escribo de Leogin. ${mensajes.join(' ')}` : null,
      volvio: null,
    };

    const g = guardados.get(asunto.clave);
    if (g) {
      const misma = g.evidencia === asunto.firma;
      if (misma && g.estado === 'resuelto') { resueltos += 1; continue; }
      if (misma && g.estado === 'pospuesto' && g.hasta && new Date(g.hasta).getTime() > ahora) {
        pospuestos.push({ ...asunto, hasta: g.hasta, motivo: g.motivo });
        continue;
      }
      asunto.volvio = misma ? 'fecha' : 'evidencia';
    }
    asuntos.push(asunto);
  }

  const antes = (a: Asunto) => (a.desde ? new Date(a.desde.length === 10 ? `${a.desde}T12:00:00Z` : a.desde).getTime() : ahora);
  asuntos.sort((a, b) => ORDEN[a.cuando] - ORDEN[b.cuando] || antes(a) - antes(b) || a.nombre.localeCompare(b.nombre, 'es'));
  pospuestos.sort((a, b) => a.hasta.localeCompare(b.hasta));
  return { asuntos, pospuestos, resueltos };
}
