/* Lo que Leogin te avisa al celular. Los que no se pueden apagar son los que
   dirían que algo anda mal con tu cuenta o con Leogin mismo. */

export type TipoDeAviso = 'salud' | 'pago' | 'alta' | 'sistema' | 'entrada';

export const AVISOS: { tipo: TipoDeAviso; nombre: string; detalle: string; fijo?: true }[] = [
  { tipo: 'salud', nombre: 'Se cayó la PC de un local en horario', detalle: 'O tiene muchas comandas sin imprimir' },
  { tipo: 'pago', nombre: 'Hay un pago por revisar', detalle: 'Un comprobante, o un pago en línea que no cuadró' },
  { tipo: 'alta', nombre: 'Alguien creó su restaurante', detalle: 'Un cliente nuevo que se registró solo' },
  { tipo: 'sistema', nombre: 'Se detuvo una tarea de Leogin', detalle: 'No se puede apagar', fijo: true },
  { tipo: 'entrada', nombre: 'Entraron a tu cuenta', detalle: 'No se puede apagar', fijo: true },
];

/** platform_settings: los tipos apagados, separados por coma. */
export const CLAVE_AVISOS_APAGADOS = 'super_avisos_apagados';

export function avisosApagados(valor: string | null | undefined): Set<TipoDeAviso> {
  const sePuede = new Set(AVISOS.filter((a) => !a.fijo).map((a) => a.tipo));
  return new Set((valor ?? '').split(',').filter((t): t is TipoDeAviso => sePuede.has(t as TipoDeAviso)));
}
