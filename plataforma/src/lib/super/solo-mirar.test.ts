import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RPC_QUE_SOLO_LEEN, esEscritura, esRastro, partesDelPase, respuestaSoloMirar, soloMira, type Pase,
} from './solo-mirar';

const REST = 'http://127.0.0.1:54321/rest/v1';
const AHORA = 1_800_000_000_000;
const pase = (extra: Partial<Pase> = {}): Pase => ({
  usuario: 'u1', restaurante: 'r1', slug: 'el-local', modo: 'cambios', vence: AHORA + 60_000, ...extra,
});

/** Lo que cambia algo. Una función nueva entra aquí o en RPC_QUE_SOLO_LEEN. */
const ESCRIBEN = new Set([
  'api_key_touch', 'cancel_public_order', 'claim_print_jobs', 'fel_siguiente_correlativo', 'increment_coupon_usage',
  'move_order_item', 'place_order', 'restock_order', 'upsert_customer', 'vitrina_archivar_edicion', 'void_order',
  'void_order_item',
  'leogin_abrir_cobro_al_contratar', 'leogin_abrir_lista_compra', 'leogin_activar_control', 'leogin_agotar_ingrediente',
  'leogin_ajustar_existencias', 'leogin_aplicar_lote_catalogo', 'leogin_apply_auto_price', 'leogin_apply_auto_price_all',
  'leogin_archive_abandoned_orders', 'leogin_borrar_categoria', 'leogin_cambiar_plan_en_prueba',
  'leogin_cerrar_cuenta_pagada', 'leogin_cerrar_saldo_mesa', 'leogin_cerrar_sesiones_de', 'leogin_cobrar_parte_mesa_idempotente',
  'leogin_cobrar_pedido', 'leogin_confirmar_cierre_caja_con_recibo', 'leogin_confirmar_pago_en_linea', 'leogin_descontar_mesa',
  'leogin_confirmar_prueba_de_plan', 'leogin_confirmar_traspaso_caja', 'leogin_contar_compras', 'leogin_contratar_plan',
  'leogin_crear_compra', 'leogin_crear_pedido', 'leogin_crear_pedido_menu', 'leogin_fijar_precio_vigente',
  'leogin_generate_monthly_invoices', 'leogin_grupo_guardar_parte', 'leogin_grupo_quitar_linea',
  'leogin_guardar_borrador_caja', 'leogin_guardar_lista_compra', 'leogin_guardar_partes_mesa', 'leogin_guardar_reserva',
  'leogin_iniciar_prueba_de_plan', 'leogin_loyalty_apply', 'leogin_marcar_agotado', 'leogin_mover_categoria',
  'leogin_next_po_folio', 'leogin_operar_pedido', 'leogin_prever_mesa_de_reserva', 'leogin_process_overdue', 'leogin_prospecto_visita',
  'leogin_receive_purchase_order', 'leogin_reemplazar_receta', 'leogin_registrar_abono_mesa',
  'leogin_sentar_desde_recepcion', 'leogin_solicitar_traspaso_caja', 'leogin_suspender_por_impago',
  'leogin_pedido_sin_internet', 'leogin_pedir_revision', 'leogin_super_cerrar_sesiones', 'leogin_super_quitar_control',
  'leogin_sync_restaurant_status', 'leogin_terminar_pedido_prueba', 'leogin_tomar_avisos_de_cobro',
  'leogin_tomar_avisos_de_prueba', 'leogin_transicion_cocina', 'leogin_transicion_mesa', 'leogin_trasladar_mesa',
  'leogin_usar_pase_de_revision', 'leogin_visita_cartel',
]);

/** Las que llaman con el nombre en una variable, revisadas a mano. */
const CON_VARIABLE = ['lib/actions/billing.ts'];

/** Los tres de la casa, el proxy (renueva la sesión), los dos que solo
 *  comprueban una contraseña y el del correo de recuperación. */
const CLIENTES = [
  'lib/actions/password-change.ts', 'lib/actions/reauth.ts', 'lib/auth/recovery-email.ts',
  'lib/supabase/client.ts', 'lib/supabase/server.ts', 'lib/supabase/service.ts', 'proxy.ts',
];

function fuentes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) return fuentes(ruta);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [ruta] : [];
  });
}
const SRC = join(process.cwd(), 'src');
const archivos = fuentes(SRC).map((ruta) => ({ ruta: ruta.slice(SRC.length + 1).replaceAll('\\', '/'), texto: readFileSync(ruta, 'utf8') }));

describe('solo mirar: cada función de la base está clasificada', () => {
  const usadas = new Set(archivos.flatMap(({ texto }) => [...texto.matchAll(/\.rpc\(\s*['"`](\w+)/g)].map((m) => m[1])));

  it('encuentra las llamadas (si no, esta prueba no prueba nada)', () => {
    expect(usadas.size).toBeGreaterThan(70);
  });

  it('ninguna sin clasificar, y ninguna en las dos listas', () => {
    expect([...usadas].filter((f) => !RPC_QUE_SOLO_LEEN.has(f) && !ESCRIBEN.has(f))).toEqual([]);
    expect([...ESCRIBEN].filter((f) => RPC_QUE_SOLO_LEEN.has(f))).toEqual([]);
  });

  it('las que llevan el nombre en una variable son las conocidas', () => {
    const otras = archivos.filter(({ texto }) => /\.rpc\(\s*[^'"`\s]/.test(texto)).map(({ ruta }) => ruta);
    expect(otras).toEqual(CON_VARIABLE);
  });

  it('nadie abre otro cliente de Supabase por su cuenta', () => {
    const propios = archivos
      .filter(({ texto }) => /@supabase\/(supabase-js|ssr)['"]/.test(texto) && /create(Server|Browser)?Client\b/.test(texto))
      .map(({ ruta }) => ruta).sort();
    expect(propios).toEqual(CLIENTES);
  });
});

describe('solo mirar: qué es escribir', () => {
  it('leer no es escribir', () => {
    expect(esEscritura(`${REST}/orders?select=*`)).toBe(false);
    expect(esEscritura(`${REST}/orders?select=*`, 'HEAD')).toBe(false);
    expect(esEscritura(`${REST}/rpc/leogin_salud_restaurantes`, 'POST')).toBe(false);
    expect(esEscritura('http://x/storage/v1/object/sign/comprobantes/a.png', 'POST')).toBe(false);
    expect(esEscritura('http://x/auth/v1/token?grant_type=refresh_token', 'POST')).toBe(false);
  });

  it('guardar, borrar y las funciones que no se conocen, sí', () => {
    for (const metodo of ['POST', 'PATCH', 'PUT', 'DELETE']) expect(esEscritura(`${REST}/products?id=eq.1`, metodo)).toBe(true);
    expect(esEscritura(`${REST}/rpc/place_order`, 'POST')).toBe(true);
    expect(esEscritura(`${REST}/rpc/una_que_no_existe_todavia`, 'POST')).toBe(true);
    expect(esEscritura('http://x/storage/v1/object/fotos/a.png', 'POST')).toBe(true);
    expect(esEscritura('http://x/auth/v1/admin/users/1', 'PUT')).toBe(true);
  });

  it('la bitácora del super admin sí se escribe mientras se mira', () => {
    expect(esEscritura(`${REST}/super_admin_log`, 'POST')).toBe(false);
  });

  it('el aparato de Leogin no queda entre los del cliente', () => {
    expect(esRastro(`${REST}/restaurant_devices?on_conflict=id`, 'POST')).toBe(true);
    expect(esRastro(`${REST}/panel_access_log`, 'POST')).toBe(true);
    expect(esRastro(`${REST}/restaurant_devices?select=*`)).toBe(false);
    expect(esRastro(`${REST}/products`, 'POST')).toBe(false);
  });

  it('lo que recibe quien intentó guardar es un error que las pantallas entienden', async () => {
    const r = respuestaSoloMirar();
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ code: 'LGP90', message: expect.stringContaining('Hacer cambios') });
  });
});

describe('solo mirar: el pase', () => {
  it('lee el usuario, el local, el modo y cuándo vence', () => {
    expect(partesDelPase('u1~r1~el-local~ver.1800000000000.firma')).toEqual(pase({ modo: 'ver', vence: 1_800_000_000_000 }));
  });

  it('lo que no tiene forma de pase no es un pase', () => {
    for (const c of [undefined, '', 'x', 'u1~r1~el-local~todo.1.f', '~r1~~ver.1.f']) expect(partesDelPase(c)).toBeNull();
  });

  it('solo un permiso vigente para ESE local deja guardar', () => {
    expect(soloMira(pase(), 'el-local', AHORA)).toBe(false);
    expect(soloMira(pase({ modo: 'ver' }), 'el-local', AHORA)).toBe(true);
    expect(soloMira(pase({ modo: 'fuera' }), 'el-local', AHORA)).toBe(true);
    expect(soloMira(pase(), 'otro-local', AHORA)).toBe(true);
    expect(soloMira(pase({ vence: AHORA - 1 }), 'el-local', AHORA)).toBe(true);
  });

  it('sin pase no aplica: es el personal del restaurante', () => {
    expect(soloMira(null, 'el-local', AHORA)).toBe(false);
  });
});
