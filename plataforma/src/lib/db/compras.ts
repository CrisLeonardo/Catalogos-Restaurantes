import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { faltaLaFuncion, faltaLaTabla } from '@/lib/db/migracion-ausente';
import type { ArticuloCompra, RenglonCompra } from '@/lib/compras/lista';

/* ============================================================
   LEER LA LISTA DE COMPRAS (migración 217)
   Abre la lista del restaurante (o crea una nueva con lo que falta)
   y trae lo que la pantalla necesita para contar y configurar.
   ============================================================ */

export type DatosCompras =
  | {
      ok: true;
      listaId: string;
      renglones: RenglonCompra[];
      articulos: ArticuloCompra[];
      proveedores: { id: string; name: string }[];
      /** Insumos sin «Tener siempre»: no entran a la lista. */
      sinTener: number;
    }
  | { ok: false; motivo: 'sin-migracion' | 'error' };

type FilaRenglon = {
  id: string; ingredient_id: string | null; product_id: string | null; supplier_id: string | null;
  descripcion: string; unidad: string; hay: number | null; tener: number | null;
  presentacion_nombre: string | null; presentacion_cantidad: number | null; cantidad: number;
  costo_estimado: number | null; costo_real: number | null; agregado_a_mano: boolean; orden: number;
  comprado_at: string | null;
};

const n = (v: unknown) => (v == null ? null : Number(v));

export async function leerCompras(restaurantId: string, actorId: string | null): Promise<DatosCompras> {
  const db = createServiceClient();
  const abierta = await db.rpc('leogin_abrir_lista_compra', {
    p_restaurant: restaurantId, p_actor: actorId, p_recalcular: false,
  });
  if (abierta.error) {
    return { ok: false, motivo: faltaLaFuncion(abierta.error) || faltaLaTabla(abierta.error) ? 'sin-migracion' : 'error' };
  }
  const listaId = abierta.data as string;

  const [renglones, insumos, platillos, proveedores] = await Promise.all([
    db.from('lista_compra_renglones')
      .select('id, ingredient_id, product_id, supplier_id, descripcion, unidad, hay, tener, presentacion_nombre, presentacion_cantidad, cantidad, costo_estimado, costo_real, agregado_a_mano, orden, comprado_at')
      .eq('lista_id', listaId)
      .order('orden'),
    db.from('ingredients')
      .select('id, name, unit, stock, nivel_surtido, supplier_id, presentacion_nombre, presentacion_cantidad, cost_per_unit, contado_at')
      .eq('restaurant_id', restaurantId)
      .order('name'),
    db.from('products')
      .select('id, name, stock, nivel_surtido, supplier_id, presentacion_nombre, presentacion_cantidad, cost, contado_at')
      .eq('restaurant_id', restaurantId)
      .eq('track_stock', true)
      .order('name'),
    db.from('suppliers')
      .select('id, name')
      .eq('restaurant_id', restaurantId)
      .eq('active', true)
      .order('name'),
  ]);
  if (renglones.error || insumos.error || platillos.error || proveedores.error) return { ok: false, motivo: 'error' };

  const nombreProveedor = new Map((proveedores.data ?? []).map((p) => [p.id as string, p.name as string]));

  const filas = (renglones.data ?? []) as FilaRenglon[];
  const lista: RenglonCompra[] = filas.map((f) => ({
    id: f.id,
    ingredientId: f.ingredient_id,
    productId: f.product_id,
    supplierId: f.supplier_id,
    proveedor: f.supplier_id ? nombreProveedor.get(f.supplier_id) ?? null : null,
    descripcion: f.descripcion,
    unidad: f.unidad,
    hay: n(f.hay),
    tener: n(f.tener),
    presentacionNombre: f.presentacion_nombre,
    presentacionCantidad: n(f.presentacion_cantidad),
    cantidad: Number(f.cantidad),
    costoEstimado: n(f.costo_estimado),
    costoReal: n(f.costo_real),
    aMano: f.agregado_a_mano,
    orden: f.orden,
    compradoAt: f.comprado_at,
  }));

  const articulos: ArticuloCompra[] = [
    ...(insumos.data ?? []).map((i) => ({
      tipo: 'insumo' as const,
      id: i.id as string,
      nombre: i.name as string,
      unidad: (i.unit as string) || 'unidad',
      hay: Math.max(0, Number(i.stock ?? 0)),
      tener: n(i.nivel_surtido),
      supplierId: (i.supplier_id as string | null) ?? null,
      presentacionNombre: (i.presentacion_nombre as string | null) ?? null,
      presentacionCantidad: n(i.presentacion_cantidad),
      costo: Number(i.cost_per_unit ?? 0),
      contadoAt: (i.contado_at as string | null) ?? null,
    })),
    ...(platillos.data ?? []).map((p) => ({
      tipo: 'platillo' as const,
      id: p.id as string,
      nombre: p.name as string,
      unidad: 'unidad',
      hay: Math.max(0, Number(p.stock ?? 0)),
      tener: n(p.nivel_surtido),
      supplierId: (p.supplier_id as string | null) ?? null,
      presentacionNombre: (p.presentacion_nombre as string | null) ?? null,
      presentacionCantidad: n(p.presentacion_cantidad),
      costo: Number(p.cost ?? 0),
      contadoAt: (p.contado_at as string | null) ?? null,
    })),
  ];

  return {
    ok: true,
    listaId,
    renglones: lista,
    articulos,
    proveedores: (proveedores.data ?? []).map((p) => ({ id: p.id as string, name: p.name as string })),
    sinTener: articulos.filter((a) => a.tipo === 'insumo' && a.tener == null).length,
  };
}
