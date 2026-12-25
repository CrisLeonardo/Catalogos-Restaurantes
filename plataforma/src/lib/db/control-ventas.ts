import 'server-only';

import { createServiceClient } from '@/lib/supabase/service';
import { todasLasFilas } from '@/lib/db/todas-las-filas';

/** Los prospectos con sus visitas (migración 228), en el orden en que se cargaron. */
export async function leerFilasDeProspectos(): Promise<Record<string, unknown>[]> {
  const db = createServiceClient();
  return (await todasLasFilas<Record<string, unknown>>((desde, hasta) => db.from('prospectos')
    .select('id, nombre, tipo, lugar, direccion, contacto, telefono, usa, etapa, sigue, volver_el, notas, muestra_id, prospecto_visitas(id, resultado, nota, creada_en)')
    .neq('etapa', 'cliente').order('orden').order('creado_en').order('id').range(desde, hasta), 5_000)).filas;
}
