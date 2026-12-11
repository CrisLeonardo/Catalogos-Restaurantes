'use server';

import { revalidatePath } from 'next/cache';
import { createServiceClient } from '@/lib/supabase/service';
import { autorizarCompras } from '@/lib/compras/autorizar';
import { mensajeDeCompra } from '@/lib/compras/estados';

/* ============================================================
   ACCIONES DE LA LISTA DE COMPRAS (plan 2026-12-07, fase 1)
   Cada una revisa permiso y módulo; las que cambian existencias o
   arman la lista pasan por las funciones de la migración 217.
   ============================================================ */

export type ResultadoCompras = { ok?: boolean; error?: string; id?: string; nombre?: string; cambios?: number; compras?: number; total?: number };

const RUTA = '/admin/compras';

function numeroValido(v: unknown, { min = 0, max = 1_000_000 } = {}): number | null {
  if (v === null || v === undefined || v === '') return null;
  const x = Number(v);
  return Number.isFinite(x) && x >= min && x <= max ? x : NaN;
}

async function rearmar(restaurantId: string, userId: string) {
  return createServiceClient().rpc('leogin_abrir_lista_compra', {
    p_restaurant: restaurantId, p_actor: userId, p_recalcular: true,
  });
}

// ── Marcar, cambiar o quitar un renglón ─────────────────────

export type CambioRenglon = {
  id: string;
  comprado?: boolean;
  cantidad?: number;
  /** Precio por presentación (o unidad). `null` vuelve al estimado. */
  costoReal?: number | null;
};

async function aplicarCambio(restaurantId: string, userId: string, c: CambioRenglon): Promise<string | null> {
  const fila: Record<string, unknown> = {};
  if (c.comprado !== undefined) {
    fila.comprado_at = c.comprado ? new Date().toISOString() : null;
    fila.comprado_por = c.comprado ? userId : null;
  }
  if (c.cantidad !== undefined) {
    const cant = numeroValido(c.cantidad);
    if (cant === null || Number.isNaN(cant) || cant <= 0) return 'La cantidad tiene que ser mayor que cero.';
    fila.cantidad = cant;
  }
  if (c.costoReal !== undefined) {
    const precio = numeroValido(c.costoReal);
    if (Number.isNaN(precio)) return 'El precio no es válido.';
    fila.costo_real = precio;
  }
  if (Object.keys(fila).length === 0) return null;
  const { data, error } = await createServiceClient()
    .from('lista_compra_renglones')
    .update(fila)
    .eq('id', c.id)
    .eq('restaurant_id', restaurantId)
    .select('id');
  if (error) return mensajeDeCompra(error, 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.');
  if (!data?.length) return 'Ese renglón ya no está en la lista.';
  return null;
}

export async function cambiarRenglon(restaurantId: string, cambio: CambioRenglon): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  const error = await aplicarCambio(restaurantId, auth.userId, cambio);
  if (error) return { error };
  revalidatePath(RUTA);
  return { ok: true };
}

/** Lo que se marcó sin señal, en orden. Sigue con los demás si uno falla. */
export async function sincronizarRenglones(restaurantId: string, cambios: CambioRenglon[]): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  let fallos = 0;
  for (const c of cambios.slice(0, 500)) {
    if (await aplicarCambio(restaurantId, auth.userId, c)) fallos += 1;
  }
  revalidatePath(RUTA);
  return fallos ? { error: `${fallos} ${fallos === 1 ? 'cambio no se pudo guardar' : 'cambios no se pudieron guardar'}.` } : { ok: true };
}

export async function quitarRenglon(restaurantId: string, id: string): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  const { error } = await createServiceClient()
    .from('lista_compra_renglones')
    .delete()
    .eq('id', id)
    .eq('restaurant_id', restaurantId);
  if (error) return { error: mensajeDeCompra(error, 'No se pudo quitar. Inténtalo de nuevo.') };
  revalidatePath(RUTA);
  return { ok: true };
}

// ── Agregar algo a mano (bolsas, gas…) ──────────────────────

export type RenglonAMano = {
  descripcion: string;
  cantidad: number;
  unidad: string;
  precio: number | null;
  supplierId: string | null;
};

export async function agregarAMano(restaurantId: string, r: RenglonAMano): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  const descripcion = r.descripcion.trim().slice(0, 120);
  if (!descripcion) return { error: 'Escribe qué hay que comprar.' };
  const cantidad = numeroValido(r.cantidad);
  if (cantidad === null || Number.isNaN(cantidad) || cantidad <= 0) return { error: 'La cantidad tiene que ser mayor que cero.' };
  const precio = numeroValido(r.precio);
  if (Number.isNaN(precio)) return { error: 'El precio no es válido.' };

  const db = createServiceClient();
  const abierta = await db.rpc('leogin_abrir_lista_compra', { p_restaurant: restaurantId, p_actor: auth.userId, p_recalcular: false });
  if (abierta.error) return { error: mensajeDeCompra(abierta.error, 'No se pudo abrir la lista.') };
  const { data: ultimo } = await db.from('lista_compra_renglones').select('orden')
    .eq('lista_id', abierta.data as string).order('orden', { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await db.from('lista_compra_renglones').insert({
    lista_id: abierta.data as string,
    restaurant_id: restaurantId,
    supplier_id: r.supplierId || null,
    descripcion,
    unidad: r.unidad.trim().slice(0, 24) || 'unidad',
    cantidad,
    costo_estimado: precio,
    agregado_a_mano: true,
    orden: ((ultimo?.orden as number | undefined) ?? 0) + 1,
  }).select('id').single();
  if (error) return { error: mensajeDeCompra(error, 'No se pudo agregar. Inténtalo de nuevo.') };
  revalidatePath(RUTA);
  return { ok: true, id: data.id as string };
}

// ── Contar lo que hay ───────────────────────────────────────

export type Conteo = { tipo: 'insumo' | 'platillo'; id: string; hay: number };

export async function contarCompras(restaurantId: string, conteos: Conteo[]): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  const limpios = [];
  for (const c of conteos.slice(0, 1000)) {
    const hay = numeroValido(c.hay);
    if (hay === null || Number.isNaN(hay)) return { error: 'Escribe cuánto hay (cero o más).' };
    limpios.push(c.tipo === 'platillo' ? { product_id: c.id, hay } : { ingredient_id: c.id, hay });
  }
  const { data, error } = await createServiceClient().rpc('leogin_contar_compras', {
    p_restaurant: restaurantId, p_conteos: limpios, p_actor: auth.userId,
  });
  if (error) return { error: mensajeDeCompra(error, 'No se pudo guardar el conteo. Inténtalo de nuevo.') };
  revalidatePath(RUTA);
  revalidatePath('/admin/inventario');
  return { ok: true, cambios: Number((data as { cambios?: number } | null)?.cambios ?? 0) };
}

// ── «Tener siempre», proveedor y presentación ───────────────

export type AjusteArticulo = {
  tipo: 'insumo' | 'platillo';
  id: string;
  tener?: number | null;
  supplierId?: string | null;
  presentacionNombre?: string | null;
  presentacionCantidad?: number | null;
};

async function aplicarAjuste(restaurantId: string, a: AjusteArticulo): Promise<string | null> {
  const fila: Record<string, unknown> = {};
  if (a.tener !== undefined) {
    const tener = numeroValido(a.tener);
    if (Number.isNaN(tener)) return '«Tener siempre» tiene que ser cero o más.';
    fila.nivel_surtido = tener;
  }
  if (a.supplierId !== undefined) fila.supplier_id = a.supplierId || null;
  if (a.presentacionNombre !== undefined || a.presentacionCantidad !== undefined) {
    const nombre = (a.presentacionNombre ?? '').trim().slice(0, 40);
    const cant = numeroValido(a.presentacionCantidad);
    if (!nombre && (cant === null || cant === 0)) {
      fila.presentacion_nombre = null;
      fila.presentacion_cantidad = null;
    } else if (!nombre || cant === null || Number.isNaN(cant) || cant <= 0) {
      return 'Para «Se compra en» escribe el nombre (caja, quintal…) y cuánto trae.';
    } else {
      fila.presentacion_nombre = nombre;
      fila.presentacion_cantidad = cant;
    }
  }
  if (Object.keys(fila).length === 0) return null;
  const { error } = await createServiceClient()
    .from(a.tipo === 'platillo' ? 'products' : 'ingredients')
    .update(fila)
    .eq('id', a.id)
    .eq('restaurant_id', restaurantId);
  return error ? mensajeDeCompra(error, 'No se pudo guardar. Inténtalo de nuevo.') : null;
}

export async function ajustarArticulos(restaurantId: string, ajustes: AjusteArticulo[]): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  for (const a of ajustes.slice(0, 1000)) {
    const error = await aplicarAjuste(restaurantId, a);
    if (error) return { error };
  }
  const { error } = await rearmar(restaurantId, auth.userId);
  if (error) return { error: mensajeDeCompra(error, 'Se guardó, pero la lista no se pudo rearmar. Toca «Recalcular».') };
  revalidatePath(RUTA);
  return { ok: true };
}

export async function recalcularLista(restaurantId: string): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  const { error } = await rearmar(restaurantId, auth.userId);
  if (error) return { error: mensajeDeCompra(error, 'No se pudo recalcular. Inténtalo de nuevo.') };
  revalidatePath(RUTA);
  return { ok: true };
}

/** Un proveedor con solo su nombre, desde la hoja de un insumo. */
export async function crearProveedorRapido(restaurantId: string, nombre: string): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  const name = nombre.trim().slice(0, 80);
  if (!name) return { error: 'Escribe el nombre del proveedor.' };
  const { data, error } = await createServiceClient()
    .from('suppliers')
    .insert({ restaurant_id: restaurantId, name })
    .select('id, name')
    .single();
  if (error) return { error: mensajeDeCompra(error, 'No se pudo crear el proveedor.') };
  revalidatePath(RUTA);
  revalidatePath('/admin/proveedores');
  return { ok: true, id: data.id as string, nombre: data.name as string };
}

// ── Guardar lo comprado ─────────────────────────────────────

export async function guardarLoComprado(restaurantId: string, listaId: string): Promise<ResultadoCompras> {
  const auth = await autorizarCompras(restaurantId);
  if ('error' in auth) return auth;
  const { data, error } = await createServiceClient().rpc('leogin_guardar_lista_compra', {
    p_restaurant: restaurantId, p_lista: listaId, p_actor: auth.userId,
  });
  if (error) return { error: mensajeDeCompra(error, 'No se pudo guardar lo comprado. Revisa la conexión e inténtalo de nuevo.') };
  const res = (data ?? {}) as { compras?: number; total?: number };
  revalidatePath(RUTA);
  revalidatePath('/admin/proveedores');
  revalidatePath('/admin/ingredientes');
  revalidatePath('/admin/inventario');
  return { ok: true, compras: Number(res.compras ?? 0), total: Number(res.total ?? 0) };
}
