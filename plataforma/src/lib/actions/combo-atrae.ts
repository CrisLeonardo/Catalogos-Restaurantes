'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { contextoDeCatalogo, topeDeProductos, type ContextoCatalogo } from '@/lib/catalogo/contexto';
import { validarPrecio } from '@/lib/catalogo/reglas';
import { listaDicha, MAX_ACOMPANAN, nombreDelCombo, opcionesDelCombo, partesDe, traeJusto } from '@/lib/combo-atrae';
import { precioEnCarta } from '@/lib/menu/opciones';
import { logActivity } from '@/lib/activity';
import type { ProductOptionGroup } from '@/types';

/* «El combo» de Atrae clientes (auditoría 2026-12-25, etapa 3): el dueño
   escoge con qué va y su precio, y el combo queda en la carta como un
   platillo más, en la sección «Combos». Así el precio del cartel es el que
   se cobra. Crea lo mismo que se podría crear en Menú, con su permiso. */

const UUID = /^[0-9a-f-]{36}$/i;
const NO_SE_PUDO = 'No se pudo poner en tu carta. Vuelve a intentarlo.';

export interface ComboPuesto { id: string; nombre: string; precio: number; linea: string }

interface Fila {
  id: string; name: string; price: number; options: ProductOptionGroup[] | null; image_url: string | null;
  category_id: string | null; station_id: string | null; is_active: boolean; is_available: boolean; sort_order: number | null;
}

/** La sección «Combos» de la carta; si no hay, se crea al final. Sin permiso para crearla, la del platillo. */
async function seccionDeCombos(ctx: ContextoCatalogo, delPlatillo: string | null): Promise<string | null> {
  const { data } = await ctx.db.from('categories').select('id, name, is_active, sort_order').eq('restaurant_id', ctx.restaurantId);
  const cs = (data ?? []) as { id: string; name: string; is_active: boolean | null; sort_order: number | null }[];
  // La que se llama así; si no, la suya: «Combos y familiares», «Promos y combos».
  const activas = cs.filter((c) => c.is_active !== false);
  const ya = activas.find((c) => /^combos?$/i.test(c.name.trim())) ?? activas.find((c) => /\bcombos?\b/i.test(c.name));
  if (ya) return ya.id;
  const { data: nueva } = await ctx.db.from('categories')
    .insert({ restaurant_id: ctx.restaurantId, name: 'Combos', sort_order: Math.max(-1, ...cs.map((c) => c.sort_order ?? 0)) + 1 })
    .select('id').single();
  return (nueva?.id as string | undefined) ?? delPlatillo;
}

export async function crearCombo(restaurantId: string, pedido: { platilloId: string; con: string[]; precio: number }): Promise<{ ok: true; combo: ComboPuesto } | { error: string }> {
  const ids = [...new Set([pedido?.platilloId, ...(Array.isArray(pedido?.con) ? pedido.con : [])])];
  if (!UUID.test(restaurantId) || ids.some((id) => typeof id !== 'string' || !UUID.test(id))) return { error: NO_SE_PUDO };
  if (ids.length < 2) return { error: 'Elige con qué va.' };
  if (ids.length > MAX_ACOMPANAN + 1) return { error: `Un combo de aquí lleva hasta ${MAX_ACOMPANAN + 1} cosas. Para uno más grande, ármalo en Menú.` };
  const precio = validarPrecio(pedido.precio);
  if ('error' in precio) return precio;
  if (!(precio.valor > 0)) return { error: 'Escribe el precio del combo.' };

  const ctx = await contextoDeCatalogo(restaurantId);
  // La sesión puede haber cambiado de restaurante en otra pestaña: nunca se escribe en el que no se ve.
  if (!ctx || ctx.restaurantId !== restaurantId) return { error: 'Para poner platillos en la carta necesitas permiso de Catálogo.' };

  const { data, error: alLeer } = await ctx.db.from('products')
    .select('id, name, price, options, image_url, category_id, station_id, is_active, is_available, sort_order')
    .eq('restaurant_id', restaurantId);
  if (alLeer || !data) return { error: NO_SE_PUDO };
  const carta = data as Fila[];
  const partes = ids.flatMap((id) => carta.find((p) => p.id === id && p.is_active) ?? []);
  if (partes.length < ids.length) return { error: 'Uno de esos platillos ya no está en tu carta. Elige otro.' };
  if (partes.some((p) => partesDe(p.options))) return { error: 'Un combo no puede llevar otro combo.' };

  // Tocar dos veces, o armarlo de nuevo otro día, no pone dos iguales.
  const ya = carta.find((p) => traeJusto(partesDe(p.options), ids));
  if (ya) {
    if (!ya.is_active || !ya.is_available) return { error: `Ya tienes ese combo («${ya.name}»), pero está oculto o agotado. Actívalo en Menú.` };
    return { ok: true, combo: { id: ya.id, nombre: ya.name, precio: precioEnCarta(Number(ya.price), ya.options), linea: '' } };
  }

  const suma = partes.reduce((s, p) => s + precioEnCarta(Number(p.price), p.options), 0);
  if (precio.valor >= suma) return { error: 'El combo tiene que costar menos que por separado.' };
  const lleno = await topeDeProductos(ctx);
  if (lleno) return { error: lleno };

  const [principal] = partes, nombres = partes.map((p) => p.name), nombre = nombreDelCombo(nombres, carta.map((p) => p.name)), linea = listaDicha(nombres);
  const seccion = await seccionDeCombos(ctx, principal.category_id);
  // Se prepara donde se prepara el platillo principal, aunque la sección «Combos» no tenga estación.
  let estacion = principal.station_id;
  if (!estacion && principal.category_id) {
    const { data: suya } = await ctx.db.from('categories').select('station_id').eq('id', principal.category_id).maybeSingle();
    estacion = (suya?.station_id as string | null | undefined) ?? null;
  }
  const { data: creado, error } = await ctx.db.from('products').insert({
    restaurant_id: restaurantId,
    category_id: seccion,
    name: nombre,
    description: linea,
    price: precio.valor,
    image_url: principal.image_url,
    options: opcionesDelCombo(partes),
    station_id: estacion,
    is_available: true,
    is_active: true,
    sort_order: Math.max(-1, ...carta.map((p) => p.sort_order ?? 0)) + 1,
  }).select('id').single();
  // Los errores que la base explica (candados LGD) se dicen tal cual.
  if (error || !creado) return { error: error && ['LGD01', 'LGD02'].includes(error.code) ? error.message : NO_SE_PUDO };

  await logActivity({ restaurantId, actorId: ctx.userId, action: 'combo_creado', entity: nombre, meta: { producto: creado.id, partes: nombres, precio: precio.valor, porSeparado: Math.round(suma * 100) / 100 } });
  revalidatePath('/admin/menu');
  updateTag(`menu:${restaurantId}`);
  return { ok: true, combo: { id: creado.id as string, nombre, precio: precio.valor, linea } };
}
