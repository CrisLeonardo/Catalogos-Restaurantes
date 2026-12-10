/* ============================================================
   LISTA DE COMPRAS — reglas puras (plan 2026-12-07, fase 1)
   ------------------------------------------------------------
   La base (migración 217) arma la lista: comprar = «tener siempre»
   − lo que hay, redondeado a la presentación. Aquí vive lo que la
   pantalla necesita para enseñarla: cómo se dice cada cantidad,
   cuánto vale cada renglón, cómo se agrupa por proveedor y el texto
   para mandarla por WhatsApp. Sin servidor ni React: se prueba solo.
   ============================================================ */

export type RenglonCompra = {
  id: string;
  ingredientId: string | null;
  productId: string | null;
  supplierId: string | null;
  proveedor: string | null;
  descripcion: string;
  /** Unidad de la existencia (lbs, L, unidad…). */
  unidad: string;
  hay: number | null;
  tener: number | null;
  presentacionNombre: string | null;
  presentacionCantidad: number | null;
  /** En presentaciones si las hay; si no, en la unidad. */
  cantidad: number;
  /** Precio por presentación (o por unidad). Null = sin precio. */
  costoEstimado: number | null;
  costoReal: number | null;
  aMano: boolean;
  orden: number;
  compradoAt: string | null;
};

/** Lo que se puede contar o configurar: un insumo o algo que se revende. */
export type ArticuloCompra = {
  tipo: 'insumo' | 'platillo';
  id: string;
  nombre: string;
  unidad: string;
  hay: number;
  tener: number | null;
  supplierId: string | null;
  presentacionNombre: string | null;
  presentacionCantidad: number | null;
  costo: number;
  contadoAt: string | null;
};

const ABREVIATURA: Record<string, string> = { lbs: 'lb', unidad: '', pieza: '', porción: 'porc.' };

function numero(n: number): string {
  return new Intl.NumberFormat('es-GT', { maximumFractionDigits: 3 }).format(n);
}

/** «lbs» se dice «lb»; las unidades sueltas no se dicen. */
export function unidadCorta(unidad: string): string {
  return unidad in ABREVIATURA ? ABREVIATURA[unidad] : unidad;
}

/** «18 lb», «25», «2.5 L». */
export function cantidadEnUnidad(n: number, unidad: string): string {
  const u = unidadCorta(unidad);
  return u ? `${numero(n)} ${u}` : numero(n);
}

/** Plural sencillo del español: caja → cajas, quintal → quintales. */
export function plural(palabra: string): string {
  if (!palabra) return palabra;
  if (/[aeiouáéó]$/i.test(palabra)) return `${palabra}s`;
  if (/z$/i.test(palabra)) return `${palabra.slice(0, -1)}ces`;
  if (/[íú]$/i.test(palabra)) return `${palabra}es`;
  if (/s$/i.test(palabra)) return palabra;
  return `${palabra}es`;
}

/** La primera palabra de la presentación: «caja de 20 lb» → «caja». */
export function nombreCorto(presentacion: string): string {
  return presentacion.trim().split(/\s+/)[0] ?? presentacion;
}

/** Cómo se dice lo que hay que comprar: «1 caja», «3 garrafas», «18 lb». */
export function textoCantidad(r: Pick<RenglonCompra, 'cantidad' | 'unidad' | 'presentacionNombre'>): string {
  if (r.presentacionNombre) {
    const corto = nombreCorto(r.presentacionNombre);
    return `${numero(r.cantidad)} ${r.cantidad === 1 ? corto : plural(corto)}`;
  }
  return cantidadEnUnidad(r.cantidad, r.unidad);
}

/** Igual, pero con el contenido de la presentación: «1 caja de 20 lb». */
export function textoCantidadLargo(r: Pick<RenglonCompra, 'cantidad' | 'unidad' | 'presentacionNombre'>): string {
  if (!r.presentacionNombre) return cantidadEnUnidad(r.cantidad, r.unidad);
  const [primera, ...resto] = r.presentacionNombre.trim().split(/\s+/);
  const nombre = r.cantidad === 1 ? primera : plural(primera);
  return [numero(r.cantidad), nombre, ...resto].join(' ');
}

/** «hay 12 de 30 lb». Null si el renglón no viene del cálculo. */
export function textoHay(r: Pick<RenglonCompra, 'hay' | 'tener' | 'unidad'>): string | null {
  if (r.hay == null || r.tener == null) return null;
  return `hay ${numero(r.hay)} de ${cantidadEnUnidad(r.tener, r.unidad)}`;
}

export function precioDe(r: Pick<RenglonCompra, 'costoReal' | 'costoEstimado'>): number | null {
  return r.costoReal ?? r.costoEstimado;
}

export function subtotalDe(r: Pick<RenglonCompra, 'cantidad' | 'costoReal' | 'costoEstimado'>): number | null {
  const p = precioDe(r);
  return p == null ? null : Math.round(r.cantidad * p * 100) / 100;
}

export type GrupoCompra = {
  supplierId: string | null;
  nombre: string;
  renglones: RenglonCompra[];
  subtotal: number;
  sinPrecio: number;
};

const SIN_PROVEEDOR = 'Sin proveedor';

/** Por proveedor (los sin proveedor al final), cada grupo en el orden de la base. */
export function agrupar(renglones: RenglonCompra[]): GrupoCompra[] {
  const grupos = new Map<string, GrupoCompra>();
  for (const r of [...renglones].sort((a, b) => a.orden - b.orden)) {
    const clave = r.supplierId ?? '';
    let g = grupos.get(clave);
    if (!g) {
      g = { supplierId: r.supplierId, nombre: r.proveedor ?? SIN_PROVEEDOR, renglones: [], subtotal: 0, sinPrecio: 0 };
      grupos.set(clave, g);
    }
    g.renglones.push(r);
    const s = subtotalDe(r);
    if (s == null) g.sinPrecio += 1;
    else g.subtotal = Math.round((g.subtotal + s) * 100) / 100;
  }
  return [...grupos.values()].sort((a, b) => {
    if (!a.supplierId !== !b.supplierId) return a.supplierId ? -1 : 1;
    return a.nombre.localeCompare(b.nombre, 'es');
  });
}

export type ResumenCompra = {
  porComprar: number;
  totalPorComprar: number;
  sinPrecio: number;
  comprados: number;
  totalComprado: number;
};

export function resumir(renglones: RenglonCompra[]): ResumenCompra {
  const res: ResumenCompra = { porComprar: 0, totalPorComprar: 0, sinPrecio: 0, comprados: 0, totalComprado: 0 };
  for (const r of renglones) {
    const s = subtotalDe(r);
    if (r.compradoAt) {
      res.comprados += 1;
      res.totalComprado += s ?? 0;
    } else {
      res.porComprar += 1;
      if (s == null) res.sinPrecio += 1;
      else res.totalPorComprar += s;
    }
  }
  res.totalPorComprar = Math.round(res.totalPorComprar * 100) / 100;
  res.totalComprado = Math.round(res.totalComprado * 100) / 100;
  return res;
}

/** Días completos desde el conteo más viejo de lo que está en la lista.
 *  Null si nunca se contó nada de eso. */
export function diasDesdeConteo(contados: (string | null)[], ahora = Date.now()): number | null {
  if (contados.length === 0) return null;
  if (contados.some((c) => !c)) return null;
  const viejo = Math.min(...contados.map((c) => Date.parse(c as string)));
  return Math.floor((ahora - viejo) / 86_400_000);
}

/** Con más de tres días, la lista puede no coincidir con la bodega. */
export const DIAS_CONTEO_VIEJO = 3;

export function q(n: number): string {
  return `Q${new Intl.NumberFormat('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}`;
}

/** Sin centavos cuando son cero: «Q2,365», «Q12.50». */
export function qCorto(n: number): string {
  return Number.isInteger(n) ? `Q${new Intl.NumberFormat('es-GT').format(n)}` : q(n);
}

/** El texto que se manda a quien va a comprar. */
export function textoParaCompartir(restaurante: string, fecha: string, renglones: RenglonCompra[]): string {
  const pendientes = renglones.filter((r) => !r.compradoAt);
  const res = resumir(pendientes);
  const lineas = [`*Compras · ${restaurante} · ${fecha}*`];
  lineas.push(`≈ ${qCorto(res.totalPorComprar)}${res.sinPrecio ? ` · ${res.sinPrecio} sin precio` : ''}`);
  for (const g of agrupar(pendientes)) {
    lineas.push('', `*${g.nombre}*${g.subtotal ? ` (${qCorto(g.subtotal)})` : ''}`);
    for (const r of g.renglones) lineas.push(`• ${r.descripcion}: ${textoCantidadLargo(r)}`);
  }
  return lineas.join('\n');
}
