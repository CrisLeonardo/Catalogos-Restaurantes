/** Pedido hecho desde el QR de una mesa que nadie del local confirmó todavía
    (auditoría 28-nov, MENU-07): la URL de mesa es predecible, así que no
    entra a cocina —ni se confirma sola— hasta que alguien lo acepta. Los
    del mesero nacen en PREP, así que un DINE_IN en NEW es del comensal. */
export function esDeMesaSinConfirmar(o: { status: string; order_type?: string | null; table_number?: number | null }): boolean {
  // «Comer aquí» en el mostrador no lleva mesa: ese sigue su camino normal.
  return o.status === 'NEW' && o.order_type === 'DINE_IN' && o.table_number != null;
}
