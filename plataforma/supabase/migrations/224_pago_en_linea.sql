-- ============================================================
--  224 · Pagar la mensualidad de Leogin en línea (Recurrente)
--  ------------------------------------------------------------
--  Con tarjeta o transferencia, en la página de Recurrente: aquí nunca entra
--  un número de tarjeta. Leogin guarda qué se intentó pagar y, cuando
--  Recurrente confirma, marca pagados esos cobros sin comprobante de por medio.
--
--    1. pagos_en_linea: un intento por fila. `invoice_ids` y `amount` son
--       lo pendiente en ese momento. Solo uno en curso por restaurante: dos
--       pestañas usan la misma página de pago y no cobran dos veces.
--         ABIERTO     → se le dio la página de pago
--         EN_CAMINO   → ya pagó y falta que se acredite (transferencia)
--         PAGADO      → confirmado y sus cobros marcados
--         POR_REVISAR → el dinero entró, pero no cuadra con lo pendiente
--                       (ya lo había pagado por transferencia, cambió el
--                       monto): lo decide una persona, no se pierde
--         VENCIDO     → la página caducó o se cambió por otra, sin pago
--    2. leogin_confirmar_pago_en_linea: lo llama el servidor DESPUÉS de
--       preguntarle a Recurrente. Todo en una transacción y se puede repetir:
--       el aviso, el regreso del dueño y el repaso de cada hora llegan juntos.
--
--  Aplicar ANTES de desplegar el código. Sin ella, o sin las llaves de
--  Recurrente, no aparece el pago en línea y se sigue pagando como hasta hoy.
--  Va después de la 222 y no depende de la 223.
-- ============================================================

create table if not exists public.pagos_en_linea (
  id            uuid          primary key default gen_random_uuid(),
  restaurant_id uuid          not null references public.restaurants(id) on delete cascade,
  invoice_ids   uuid[]        not null check (cardinality(invoice_ids) > 0),
  amount        numeric(10,2) not null check (amount > 0),
  currency      text          not null default 'GTQ',
  status        text          not null default 'ABIERTO'
                check (status in ('ABIERTO', 'EN_CAMINO', 'PAGADO', 'POR_REVISAR', 'VENCIDO')),
  checkout_id   text          unique,
  checkout_url  text,
  intent_id     text,
  metodo        text,
  nota          text,
  created_by    uuid          references auth.users(id) on delete set null,
  created_at    timestamptz   not null default now(),
  expires_at    timestamptz   not null default now() + interval '3 days',
  paid_at       timestamptz,
  resuelto_en   timestamptz
);

comment on table public.pagos_en_linea is
  'Pagos de la mensualidad de Leogin por Recurrente (mig. 224). '
  'Sin datos de tarjeta. Acceso solo vía service role.';

create unique index if not exists pagos_en_linea_uno_en_curso
  on public.pagos_en_linea (restaurant_id) where status in ('ABIERTO', 'EN_CAMINO');
create index if not exists pagos_en_linea_por_revisar
  on public.pagos_en_linea (created_at) where status = 'POR_REVISAR' and resuelto_en is null;
create index if not exists pagos_en_linea_restaurante
  on public.pagos_en_linea (restaurant_id, created_at desc);

alter table public.pagos_en_linea enable row level security;
drop policy if exists super_admin_segundo_factor on public.pagos_en_linea;
create policy super_admin_segundo_factor on public.pagos_en_linea
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.pagos_en_linea from public, anon, authenticated, service_role;
grant select, insert, update on public.pagos_en_linea to service_role;

-- `p_importe` y `p_moneda` son lo que Recurrente dice que cobró, no lo que
-- pedimos. Devuelve {resultado, restaurante, importe, moneda, reactivado}.
create or replace function public.leogin_confirmar_pago_en_linea(
  p_checkout text, p_importe numeric, p_moneda text, p_intento text, p_metodo text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pago      pagos_en_linea%rowtype;
  v_local   uuid;
  v_debe    numeric;
  v_nota    text;
  v_sync    text;
begin
  select restaurant_id into v_local from pagos_en_linea where checkout_id = p_checkout;
  if not found then return jsonb_build_object('resultado', 'desconocido'); end if;

  -- Mismo orden de candados que la 222: primero el restaurante.
  perform 1 from restaurants where id = v_local for update;
  select * into pago from pagos_en_linea where checkout_id = p_checkout for update;
  if pago.status in ('PAGADO', 'POR_REVISAR') then
    return jsonb_build_object('resultado', 'ya-estaba', 'restaurante', v_local, 'estado', pago.status);
  end if;

  perform 1 from invoices where id = any (pago.invoice_ids) and restaurant_id = v_local for update;
  select coalesce(sum(amount), 0) into v_debe
    from invoices
   where id = any (pago.invoice_ids) and restaurant_id = v_local
     and status = 'PENDING' and coalesce(currency, 'GTQ') = p_moneda;

  if p_moneda is distinct from pago.currency or p_importe is distinct from pago.amount then
    v_nota := 'Recurrente cobró un monto distinto del que se pidió.';
  elsif v_debe = 0 then
    v_nota := 'Esos cobros ya no estaban pendientes: puede ser un pago doble.';
  elsif v_debe <> p_importe then
    v_nota := 'Lo pendiente cambió mientras pagaba.';
  end if;

  if v_nota is not null then
    update pagos_en_linea
       set status = 'POR_REVISAR', nota = v_nota, intent_id = p_intento, metodo = p_metodo, paid_at = now(),
           amount = p_importe, currency = p_moneda
     where id = pago.id;
    return jsonb_build_object('resultado', 'por-revisar', 'restaurante', v_local,
                              'importe', p_importe, 'moneda', p_moneda, 'nota', v_nota);
  end if;

  update invoices
     set status = 'PAID', paid_at = now(), paid_amount = amount, payment_method = p_metodo
   where id = any (pago.invoice_ids) and restaurant_id = v_local
     and status = 'PENDING' and coalesce(currency, 'GTQ') = p_moneda;
  update pagos_en_linea
     set status = 'PAGADO', nota = null, intent_id = p_intento, metodo = p_metodo, paid_at = now()
   where id = pago.id;
  v_sync := leogin_sync_restaurant_status(v_local);

  return jsonb_build_object('resultado', 'pagado', 'restaurante', v_local, 'importe', p_importe,
                            'moneda', p_moneda, 'reactivado', v_sync = 'reactivated');
end;
$$;

comment on function public.leogin_confirmar_pago_en_linea(text, numeric, text, text, text) is
  'Marca pagados los cobros de un pago en línea ya confirmado por Recurrente; se puede repetir (mig. 224).';

revoke execute on function public.leogin_confirmar_pago_en_linea(text, numeric, text, text, text) from public, anon, authenticated;
grant  execute on function public.leogin_confirmar_pago_en_linea(text, numeric, text, text, text) to service_role;
