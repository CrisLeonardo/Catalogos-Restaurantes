import type { CartItem } from '@/types';

/* ============================================================
   «Pídelo tú mismo» — el pedido de prueba de la demo
   ------------------------------------------------------------
   La venta de Leogin no es «un menú bonito»: es «el pedido entra
   solo y suena». Hasta 2026-10-27 eso solo se contaba; la demo
   dejaba elegir término y extras y terminaba en el precio, sin
   botón (auditoría de experiencia, EV-01). Ahora el visitante pide
   y ve —y oye— cómo le llega a la cocina.

   Dos caminos, sin base de datos:
     · En el mismo aparato: al enviar, la demo enseña el panel.
     · Celular + PC: la web abre una SALA con un código de un solo
       uso y lo pone en el QR (`?sala=`). El celular manda el pedido
       por un canal de difusión de Supabase Realtime (`pidelo:<sala>`)
       y la PC, escuchando ese canal, lo hace sonar en su panel.
   Nada se guarda: la difusión no toca ninguna tabla.

   Lo que llega por el canal lo puede escribir cualquiera que sepa
   el código, así que se trata como entrada ajena: `limpiarPedido`
   recorta largos, cantidades y número de líneas, y descarta lo que
   no tenga forma de pedido. React escapa el texto al pintarlo.
   ============================================================ */

export interface LineaDemo {
  nombre: string;
  cantidad: number;
  /** «Término medio · Tocino», o '' sin opciones. */
  detalle: string;
  /** Lo que suma la línea (cantidad × precio con opciones). */
  importe?: number;
}

export type TipoPedidoDemo = 'DELIVERY' | 'PICKUP' | 'DINE_IN';
const TIPOS: readonly TipoPedidoDemo[] = ['DELIVERY', 'PICKUP', 'DINE_IN'];
/** La mesa de la demo cuando se pide «en mesa». */
export const MESA_DEMO = 4;

export interface PedidoDemo {
  /** Nombre que escribió el visitante, o '' si lo dejó vacío. */
  cliente: string;
  lineas: LineaDemo[];
  /** Con el envío incluido. */
  total: number;
  /** Lo que se cobra por llevarlo (D12-15); solo a domicilio. */
  envio?: number;
  /** Cómo lo pidió (D12-05). Sin él —una página abierta de antes— es de mesa. */
  tipo?: TipoPedidoDemo;
  mesa?: number;
  /** Cuándo se envió (ms), para el «hace 3 s» del panel. */
  enviado: number;
}

/** Entrega y pago de ejemplo (D12-15): fijos, nunca se piden datos reales. */
export const ENTREGA_DEMO = { zona: 'Zona 10', direccion: '6a avenida 12-34', envio: 15 } as const;

export function envioDemo(tipo: TipoPedidoDemo | undefined): number {
  return tipo === 'DELIVERY' ? ENTREGA_DEMO.envio : 0;
}

/** Los renglones «Ejemplo» de la hoja, según la modalidad. */
export function entregaDemo(tipo: TipoPedidoDemo | undefined, mesa?: number | null): { titulo: string; filas: Array<[string, string]> } {
  if (tipo === 'DELIVERY') return { titulo: 'Entrega a domicilio', filas: [['Zona', ENTREGA_DEMO.zona], ['Dirección', ENTREGA_DEMO.direccion], ['Pago', 'Efectivo al recibir']] };
  if (tipo === 'PICKUP') return { titulo: 'Para llevar', filas: [['Recoge', 'En unos 20 minutos'], ['Pago', 'Efectivo al recoger']] };
  return { titulo: `Mesa ${mesa ?? MESA_DEMO}`, filas: [['Entrega', 'Se sirve en la mesa'], ['Pago', 'Al pedir la cuenta']] };
}

export const EVENTO_PEDIDO = 'pedido';
/** PEDIDOS-02: «Aceptar» y «Marcar listo» viajan por la misma sala para que
    la cocina de la portada y la vista del celular no se contradigan. */
export const EVENTO_ETAPA = 'etapa';
export type EtapaDemo = 'nuevo' | 'cocina' | 'listo';
const ETAPAS: readonly EtapaDemo[] = ['nuevo', 'cocina', 'listo'];

/** La etapa que llegó por el canal, o null si no es una de las tres. */
export function limpiarEtapa(crudo: unknown): EtapaDemo | null {
  if (!crudo || typeof crudo !== 'object') return null;
  const e = (crudo as Record<string, unknown>).etapa;
  return typeof e === 'string' && (ETAPAS as readonly string[]).includes(e) ? e as EtapaDemo : null;
}

/** Una etapa no retrocede: un mensaje viejo que llega tarde no devuelve a
    «Nuevo» un pedido que ya está listo. */
export function etapaSiguiente(actual: EtapaDemo, llegada: EtapaDemo): EtapaDemo {
  return ETAPAS.indexOf(llegada) > ETAPAS.indexOf(actual) ? llegada : actual;
}
export const MAX_LINEAS = 12;
const MAX_NOMBRE = 24;
const MAX_PLATILLO = 40;
const MAX_DETALLE = 60;
const MAX_CANTIDAD = 20;

/** Código de sala: 8 caracteres sin los que se confunden (0/O, 1/l/I). */
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789';
const SALA_RE = /^[a-hj-km-np-z2-9]{8}$/;

export function nuevaSala(azar: (n: number) => Uint8Array = aleatorio): string {
  return Array.from(azar(8), (b) => ALFABETO[b % ALFABETO.length]).join('');
}

function aleatorio(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

/** La sala de la URL, o null si no tiene forma de sala. */
export function salaValida(valor: string | null | undefined): string | null {
  return valor && SALA_RE.test(valor) ? valor : null;
}

export function canalDeSala(sala: string): string {
  return `pidelo:${sala}`;
}

/** Un texto ajeno: solo cadenas, sin saltos ni espacios de más, y recortado. */
function texto(valor: unknown, max: number): string {
  if (typeof valor !== 'string') return '';
  return valor.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Lo que encabeza la comanda: «A domicilio», «Para llevar» o «Mesa 4». */
export function lugarDelPedido(p: Pick<PedidoDemo, 'tipo' | 'mesa'>): string {
  if (p.tipo === 'DELIVERY') return 'A domicilio';
  if (p.tipo === 'PICKUP') return 'Para llevar';
  return `Mesa ${p.mesa ?? MESA_DEMO}`;
}

/** Arma el pedido de prueba con lo que hay en el carrito. */
export function pedidoDesdeCarrito(
  items: CartItem[], cliente: string, ahora: number = Date.now(),
  modo: { tipo?: TipoPedidoDemo; mesa?: number | null } = {},
): PedidoDemo {
  const lineas = items.slice(0, MAX_LINEAS).map((i) => ({
    nombre: texto(i.name, MAX_PLATILLO),
    cantidad: Math.min(MAX_CANTIDAD, Math.max(1, Math.round(i.quantity))),
    detalle: texto((i.options ?? []).map((o) => o.choiceName).join(' · '), MAX_DETALLE),
    importe: Math.round(i.price * i.quantity * 100) / 100,
  }));
  const envio = envioDemo(modo.tipo);
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0) + envio;
  return {
    cliente: texto(cliente, MAX_NOMBRE), lineas, total: Math.round(total * 100) / 100, enviado: ahora,
    ...(envio > 0 ? { envio } : {}),
    ...(modo.tipo ? { tipo: modo.tipo } : {}),
    ...(modo.tipo === 'DINE_IN' ? { mesa: modo.mesa ?? MESA_DEMO } : {}),
  };
}

/** Lo que llegó por el canal, limpio — o null si no es un pedido. */
export function limpiarPedido(crudo: unknown, ahora: number = Date.now()): PedidoDemo | null {
  if (!crudo || typeof crudo !== 'object') return null;
  const p = crudo as Record<string, unknown>;
  if (!Array.isArray(p.lineas)) return null;

  const lineas: LineaDemo[] = [];
  for (const l of p.lineas.slice(0, MAX_LINEAS)) {
    if (!l || typeof l !== 'object') continue;
    const r = l as Record<string, unknown>;
    const nombre = texto(r.nombre, MAX_PLATILLO);
    const cantidad = typeof r.cantidad === 'number' && Number.isFinite(r.cantidad)
      ? Math.min(MAX_CANTIDAD, Math.max(1, Math.round(r.cantidad)))
      : 1;
    const importe = typeof r.importe === 'number' && Number.isFinite(r.importe) && r.importe >= 0
      ? { importe: Math.min(Math.round(r.importe * 100) / 100, 99_999) } : {};
    if (nombre) lineas.push({ nombre, cantidad, detalle: texto(r.detalle, MAX_DETALLE), ...importe });
  }
  if (lineas.length === 0) return null;

  const total = typeof p.total === 'number' && Number.isFinite(p.total) && p.total >= 0
    ? Math.min(Math.round(p.total * 100) / 100, 99_999)
    : 0;
  // La hora del otro aparato no se cree: si viene del futuro o de hace
  // rato, el panel diría «hace −5 s» o «hace 3 h». Se usa la de llegada.
  const enviado = typeof p.enviado === 'number' && p.enviado <= ahora && ahora - p.enviado < 60_000
    ? p.enviado
    : ahora;

  const tipo = TIPOS.find((t) => t === p.tipo);
  const mesa = tipo === 'DINE_IN' && Number.isInteger(p.mesa) && (p.mesa as number) >= 1 && (p.mesa as number) <= 99
    ? { mesa: p.mesa as number } : {};
  const envio = tipo === 'DELIVERY' && typeof p.envio === 'number' && p.envio > 0 && p.envio <= total
    ? { envio: Math.round(p.envio * 100) / 100 } : {};
  return { cliente: texto(p.cliente, MAX_NOMBRE), lineas, total, enviado, ...envio, ...(tipo ? { tipo } : {}), ...mesa };
}
