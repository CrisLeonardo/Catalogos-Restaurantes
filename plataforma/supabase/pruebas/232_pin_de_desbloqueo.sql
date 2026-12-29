-- Prueba de la 232: el PIN de desbloqueo solo lo lee el servidor y se va con
-- la cuenta. Revierte sus datos.
begin;

do $$
declare
  ana uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (ana, ana::text || '@test.local');
  insert into pins_de_bloqueo (user_id, pin_hash, pin_salt) values (ana, 'h', 's');

  if has_table_privilege('authenticated', 'public.pins_de_bloqueo', 'select')
     or has_table_privilege('anon', 'public.pins_de_bloqueo', 'select') then
    raise exception 'El PIN de desbloqueo se puede leer desde fuera';
  end if;
  if not has_table_privilege('service_role', 'public.pins_de_bloqueo', 'insert') then
    raise exception 'El servidor no puede guardar el PIN';
  end if;

  delete from auth.users where id = ana;
  if exists (select 1 from pins_de_bloqueo where user_id = ana) then
    raise exception 'Borrar la cuenta no quitó su PIN de desbloqueo';
  end if;
end $$;

rollback;
