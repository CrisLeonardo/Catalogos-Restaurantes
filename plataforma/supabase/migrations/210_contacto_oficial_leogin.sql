-- Actualiza los canales de soporte que usa el panel de Leogin.
insert into public.platform_settings (key, value) values
  ('support_whatsapp', '+502 4492 2337'),
  ('support_email', 'leogin.gt@gmail.com')
on conflict (key) do update set value = excluded.value
where platform_settings.value is distinct from excluded.value;
