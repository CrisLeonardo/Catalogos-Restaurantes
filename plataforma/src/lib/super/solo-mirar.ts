/* ============================================================
   SOLO MIRAR — qué cuenta como escribir
   ------------------------------------------------------------
   Cuando el equipo de Leogin entra al panel de un cliente, entra a
   mirar. Que nada se guarde no puede depender de esconder botones: hay
   más de cien acciones en el panel, y varias pantallas escriben solas al
   abrirse (la señal del aparato, los avisos del teléfono, archivar
   pedidos viejos). Se corta donde pasan TODAS: en la petición a la base
   (lib/supabase/service.ts y server.ts). Lo que no está en la lista de
   lecturas se trata como escritura, y solo-mirar.test.ts obliga a
   clasificar cada función nueva.

   Puro: sin red ni cabeceras.
   ============================================================ */

export const PASE_COOKIE = 'leogin-control-pase';
/** La pone el proxy (`ver~<id>` o `cambios~<id>`). Nunca llega del navegador. */
export const CABECERA_SOPORTE = 'x-leogin-soporte';
export const MENSAJE_SOLO_MIRAR = 'Estás mirando este panel. Toca «Hacer cambios» para poder guardar.';

export type ModoPase = 'ver' | 'cambios' | 'fuera';
export type Pase = { usuario: string; restaurante: string; slug: string; modo: ModoPase; vence: number };

/** Lo que dice la cookie, SIN comprobar la firma (`~` separa: el valor de un
 *  pase firmado no puede llevar puntos). Quien da acceso la comprueba. */
export function partesDelPase(cookie: string | undefined): Pase | null {
  if (!cookie) return null;
  const [valor, vence] = cookie.split('.');
  const [usuario, restaurante, slug, modo] = (valor ?? '').split('~');
  if (!usuario || !slug || !['ver', 'cambios', 'fuera'].includes(modo)) return null;
  return { usuario, restaurante, slug, modo: modo as ModoPase, vence: Number(vence) || 0 };
}

/**
 * ¿Esta petición del panel `slug` es solo para mirar?
 *
 * Todo lo que no sea un permiso VIGENTE para cambiar ESTE local: una pestaña
 * vieja de otro cliente, o la de un pase ya vencido, tampoco guarda.
 */
export function soloMira(pase: Pase | null, slug: string | null, ahora = Date.now()): boolean {
  if (!pase) return false;
  return !(pase.modo === 'cambios' && pase.slug === slug && pase.vence > ahora);
}

/** Funciones de la base que solo leen (o solo cuentan intentos). */
export const RPC_QUE_SOLO_LEEN: ReadonlySet<string> = new Set([
  'check_delivery_coverage', 'get_group_branches', 'visit_stats',
  'leogin_analitica', 'leogin_archivos_en_uso', 'leogin_atrae_senales', 'leogin_compras_de_clientes',
  'leogin_compute_monthly_fee', 'leogin_contexto_caja',
  'leogin_contexto_pago_mesa', 'leogin_correo_del_dueno', 'leogin_cuentas_sin_restaurante', 'leogin_fee_breakdown',
  'leogin_fuera_de_plazo', 'leogin_leer_periodo_caja_limites', 'leogin_motivo_sin_prueba', 'leogin_puntos_compra', 'leogin_rate_limit',
  'leogin_receptores_caja', 'leogin_recuperar_cierre_caja', 'leogin_recuperar_intento_cobro',
  'leogin_resumen_pedidos_vivos', 'leogin_rondas_cocina', 'leogin_sales_report', 'leogin_saldos_platos_mesa',
  'leogin_super_cuentas', 'leogin_super_sesiones', 'leogin_super_tareas',
  'leogin_salud_restaurantes', 'leogin_super_clientes', 'leogin_unidades_vendidas',
]);

export function esEscritura(url: string, metodo = 'GET'): boolean {
  const m = metodo.toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  const ruta = new URL(url, 'http://x').pathname;
  const rest = ruta.match(/\/rest\/v1\/(rpc\/)?([^/]+)/);
  if (rest) {
    if (rest[1]) return !RPC_QUE_SOLO_LEEN.has(rest[2]);
    // La bitácora y lo del propio super admin sí se escriben.
    return !rest[2].startsWith('super_');
  }
  if (/\/storage\/v1\/object\/(sign|list|info)\b/.test(ruta)) return false;
  if (ruta.includes('/storage/v1/')) return true;
  // Renovar la propia sesión no es tocar al cliente; administrar cuentas, sí.
  return ruta.includes('/auth/v1/admin/');
}

/** Aparatos y accesos que el cliente ve en su panel: el de Leogin no es suyo,
 *  así que no se anota ahí ni siquiera pudiendo hacer cambios. */
const RASTROS: ReadonlySet<string> = new Set(['restaurant_devices', 'push_subscriptions', 'panel_access_log']);

export function esRastro(url: string, metodo = 'GET'): boolean {
  const tabla = new URL(url, 'http://x').pathname.match(/\/rest\/v1\/([^/]+)/)?.[1];
  return !!tabla && RASTROS.has(tabla) && esEscritura(url, metodo);
}

/** Lo que ve quien intentó guardar: la forma de un error de PostgREST. */
export function respuestaSoloMirar(): Response {
  return new Response(
    JSON.stringify({ code: 'LGP90', message: MENSAJE_SOLO_MIRAR, details: null, hint: null }),
    { status: 403, headers: { 'content-type': 'application/json' } },
  );
}
