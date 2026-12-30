-- ============================================================
--  Huellas de las funciones críticas · hasta la migración 240
--  GENERADO por scripts/huellas-funciones.mjs --escribir. No editar a mano.
--  ------------------------------------------------------------
--  Pégalo en el editor SQL de Supabase (producción). Solo lee.
--  «coincide» = la función desplegada es la del repositorio.
--  «DIFIERE» o «FALTA» = no abras pedidos hasta aclararlo: falta aplicar
--  una migración o alguien cambió la función a mano.
-- ============================================================
with esperadas(firma, huella) as (
  values
    ('leogin_abrir_cobro_al_contratar(p_restaurante uuid, p_antes numeric)', '5c16a548f5e19954156239ff0e3b7ca3'),
    ('leogin_apply_auto_price(p_restaurant_id uuid)', 'e2c814ab06b0022ad78ca52efea85ada'),
    ('leogin_apply_auto_price_all()', 'a0b3668e5eb34c9acd7fc55f7517fe6b'),
    ('leogin_bajar_a_tarifa_vigente()', '1504b8d00a8757ee55fe9ac413ebf134'),
    ('leogin_cambiar_plan_en_prueba(p_restaurante uuid, p_actor uuid, p_anterior text, p_nuevo text, p_nombre text, p_modulos_anteriores jsonb, p_modulos_nuevos jsonb, p_modos_anteriores jsonb, p_modos_nuevos jsonb, p_importe numeric)', 'a69188e981b2a78b2ffc9e6ddd4325b6'),
    ('leogin_catalog_plan_fee(p_plan text)', '1993aafccafe7166b79c4c11d575b8e9'),
    ('leogin_cerrar_cuenta_pagada(p_restaurant uuid, p_mesa integer, p_cuenta text, p_actor uuid, p_intento uuid)', '5b779b82c0f1c461dabfe38fea3d3544'),
    ('leogin_cerrar_pruebas_voluntarias()', '97570c11df7de64c25a4490412f8bf11'),
    ('leogin_cobrar_parte_mesa(p_restaurant uuid, p_mesa integer, p_items uuid[], p_pagos jsonb, p_actor uuid)', '32af80cb5b92f734a3b10ab9a7a206d6'),
    ('leogin_cobrar_parte_mesa_idempotente(p_restaurant uuid, p_mesa integer, p_items uuid[], p_pagos jsonb, p_actor uuid, p_intento uuid)', 'd6fb15f930d3e9739bed8f81970811cd'),
    ('leogin_cobrar_pedido(p_restaurante uuid, p_pedido uuid, p_actor uuid, p_metodo text, p_recibido numeric)', 'e35b07ec2024760bc895f1148c248934'),
    ('leogin_compute_monthly_fee(p_restaurant_id uuid, p_period_start date)', '802f95050c5773603e1c8a1020d0c002'),
    ('leogin_confirmar_cambio_de_plan(p_restaurante uuid, p_actor uuid, p_anterior text, p_nuevo text, p_nombre text, p_modulos_anteriores jsonb, p_modulos_nuevos jsonb, p_modos_anteriores jsonb, p_modos_nuevos jsonb, p_importe numeric, p_moneda text)', '17189f5f13f24c787df7fe821d24662e'),
    ('leogin_confirmar_cierre_caja(p_restaurant uuid, p_revision bigint, p_ultimo uuid, p_hasta timestamp with time zone, p_abierto uuid, p_fila jsonb, p_gastos uuid[], p_actor uuid)', '5dbf0c7dec10cd0a8097bf75e9a95c72'),
    ('leogin_confirmar_cierre_caja_con_recibo(p_restaurant uuid, p_revision bigint, p_ultimo uuid, p_hasta timestamp with time zone, p_abierto uuid, p_fila jsonb, p_gastos uuid[], p_actor uuid, p_intento uuid, p_solicitud jsonb, p_recibo jsonb)', 'b7a8b0f5b8a8173959928ce436de0919'),
    ('leogin_confirmar_pago_en_linea(p_checkout text, p_importe numeric, p_moneda text, p_intento text, p_metodo text)', 'bd596f3dcdbf47d084017891c64efd62'),
    ('leogin_confirmar_prueba_de_plan(p_restaurante uuid, p_actor uuid, p_plan text, p_importe numeric, p_vencimiento timestamp with time zone, p_acepta boolean)', 'ed225b8a0b00ca711ff252c4f37fba6c'),
    ('leogin_confirmar_traspaso_caja(p_restaurant uuid, p_corte uuid, p_recibe uuid)', 'c481caed1baa6a5a95eef38f62f85765'),
    ('leogin_contexto_pago_mesa(p_restaurant uuid, p_mesa integer)', '20313c85c98b07cf5e25f3700515e3bc'),
    ('leogin_contratar_plan(p_restaurante uuid, p_actor uuid, p_anterior text, p_nuevo text, p_nombre text, p_modulos_anteriores jsonb, p_modulos_nuevos jsonb, p_modos_anteriores jsonb, p_modos_nuevos jsonb, p_importe numeric, p_moneda text)', 'd369e6f5791618c3181c241769a29669'),
    ('leogin_crear_pedido(p_restaurant_id uuid, p_customer_name text, p_customer_phone text, p_order_type text, p_address text, p_delivery_zone text, p_delivery_lat double precision, p_delivery_lng double precision, p_customer_id uuid, p_subtotal numeric, p_delivery_fee numeric, p_total numeric, p_notes text, p_items jsonb, p_payment_method text, p_cash_amount numeric, p_tip numeric, p_client_id uuid, p_coupon_id uuid, p_discount numeric, p_reward_customer_id uuid, p_reward_ids uuid[])', '8771676b2b534f32fdc3ccff69f1bd35'),
    ('leogin_descontar_mesa(p_restaurant uuid, p_mesa integer, p_cuenta text, p_tipo text, p_valor numeric, p_motivo text, p_actor uuid, p_firmante uuid)', '375038758196cb9c73577497edd5ebf1'),
    ('leogin_fijar_precio_vigente(p_restaurant_id uuid)', 'f9d0bbcc51aee3e1ffcc1ee0ba07056f'),
    ('leogin_fuera_de_plazo(p_restaurant_id uuid)', '735a0a32907083f20797f9ecb5000e0d'),
    ('leogin_generate_monthly_invoices()', 'c0b5bba7bc567e2b073dc0f9788acb5d'),
    ('leogin_graduate_trials()', 'd9ee3d166b14ee94d9403255619aeaba'),
    ('leogin_guardar_borrador_caja(p_restaurant uuid, p_periodo timestamp with time zone, p_turno uuid, p_revision uuid, p_corte uuid, p_actor uuid, p_nombre text, p_payload jsonb)', 'f5c894250223c1425b8d83e429d6d423'),
    ('leogin_iniciar_prueba_de_plan(p_restaurante uuid, p_actor uuid, p_nuevo text, p_nombre text, p_modulos_anteriores jsonb, p_modulos_nuevos jsonb, p_modos_anteriores jsonb, p_modos_nuevos jsonb, p_importe numeric)', '07be76d51b4db62aa7f27e0bfbbe9c28'),
    ('leogin_motivo_sin_prueba(p_dueno uuid, p_restaurante uuid)', '744221548db018714584f842823e15f5'),
    ('leogin_permisos_por_trabajo(p_role text, p_perms jsonb)', '9ee6d3dd390f041865e95bdc66ab4939'),
    ('leogin_process_overdue()', '5d02732197876e3d9f6cdbcaa8cf6f5d'),
    ('leogin_puede(p_restaurant uuid, VARIADIC p_secciones text[])', 'b7ac055b303097c872dbe950888aebb4'),
    ('leogin_recuperar_cierre_caja(p_restaurant uuid, p_intento uuid, p_actor uuid, p_solicitud jsonb)', '15e1215732c832ef3d8e651b60e4f7e6'),
    ('leogin_recuperar_intento_cobro(p_restaurant uuid, p_mesa integer, p_intento uuid, p_operacion text, p_solicitud jsonb, p_actor uuid)', 'd2d0c28a8631853ca16015a3b099a6bc'),
    ('leogin_solicitar_traspaso_caja(p_restaurant uuid, p_corte uuid, p_entrega uuid, p_recibe uuid, p_nota text)', '7fcb377eb61db55f118ef858c576d109'),
    ('leogin_suspender_por_impago(p_restaurant_id uuid)', 'e7e97b4c1fdfe72313e05889f4ebee9a'),
    ('leogin_sync_restaurant_status(p_restaurant_id uuid)', '30ed9ae5a1ebb7a1c0beee6e471fba83'),
    ('leogin_tomar_avisos_de_cobro(p_ahora timestamp with time zone)', '4329eb74d06b11d82f6687404b56de7c'),
    ('leogin_tope_descuento(p_pedido orders)', '0ee114aa0d93ea3f6efbff5490a8e006'),
    ('leogin_validar_prueba_del_dueno()', '3444bfaa5160c829f0f22beeb7004145')
),
actuales as (
  select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as firma,
         md5(replace(p.prosrc, chr(13), '') || '|' || pg_get_function_result(p.oid)
      || '|' || p.prosecdef::text || '|' || coalesce(array_to_string(p.proconfig, ','), '')) as huella
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
)
select e.firma,
       case when a.firma is null then 'FALTA'
            when a.huella = e.huella then 'coincide'
            else 'DIFIERE' end as estado
  from esperadas e left join actuales a on a.firma = e.firma
 order by (a.huella is not distinct from e.huella), e.firma;
