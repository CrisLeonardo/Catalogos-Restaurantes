/* El descuento de una mesa: lo que la pantalla calcula antes de pedirlo.
   La cuenta de verdad la hace la base (migración 240); aquí es la vista
   previa, con las mismas reglas: se rebaja la comida, no la propina, y no
   entra un pedido que ya trae cupón, puntos o vale. */

import type { Order } from '@/types';

export type TipoDescuento = 'percent' | 'amount';

export const MOTIVO_MIN = 3;
export const MOTIVO_MAX = 200;
export const PORCENTAJES = [5, 10, 15, 20];
export const MOTIVOS = ['Una queja', 'Cumpleaños', 'Cliente de la casa', 'Error de cocina'];

/** Hasta dos decimales, sin pasar del 100 %. */
export function descuentoValido(tipo: unknown, valor: unknown): valor is number {
  return (tipo === 'percent' || tipo === 'amount') && typeof valor === 'number' && Number.isFinite(valor)
    && valor >= 0 && valor <= (tipo === 'percent' ? 100 : 99_999_999.99)
    && Math.abs(valor * 100 - Math.round(valor * 100)) < 1e-6;
}

export interface CuentaConDescuento {
  /** La comida que se puede rebajar. */
  base: number;
  /** Lo que ya tiene descontado, y por qué. */
  actual: number;
  motivo: string | null;
}

type Pedido = Pick<Order, 'status' | 'subtotal' | 'discount'>
  & Partial<Pick<Order, 'coupon_id' | 'coupon_code' | 'loyalty_discount' | 'gift_card_id' | 'descuento_motivo'>>;

/** Null si no hay nada que rebajar (todo trae cupón, puntos o vale). */
export function cuentaConDescuento(pedidos: readonly Pedido[]): CuentaConDescuento | null {
  const entran = pedidos.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCEL'
    && !o.coupon_id && !o.coupon_code && !Number(o.loyalty_discount ?? 0) && !o.gift_card_id);
  const suma = (campo: 'subtotal' | 'discount') =>
    entran.reduce((s, o) => s + Math.round(Number(o[campo] ?? 0) * 100), 0) / 100;
  const base = suma('subtotal');
  if (base <= 0) return null;
  return { base, actual: suma('discount'), motivo: entran.find((o) => o.descuento_motivo)?.descuento_motivo ?? null };
}

/** Lo que se quita, en quetzales. */
export function montoDescuento(base: number, tipo: TipoDescuento, valor: number): number {
  // En centésimas de centavo: 32.85 × 5 % es 1.6425 y no 1.6424999.
  return tipo === 'amount' ? valor : Math.round(Math.round(base * 100) * Math.round(valor * 100) / 10_000) / 100;
}
