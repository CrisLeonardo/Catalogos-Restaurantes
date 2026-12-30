-- ============================================================
--  ¿Qué migraciones tiene ESTA base? (091 → 146; 142-145 aún sin huella aquí)
--
--  Solo LEE: no cambia nada. Pégalo en Supabase → SQL Editor → Run.
--  Cada fila mira una huella que deja su migración (una tabla, una
--  columna, un disparador, una función…) y dice si está.
--
--    · aplicada = 'sí'  → ya corrió.
--    · aplicada = 'NO'  → falta: corre ese archivo de
--                         plataforma/supabase/migrations/.
--    · aplicada = '—'   → solo movió datos o precios una vez: no deja
--                         huella que se pueda mirar.
--
--  Fíjate en la columna «cuándo»: la 137 y la 138 van DESPUÉS de
--  desplegar el código nuevo (PLAN_ACCESO_Y_MONITOREO_2026-10-08.md).
--  Las demás se corren en orden de número.
-- ============================================================

with
huellas(n, que, ok, cuando) as (values
  ('091', 'permisos base de las tablas',
     has_table_privilege('authenticated', 'public.orders', 'SELECT'), ''),
  ('092', 'funciones sin EXECUTE público',
     to_regprocedure('public.leogin_receive_purchase_order(uuid,uuid)') is null
     or not has_function_privilege('anon', 'public.leogin_receive_purchase_order(uuid,uuid)', 'EXECUTE'), ''),
  ('093', 'cupón en el pedido (orders.coupon_id)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'coupon_id'), ''),
  ('094', 'PC principal (print_agents.is_active)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'print_agents' and column_name = 'is_active'), ''),
  ('095', 'piso del plan (leogin_module_included_in_plan)',
     exists (select 1 from pg_proc where proname = 'leogin_module_included_in_plan'), ''),
  ('096', 'pedidos por WhatsApp (restaurants.orders_whatsapp_enabled)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'restaurants' and column_name = 'orders_whatsapp_enabled'), ''),
  ('097', 'nota por platillo (order_items.note)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'order_items' and column_name = 'note'), ''),
  ('098', 'reporte de ventas en SQL',
     exists (select 1 from pg_proc where proname = 'leogin_sales_report'), ''),
  ('099', 'auto-archivo de domicilio y llevar',
     exists (select 1 from pg_proc where proname = 'leogin_archive_abandoned_delivery_orders'), ''),
  ('100', 'límite de intentos en Postgres (rate_limit_buckets)',
     to_regclass('public.rate_limit_buckets') is not null, ''),
  ('101', 'origen del pedido (orders.source)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'source'), ''),
  ('102', 'canal de WhatsApp (whatsapp_accounts)',
     to_regclass('public.whatsapp_accounts') is not null, ''),
  ('103', 'reparto (drivers)',
     to_regclass('public.drivers') is not null, ''),
  ('104', 'zonas a tabla (solo datos)', null, ''),
  ('106', 'transmisión FEL (fel_settings.api_clave_cipher)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fel_settings' and column_name = 'api_clave_cipher'), ''),
  ('107', 'canales externos (channel_product_map)',
     to_regclass('public.channel_product_map') is not null, ''),
  ('108', 'propinas en el reporte de ventas',
     exists (select 1 from pg_proc where proname = 'leogin_sales_report' and prosrc ilike '%tips%'), ''),
  ('109', 'bitácora de accesos al panel (panel_access_log)',
     to_regclass('public.panel_access_log') is not null, ''),
  ('110', 'PC principal por aparato (print_agents.activated_device_id)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'print_agents' and column_name = 'activated_device_id'), ''),
  ('111', 'precios de lanzamiento (solo datos)', null, ''),
  ('112', 'aparatos de confianza (restaurant_devices)',
     to_regclass('public.restaurant_devices') is not null, ''),
  ('113', 'membresías (restaurant_members)',
     to_regclass('public.restaurant_members') is not null, ''),
  ('114', 'invitaciones (restaurant_invitations)',
     to_regclass('public.restaurant_invitations') is not null, ''),
  ('115', 'sin descuento por volumen (se ve con la 120)', null, ''),
  ('116', 'adiós al rol GROUP_OWNER',
     exists (select 1 from pg_proc where proname = 'is_my_group_branch' and prosrc not ilike '%GROUP_OWNER%'), ''),
  ('117', 'my_role_in sin EXECUTE para sesiones',
     to_regprocedure('public.my_role_in(uuid)') is null
     or not has_function_privilege('authenticated', 'public.my_role_in(uuid)', 'EXECUTE'), ''),
  ('118', 'corrección fiscal FEL (fel_settings.regimen_iva)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fel_settings' and column_name = 'regimen_iva'), ''),
  ('119', 'grupo automático (solo datos)', null, ''),
  ('120', 'planes fijos sin a la carta',
     exists (select 1 from pg_proc where proname = 'leogin_compute_monthly_fee' and prosrc not ilike '%v_chan_disc%'), ''),
  ('121', 'tema claro por defecto (color_bg sin default)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'restaurant_themes' and column_name = 'color_bg' and is_nullable = 'YES'), ''),
  ('122', 'motivo al llamar al mesero (waiter_calls.reason)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'waiter_calls' and column_name = 'reason'), ''),
  ('123', 'salón y caja (cash_expenses)',
     to_regclass('public.cash_expenses') is not null, ''),
  ('124', 'anular recalcula la propina',
     exists (select 1 from pg_proc where proname = 'void_order_item' and prosrc ilike '%v_new_tip%'), ''),
  ('125', 'reparto de mesa compartido (table_splits)',
     to_regclass('public.table_splits') is not null, ''),
  ('126', 'anulación firmada siempre',
     exists (select 1 from pg_trigger where tgname = 'order_voids_exige_firma_trg'), ''),
  ('127', 'mesa por número (orders.table_number)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'table_number'), ''),
  ('128', 'sentar la mesa (table_sessions)',
     to_regclass('public.table_sessions') is not null, ''),
  ('129', 'pago mixto de mesa (order_payments)',
     to_regclass('public.order_payments') is not null, ''),
  ('130', 'impresión por estación (print_stations)',
     to_regclass('public.print_stations') is not null, ''),
  ('131', 'lista de cuentas del Super (admin_accounts)',
     to_regclass('public.admin_accounts') is not null, ''),
  ('132', 'bitácora del Super Admin (super_admin_log)',
     to_regclass('public.super_admin_log') is not null, ''),
  ('133', 'servido por línea (order_items.served_at)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'order_items' and column_name = 'served_at'), ''),
  ('134', 'alias de slug (restaurant_slug_aliases)',
     to_regclass('public.restaurant_slug_aliases') is not null, ''),
  ('135', 'anulaciones sin atar al personal (requested_by_name)',
     exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'order_voids' and column_name = 'requested_by_name'), ''),
  ('136', 'candados de escritura (nadie se hace Super Admin)',
     exists (select 1 from pg_trigger where tgname = 'candado_perfil')
     and not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname in ('profiles_update_own', 'profiles_insert_own')),
     'YA, sin esperar el despliegue'),
  ('137', 'Super Admin con segundo factor',
     exists (select 1 from pg_proc where proname = 'leogin_sesion_con_segundo_factor'),
     'DESPUÉS de desplegar'),
  ('138', 'salud de clientes (avisos al celular)',
     to_regclass('public.super_push_subscriptions') is not null,
     'DESPUÉS de la 137'),
  ('139', 'candados de pedidos y dinero',
     exists (select 1 from pg_trigger where tgname = 'candado_columnas_pedido'),
     'YA, sin esperar el despliegue'),
  ('140', 'permisos por sección en la base',
     exists (select 1 from pg_proc where proname = 'leogin_puede'),
     'YA, sin esperar el despliegue'),
  ('141', 'archivo de ediciones de la Vitrina (drop_editions)',
     to_regclass('public.drop_editions') is not null,
     'antes o después del despliegue'),
  ('146', 'cuenta Leogin: puente de sesión (cuenta_puentes)',
     to_regclass('public.cuenta_puentes') is not null
     and to_regclass('public.cuenta_restaurantes') is not null,
     'ANTES de desplegar'),
  ('147', 'lealtad: premio al primer pedido y sorpresa de la casa',
     exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'orders' and column_name = 'sorpresa'),
     'ANTES de desplegar'),
  ('148', 'paga tu plan: comprobantes de transferencia (payment_proofs)',
     to_regclass('public.payment_proofs') is not null
     and exists (select 1 from storage.buckets where id = 'payment-proofs'),
     'ANTES de desplegar'),
  -- La 149 (encargos y transferencia del comensal) la retira la 153: no se
  -- comprueba. Da igual si corrió o no; la 153 deja la base igual.
  ('149', 'encargos con cupo y transferencia del comensal — retirada por la 153',
     null,
     'no hace falta aplicarla'),
  ('150', 'plan En línea (EN_LINEA en la restricción y en el cobro)',
     exists (select 1 from pg_constraint
              where conname = 'restaurants_plan_actual_check'
                and pg_get_constraintdef(oid) like '%EN_LINEA%')
     and exists (select 1 from platform_settings where key = 'plan_price_EN_LINEA'),
     'ANTES de desplegar'),
  ('151', 'alergias de la mesa (table_sessions.allergies)',
     exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'table_sessions' and column_name = 'allergies'),
     'antes o después de desplegar'),
  ('152', 'pasar un plato a otra mesa (move_order_item)',
     to_regprocedure('public.move_order_item(uuid,integer,integer)') is not null,
     'ANTES de desplegar'),
  ('153', 'retira encargos y transferencia del comensal (sin encargo_fechas)',
     to_regclass('public.encargo_fechas') is null
     and not exists (select 1 from information_schema.columns
                      where table_schema = 'public' and table_name = 'orders' and column_name = 'transfer_status'),
     'DESPUÉS de desplegar (o a la vez)'),
  ('154', 'cupones: «válido hasta» vale el día completo en la zona del local',
     not exists (select 1 from coupons c join restaurants r on r.id = c.restaurant_id
                  where c.valid_until is not null
                    and (c.valid_until at time zone 'UTC')::time = time '00:00:00'
                    and (((c.valid_until at time zone 'UTC')::date)::timestamp
                           at time zone coalesce(r.timezone, 'America/Guatemala')) <> c.valid_until),
     'DESPUÉS de desplegar'),
  ('155', 'pausa de pedidos con hora de fin (restaurants.orders_paused_until)',
     exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'restaurants' and column_name = 'orders_paused_until'),
     'ANTES de desplegar'),
  ('156', 'receta y orden de categorías atómicos + candados entre restaurantes',
     to_regprocedure('public.leogin_reemplazar_receta(uuid,uuid,jsonb)') is not null
     and to_regprocedure('public.leogin_mover_categoria(uuid,uuid,integer)') is not null
     and exists (select 1 from pg_trigger where tgname = 'candado_receta_mismo_restaurante'),
     'ANTES de desplegar'),
  ('157', 'pedido, cupón y puntos en una sola operación (leogin_crear_pedido)',
     to_regprocedure('public.leogin_crear_pedido(uuid,text,text,text,text,text,double precision,double precision,uuid,numeric,numeric,numeric,text,jsonb,text,numeric,numeric,uuid,uuid,numeric,uuid,uuid[])') is not null,
     'ANTES de desplegar'),
  ('158', 'un solo corte de caja por periodo (índice cash_counts_un_corte_por_periodo)',
     exists (select 1 from pg_indexes where indexname = 'cash_counts_un_corte_por_periodo'),
     'ANTES de desplegar (o a la vez); si dice NO, hay cortes repetidos que revisar a mano'),
  ('159', 'compras: creación atómica (leogin_crear_compra) y estados que no retroceden',
     to_regprocedure('public.leogin_crear_compra(uuid,uuid,text,jsonb)') is not null
     and exists (select 1 from pg_trigger where tgname = 'candado_estado_compra'),
     'ANTES de desplegar (o a la vez)'),
  ('160', 'cobro parcial y cierre de mesa transaccionales',
     exists (select 1 from information_schema.columns where table_schema='public' and table_name='order_payments' and column_name='item_amounts')
     and to_regprocedure('public.leogin_cobrar_parte_mesa(uuid,integer,uuid[],jsonb,uuid)') is not null
     and to_regprocedure('public.leogin_confirmar_cierre_mesa(uuid,integer,uuid[],jsonb,uuid)') is not null,
     'ANTES de desplegar; después de 001–159'),
  ('161', 'identidad durable y recuperación del resultado del cobro',
     to_regclass('public.cobro_intentos') is not null
     and to_regprocedure('public.leogin_cobrar_parte_mesa_idempotente(uuid,integer,uuid[],jsonb,uuid,uuid)') is not null
     and to_regprocedure('public.leogin_cerrar_mesa_idempotente(uuid,integer,uuid[],jsonb,uuid,uuid,jsonb)') is not null,
     'ANTES de desplegar; después de la 160'),
  ('162', 'segundo factor restrictivo en cobro_intentos',
     exists (select 1 from pg_policy where polrelid=to_regclass('public.cobro_intentos')
       and polname='super_admin_segundo_factor' and not polpermissive),
     'ANTES de desplegar; después de la 161'),
  ('163', 'cierre sobre el saldo neto de cada pedido',
     to_regprocedure('public.leogin_cerrar_saldo_mesa(uuid,integer,uuid[],jsonb,uuid,uuid)') is not null,
     'ANTES de desplegar; después de la 162'),
  ('164', 'centavos exactos comunes al cobro y a la pantalla por platos',
     to_regprocedure('public.leogin_cuotas_platos_pedido(uuid,jsonb,jsonb)') is not null
     and to_regprocedure('public.leogin_saldos_platos_mesa(uuid,integer)') is not null,
     'ANTES de desplegar; después de la 163'),
  ('165', 'conserva el total al advertir cuotas no verificables',
     exists (select 1 from pg_proc where oid=to_regprocedure('public.leogin_saldos_platos_mesa(uuid,integer)')
       and prosrc like '%avisoCuotas%'),
     'ANTES de desplegar; después de la 164'),
  ('166', 'registro y cierre de caja coordinados por revisión',
     to_regclass('public.caja_control') is not null
     and to_regprocedure('public.leogin_confirmar_cierre_caja(uuid,bigint,uuid,timestamptz,uuid,jsonb,uuid[],uuid)') is not null
     and exists(select 1 from pg_trigger where tgname='registro_caja_pago' and not tgisinternal)
     and exists(select 1 from information_schema.columns where table_schema='public' and table_name='order_payments' and column_name='caja_registrado_en'),
     'ANTES de desplegar; después de la 165'),
  ('167', 'ventana de negocio de los registros de caja',
     exists(select 1 from pg_proc where oid=to_regprocedure('public.leogin_leer_periodo_caja(uuid,timestamptz,timestamptz,timestamptz)')
       and prosrc like '%g.caja_registrado_en>coalesce(p_gestion_desde%'),
     'ANTES de desplegar; después de la 166'),
  ('168', 'inicio del día inclusivo y último corte exclusivo en caja',
     to_regprocedure('public.leogin_leer_periodo_caja_limites(uuid,timestamptz,timestamptz,timestamptz,boolean)') is not null,
     'ANTES de desplegar; después de la 167'),
  ('169', 'abonos y partes de mesa persistentes',
     exists (select 1 from pg_class c join pg_policy p on p.polrelid=c.oid
       where c.oid=to_regclass('public.cobro_repartos_mesa') and c.relrowsecurity
         and p.polname='super_admin_segundo_factor' and not p.polpermissive)
     and to_regprocedure('public.leogin_contexto_pago_mesa(uuid,integer)') is not null
     and to_regprocedure('public.leogin_guardar_partes_mesa(uuid,integer,text,uuid,integer)') is not null
     and to_regprocedure('public.leogin_registrar_abono_mesa(uuid,integer,text,uuid,uuid[],jsonb,uuid,uuid)') is not null
     and to_regprocedure('public.leogin_cerrar_cuenta_pagada(uuid,integer,text,uuid,uuid)') is not null,
     'ANTES de desplegar; después de la 168'),
  ('170', 'identidad de cierre y recibo durable de caja',
     exists (select 1 from pg_class c join pg_policy p on p.polrelid=c.oid
       where c.oid=to_regclass('public.caja_recibos') and c.relrowsecurity
         and p.polname='super_admin_segundo_factor' and not p.polpermissive)
     and to_regprocedure('public.leogin_recuperar_cierre_caja(uuid,uuid,uuid,jsonb)') is not null
     and to_regprocedure('public.leogin_confirmar_cierre_caja_con_recibo(uuid,bigint,uuid,timestamptz,uuid,jsonb,uuid[],uuid,uuid,jsonb,jsonb)') is not null,
     'ANTES de desplegar; después de la 169'),
  ('171', 'borradores de Caja versionados por periodo',
     exists (select 1 from pg_class c join pg_policy p on p.polrelid=c.oid
       where c.oid=to_regclass('public.caja_borradores') and c.relrowsecurity
         and p.polname='super_admin_segundo_factor' and not p.polpermissive)
     and to_regprocedure('public.leogin_guardar_borrador_caja(uuid,timestamptz,uuid,uuid,uuid,uuid,text,jsonb)') is not null,
     'ANTES de desplegar; después de la 170'),
  ('172', 'traspaso formal entre responsables de Caja',
     exists (select 1 from pg_class c join pg_policy p on p.polrelid=c.oid
       where c.oid=to_regclass('public.caja_traspasos') and c.relrowsecurity
         and p.polname='super_admin_segundo_factor' and not p.polpermissive)
     and to_regprocedure('public.leogin_receptores_caja(uuid)') is not null
     and to_regprocedure('public.leogin_solicitar_traspaso_caja(uuid,uuid,uuid,uuid,text)') is not null
     and to_regprocedure('public.leogin_confirmar_traspaso_caja(uuid,uuid,uuid)') is not null,
     'ANTES de desplegar; después de la 171'),
  ('173', 'ciclo operativo de las mesas y protección durante la limpieza',
     to_regprocedure('public.leogin_transicion_mesa(uuid,integer,uuid,text,text,uuid)') is not null
     and exists (select 1 from pg_trigger where tgrelid='public.orders'::regclass
       and tgname='leogin_proteger_mesa_en_limpieza'),
     'ANTES de desplegar; después de la 172'),
  ('174', 'preferencias privadas de Servicio por perfil y alias de trabajo',
     exists (select 1 from pg_class c join pg_policy p on p.polrelid=c.oid
       where c.oid=to_regclass('public.servicio_preferencias') and c.relrowsecurity
         and p.polname='super_admin_segundo_factor' and not p.polpermissive),
     'ANTES de desplegar; después de la 173'),
  ('175', 'avance de Cocina por renglón, estación y pase',
     to_regprocedure('public.leogin_transicion_cocina(uuid,uuid,text,uuid,uuid[],timestamptz)') is not null
     and to_regprocedure('public.leogin_rondas_cocina(uuid,uuid[])') is not null
     and exists (select 1 from pg_trigger where tgrelid='public.orders'::regclass
       and tgname='leogin_proteger_pase_cocina'),
     'ANTES de desplegar; después de la 174'),
  ('176', 'transiciones recuperables y resumen de cobro y avisos de Pedidos',
     to_regprocedure('public.leogin_operar_pedido(uuid,uuid,uuid,uuid,text,timestamptz,text,uuid,integer,text,uuid)') is not null
     and to_regprocedure('public.leogin_resumen_pedidos_vivos(uuid,uuid[])') is not null
     and to_regclass('public.activity_log_intento_pedido_idx') is not null,
     'ANTES de desplegar; después de la 175'),
  ('177', 'permisos por trabajo: capacidades de Caja, sin null en el personal y arqueo ciego',
     to_regprocedure('public.leogin_permisos_por_trabajo(text,jsonb)') is not null
     and exists (select 1 from information_schema.columns
       where table_schema='public' and table_name='restaurants' and column_name='arqueo_ciego')
     and exists (select 1 from pg_trigger where tgrelid='public.restaurant_members'::regclass
       and tgname='leogin_miembro_sin_null')
     and not exists (select 1 from public.restaurant_members
       where role in ('STAFF','MANAGER') and jsonb_typeof(permissions) is distinct from 'array'),
     'ANTES de desplegar; después de la 176'),
  ('178', 'recepción: capacidad por franja, «no asistió» y aviso honesto',
     to_regprocedure('public.leogin_guardar_reserva(uuid,uuid,text,text,integer,date,time,text,integer,boolean,uuid)') is not null
     and exists (select 1 from information_schema.columns
       where table_schema='public' and table_name='waitlist_entries' and column_name='aviso_abierto_at')
     and exists (select 1 from information_schema.columns
       where table_schema='public' and table_name='restaurants' and column_name='duracion_reserva_min'),
     'ANTES de desplegar; después de la 177'),
  ('179', 'catálogo: lote todo o nada, borrar categoría con destino y sellos sin duplicar',
     to_regprocedure('public.leogin_aplicar_lote_catalogo(uuid,uuid[],jsonb,uuid)') is not null
     and to_regprocedure('public.leogin_borrar_categoria(uuid,uuid,uuid,uuid)') is not null
     and exists (select 1 from pg_trigger where tgname='candado_categoria_producto'),
     'ANTES de desplegar; después de la 178'),
  ('180', 'inventario: agotados con intención, por ingrediente, ajustes con motivo y activar en lote',
     exists (select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='vuelve_at')
     and exists (select 1 from pg_trigger where tgname='leogin_agotado_coherente')
     and to_regprocedure('public.leogin_ajustar_existencias(uuid,uuid,text,integer,text,text,uuid)') is not null
     and to_regprocedure('public.leogin_agotar_ingrediente(uuid,uuid,boolean,uuid)') is not null,
     'ANTES de desplegar; después de la 179'),
  ('182', 'sin prueba gratis: trial_days = 0 (los planes con pedidos se cobran desde el día uno)',
     exists (select 1 from public.platform_settings where key='trial_days' and value='0'),
     'antes o después de desplegar; independiente'),
  ('183', 'primeros pasos: pedido de prueba que no cuenta en cifras, caja, puntos ni existencias',
     exists (select 1 from information_schema.columns where table_schema='public' and table_name='orders' and column_name='es_prueba')
     and to_regprocedure('public.leogin_terminar_pedido_prueba(uuid,uuid,uuid)') is not null,
     'ANTES de desplegar; independiente de la 182'),
  ('184', 'para qué es cada aparato: cocina, caja o mesero abren directo en su pantalla',
     exists (select 1 from information_schema.columns where table_schema='public' and table_name='restaurant_devices' and column_name='uso'),
     'ANTES de desplegar; independiente de la 182 y la 183'),
  ('185', 'personalizar: el diseño anterior de la carta para «Volver al anterior»',
     exists (select 1 from information_schema.columns where table_schema='public' and table_name='restaurant_themes' and column_name='config_anterior'),
     'ANTES de desplegar; independiente de la 184'),
  ('186', 'ayuda: búsquedas sin respuesta (solo la frase) para agregar respuestas',
     to_regclass('public.ayuda_sin_respuesta') is not null,
     'antes o después de desplegar; independiente de la 184 y la 185'),
  ('187', 'superadmin: cola de trabajo con asuntos pospuestos o resueltos y notas de soporte',
     to_regclass('public.super_asuntos') is not null and to_regclass('public.super_eventos') is not null,
     'ANTES de desplegar; independiente de la 184–186'),
  ('188', 'carta que vende: embudo de la carta (vistas, fichas, carrito) sin datos del comensal',
     to_regclass('public.menu_embudo') is not null,
     'antes o después de desplegar; independiente'),
  ('189', 'estados del día: lo que se acabó o cambió hoy, con foto',
     to_regclass('public.menu_estados') is not null,
     'ANTES de desplegar; independiente de la 188'),
  ('190', 'pedido de la mesa compartido entre teléfonos',
     to_regclass('public.mesa_cuentas') is not null and to_regclass('public.mesa_cuenta_lineas') is not null,
     'ANTES de encender pedidoDeMesa en un restaurante'),
  ('191', 'precio acordado: cambiar precios globales no mueve la mensualidad de quien ya paga',
     exists (select 1 from information_schema.columns where table_schema='public' and table_name='restaurant_billing' and column_name='plan_del_precio')
     and to_regprocedure('public.leogin_fijar_precio_vigente(uuid)') is not null,
     'ANTES de desplegar; independiente'),
  ('192', 'olvidar a un comensal en un local (solicitud de borrado, conserva totales y facturas)',
     to_regprocedure('public.leogin_olvidar_comensal(uuid,text,boolean)') is not null,
     'cuando sea; sin código que dependa de ella'),
  ('193', 'archivos en uso: al borrar un local se borran sus fotos sueltas y sus comprobantes',
     to_regprocedure('public.leogin_archivos_en_uso(uuid)') is not null,
     'ANTES de desplegar (sin ella, borrar un local deja sus archivos y lo anota en la bitácora)'),
  ('194', 'al terminar la prueba gratis, el cobro empieza ese día (no nace vencido)',
     to_regprocedure('public.leogin_graduate_trials()') is not null
     -- la 203 reescribió la función y la variable pasó de v_hoy a hoy
     and pg_get_functiondef(to_regprocedure('public.leogin_graduate_trials()')) ~ 'started_at\s*=\s*(v_)?hoy',
     'antes o después de desplegar; independiente'),
  ('195', 'plazos de los datos personales (purga diaria) y fecha de la última exportación',
     to_regprocedure('public.leogin_purgar_datos_vencidos()') is not null
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='restaurants' and column_name='datos_exportados_at'),
     'antes o después de desplegar; el código no falla sin ella'),
  ('196', 'tarifas mensuales de contratación y conservación de acuerdos',
     to_regprocedure('public.leogin_catalog_plan_fee(text)') is not null,
     'antes de desplegar el código'),
  ('197', 'cupones en En línea y Estándar',
     to_regprocedure('public.leogin_validar_plan_del_cupon()') is not null,
     'antes de desplegar el código'),
  ('198', 'confirma el precio y cambia plan, cobro, modalidades y auditoría juntos',
     to_regprocedure('public.leogin_confirmar_cambio_de_plan(uuid,uuid,text,text,text,jsonb,jsonb,jsonb,jsonb,numeric,text)') is not null,
     'después de la 196 y antes de desplegar el código'),
  ('199', 'inventario de productos en Estándar',
     public.leogin_plan_module_floor('ESTANDAR')->'inventario' = 'true'::jsonb,
     'antes de desplegar el código'),
  ('200', 'cupo de platillos activos en Básico y En línea',
     to_regprocedure('public.leogin_validar_cupo_del_catalogo()') is not null,
     'antes de desplegar el código'),
  ('201', 'una estación de impresión nueva por local Estándar',
     to_regprocedure('public.leogin_validar_cupo_de_estaciones()') is not null,
     'antes de desplegar el código'),
  ('202', 'ranking de platillos por unidades en el reporte de ventas',
     pg_get_functiondef(to_regprocedure('public.leogin_sales_report(uuid,date,date,text,integer)')) like '%topByQuantity%',
     'antes de desplegar el código'),
  ('203', 'prueba voluntaria por restaurante con confirmación de cobro',
     to_regprocedure('public.leogin_cerrar_pruebas_voluntarias()') is not null,
     'antes de desplegar el código'),
  ('204', 'recordatorios de prueba por correo',
     to_regprocedure('public.leogin_tomar_avisos_de_prueba()') is not null,
     'antes de desplegar el código'),
  ('205', 'una prueba por dueño a la vez y cambio de plan durante la prueba',
     to_regprocedure('public.leogin_cambiar_plan_en_prueba(uuid,uuid,text,text,text,jsonb,jsonb,jsonb,jsonb,numeric)') is not null
     and exists (select 1 from pg_trigger where tgname = 'leogin_validar_prueba_del_dueno'),
     'después de la 204 y antes de desplegar el código'),
  ('206', 'mensualidades automáticas bajadas a la tarifa vigente (nunca sube)',
     to_regprocedure('public.leogin_bajar_a_tarifa_vigente()') is not null,
     'después de la 196, antes o junto con el despliegue'),
  ('207', 'entregar no es cobrar: cobro único de pedidos en línea y reparto confirmado',
     to_regprocedure('public.leogin_cobrar_pedido(uuid,uuid,uuid,text,numeric)') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'restaurants' and column_name = 'reparto_confirmado_en'),
     'antes de desplegar el código del PR #200'),
  ('208', 'reseñas en Google desde la encuesta',
     exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'restaurants' and column_name = 'google_review_url')
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'order_ratings' and column_name = 'abrio_google_at'),
     'antes o después del despliegue: el código funciona sin ella'),
  ('209', 'pedidos programados: hora del cliente y paso solo a cocina',
     exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'restaurants' and column_name = 'acepta_programados')
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'orders' and column_name = 'preparar_desde'),
     'antes o después del despliegue: el código funciona sin ella'),
  ('210', 'contacto oficial de soporte de Leogin en el panel',
     exists (select 1 from public.platform_settings
             where key = 'support_whatsapp' and regexp_replace(value, '[^0-9]', '', 'g') = '50244922337')
     and exists (select 1 from public.platform_settings
                 where key = 'support_email' and lower(trim(value)) = 'leogin.gt@gmail.com'),
     'antes o después del despliegue; comprueba los valores vigentes de soporte'),
  ('211', 'encargos y galería de trabajos realizados (encargo_ajustes, galeria_trabajos, encargo_pedidos)',
     to_regclass('public.encargo_ajustes') is not null
     and to_regclass('public.galeria_trabajos') is not null
     and to_regclass('public.encargo_pedidos') is not null,
     'antes del despliegue, seguida de la 212'),
  ('212', 'control de cupo al confirmar encargos',
     exists (select 1 from pg_trigger where tgrelid = to_regclass('public.encargo_pedidos')
             and tgname = 'validar_cupo_de_encargo' and tgenabled = 'O' and not tgisinternal),
     'antes del despliegue, después de la 211'),
  ('215', 'origen del pedido: qué pieza de Atrae clientes lo trajo (orders.origen)',
     exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'orders' and column_name = 'origen')
     and exists (select 1 from pg_proc where proname = 'leogin_candado_pedido' and prosrc ilike '%origen%'),
     'antes del despliegue'),
  ('216', 'puntos de compra y bienvenida al entregar el pedido',
     exists (select 1 from pg_trigger where tgrelid = to_regclass('public.orders')
             and tgname = 'leogin_acreditar_entrega' and tgenabled = 'O'),
     'antes del despliegue'),
  ('217', 'lista de compras (listas_compra, lista_compra_renglones, nivel_surtido)',
     to_regclass('public.listas_compra') is not null
     and to_regclass('public.lista_compra_renglones') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'ingredients' and column_name = 'nivel_surtido')
     and exists (select 1 from pg_proc where proname = 'leogin_guardar_lista_compra'),
     'antes del despliegue: sin ella Compras dice que no está lista'),
  ('220', 'cuatro planes, cupos de mesas y permiso de impresión',
     to_regprocedure('public.leogin_cupo_mesas(text)') is not null
     and exists (select 1 from pg_trigger where tgrelid = to_regclass('public.orders')
                 and tgname = 'orders_validar_mesa_del_plan' and tgenabled = 'O')
     and exists (select 1 from pg_trigger where tgrelid = to_regclass('public.print_jobs')
                 and tgname = 'print_jobs_validar_plan' and tgenabled = 'O'),
     'antes del despliegue de los cuatro planes'),
  ('221', 'carteles que venden: visitas, pedidos y oferta por cartel (atrae_carteles, orders.cartel_id)',
     to_regclass('public.atrae_carteles') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'orders' and column_name = 'cartel_id')
     and exists (select 1 from pg_proc where proname = 'leogin_candado_pedido' and prosrc ilike '%cartel_id%')
     and to_regprocedure('public.leogin_visita_cartel(uuid, text)') is not null
     and to_regprocedure('public.leogin_atrae_senales(uuid, text)') is not null,
     'antes del despliegue: sin ella los carteles no se cuentan y la oferta no se puede activar'),
  ('222', 'cobro de Leogin: primer cobro al contratar, suspensión por impago y avisos por correo',
     to_regprocedure('public.leogin_contratar_plan(uuid,uuid,text,text,text,jsonb,jsonb,jsonb,jsonb,numeric,text)') is not null
     and to_regprocedure('public.leogin_suspender_por_impago(uuid)') is not null
     and to_regclass('public.cobro_aviso_envios') is not null
     and exists (select 1 from pg_proc where proname = 'leogin_sync_restaurant_status'
                 and prosrc ilike '%admin_override_suspend%'),
     'antes del despliegue: sin ella no se puede cambiar de plan'),
  ('223', 'pedido entre amigos: de quién es cada platillo, el grupo y sus partes (order_items.persona, pedidos_grupo)',
     to_regclass('public.pedidos_grupo') is not null
     and to_regclass('public.pedido_grupo_partes') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'order_items' and column_name = 'persona')
     and exists (select 1 from pg_proc where proname = 'place_order' and prosrc ilike '%persona%')
     and to_regprocedure('public.leogin_grupo_guardar_parte(uuid,text,uuid,text,jsonb,int)') is not null,
     'antes del despliegue: sin ella el carrito no ofrece «Pedir con más gente»'),
  ('224', 'pagar la mensualidad de Leogin en línea (Recurrente)',
     to_regclass('public.pagos_en_linea') is not null
     and to_regprocedure('public.leogin_confirmar_pago_en_linea(text,numeric,text,text,text)') is not null,
     'antes del despliegue: sin ella no aparece el pago en línea'),
  ('225', 'control del super admin: anular cobros con motivo y revisión de cada hora sin claves',
     to_regclass('public.super_revisiones') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'invoices' and column_name = 'anulado_motivo')
     and exists (select 1 from pg_trigger where tgname = 'invoices_no_se_borra')
     and (select relrowsecurity from pg_class where oid = 'public.rate_limit_buckets'::regclass),
     'antes del despliegue: sin ella no se puede anular un cobro'),
  ('226', 'clientes del super admin: cartas de muestra, actividad de 30 días y nombre «Leogin»',
     to_regprocedure('public.leogin_super_clientes()') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'restaurants' and column_name = 'es_muestra')
     and exists (select 1 from pg_trigger where tgname = 'profiles_super_admin_se_llama_leogin'),
     'antes del despliegue: sin ella el super admin no lista clientes'),
  ('227', 'seguridad y estado del super admin: aparatos, sesiones y tareas de la base',
     to_regclass('public.super_aparatos') is not null
     and to_regprocedure('public.leogin_super_tareas()') is not null,
     'antes del despliegue: sin ella no se ven las sesiones ni las tareas'),
  ('228', 'prospectos y visitas en el super admin',
     to_regclass('public.prospectos') is not null
     and to_regprocedure('public.leogin_prospecto_visita(uuid,text,date,text)') is not null,
     'antes del despliegue: sin ella Ventas dice que no pudo leer los prospectos'),
  ('229', 'el acceso de cada carta de muestra',
     to_regclass('public.accesos_de_muestra') is not null,
     'antes del despliegue: sin ella Ventas dice que no pudo leer los accesos'),
  ('230', 'de quién es cada aparato que recibe avisos',
     exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'push_subscriptions' and column_name = 'user_id'),
     'antes del despliegue: sin ella quien sale del equipo sigue recibiendo avisos'),
  ('231', 'cerrar las sesiones de alguien del equipo',
     to_regprocedure('public.leogin_cerrar_sesiones_de(uuid)') is not null,
     'antes del despliegue: sin ella quitar un PIN no cierra la sesión abierta'),
  ('232', 'el PIN de desbloqueo de la pantalla',
     to_regclass('public.pins_de_bloqueo') is not null,
     'antes del despliegue: sin ella el dueño no puede encender el bloqueo de pantalla'),
  ('233', 'el dueño no se quita el cobro solo y el salón recibe en vivo',
     exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
             and schemaname = 'public' and tablename = 'waiter_calls')
     and pg_get_functiondef(to_regprocedure('public.leogin_candado_restaurante()')) like '%de_perfil%',
     'en cualquier momento: sin ella un dueño deja de pagar marcándose como muestra y el salón no se actualiza en vivo'),
  ('234', 'costos, existencias y PIN de entrada fuera de la llave pública',
     not has_column_privilege('anon', 'public.products', 'cost', 'select')
     and not has_column_privilege('anon', 'public.restaurants', 'entry_pin_hash', 'select'),
     'DESPUÉS del despliegue: antes, un dueño con sesión no abre la carta de otro local'),
  ('235', 'las fotos solo las toca quien edita la carta',
     pg_get_functiondef(to_regprocedure('public.leogin_puede_subir_foto(text)')) not like '%get_my_restaurant_id%',
     'en cualquier momento: sin ella un mesero puede borrar las fotos pidiéndoselo directo al almacén'),
  ('236', 'lo anulado fuera de lo vendido y totales completos',
     to_regprocedure('public.leogin_analitica(uuid, date, date, text, integer)') is not null
     and pg_get_functiondef(to_regprocedure('public.leogin_sales_report(uuid, date, date, text, integer)')) like '%order_voids%',
     'ANTES del despliegue: el código nuevo le pide estos totales a la base'),
  ('237', 'lo servido sin internet se cobra aunque el inventario no alcance',
     to_regprocedure('public.leogin_pedido_sin_internet(uuid, jsonb, jsonb)') is not null,
     'en cualquier momento: sin ella un pedido servido durante un corte se pierde si el inventario decía menos'),
  ('238', 'las reglas de lectura preguntan una vez qué locales son míos',
     exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'orders' and policyname = 'orders_member'
             and qual like '%leogin_locales_de_mi_equipo%'),
     'en cualquier momento: sin ella una consulta sin filtro ocupa la base varios segundos cuando hay miles de pedidos'),
  ('239', 'índices para eliminar un local con historia',
     to_regclass('public.order_payments_order_item_idx') is not null and to_regclass('public.order_payments_reverses_idx') is not null,
     'en cualquier momento: sin ella no se puede eliminar un local con miles de ventas'),
  ('240', 'descuento de una mesa, con motivo y firma',
     to_regprocedure('public.leogin_descontar_mesa(uuid, integer, text, text, numeric, text, uuid, uuid)') is not null
     and exists (select 1 from pg_trigger where tgname = 'leogin_descuento_no_pasa_de_la_comida' and not tgisinternal),
     'ANTES del despliegue: sin ella el botón «Descuento» avisa que falta y no rebaja nada')
)
select n as migracion,
       case when ok is null then '—' when ok then 'sí' else 'NO' end as aplicada,
       que,
       cuando
  from huellas
 order by (ok is false) desc, n;
