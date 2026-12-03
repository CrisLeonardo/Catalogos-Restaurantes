-- Serializa las confirmaciones que ocupan cupo en el mismo restaurante y fecha.
begin;

create or replace function public.leogin_validar_cupo_de_encargo()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cupo integer;
  bloqueada boolean;
begin
  if new.estado not in ('CONFIRMADO', 'ENTREGADO') then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.estado in ('CONFIRMADO', 'ENTREGADO')
        and old.restaurant_id = new.restaurant_id
        and old.fecha_entrega = new.fecha_entrega then
      return new;
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('encargos:' || new.restaurant_id::text || ':' || (new.fecha_entrega - date '2000-01-01')::text, 0)
  );

  select cupo_diario, new.fecha_entrega = any(fechas_bloqueadas)
    into cupo, bloqueada
    from public.encargo_ajustes
    where restaurant_id = new.restaurant_id
    for share;

  if bloqueada or (cupo is not null and (
    select count(*) from public.encargo_pedidos
    where restaurant_id = new.restaurant_id
      and fecha_entrega = new.fecha_entrega
      and estado in ('CONFIRMADO', 'ENTREGADO')
  ) >= cupo) then
    raise exception using errcode = 'P2110', message = 'La fecha del encargo no tiene cupo.';
  end if;

  return new;
end;
$$;

revoke all on function public.leogin_validar_cupo_de_encargo() from public, anon, authenticated;
grant execute on function public.leogin_validar_cupo_de_encargo() to service_role;

drop trigger if exists validar_cupo_de_encargo on public.encargo_pedidos;
create trigger validar_cupo_de_encargo
before insert or update of estado, restaurant_id, fecha_entrega on public.encargo_pedidos
for each row execute function public.leogin_validar_cupo_de_encargo();

commit;
