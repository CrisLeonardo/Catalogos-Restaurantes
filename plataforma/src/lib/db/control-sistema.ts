import 'server-only';

import { cache } from 'react';
import { emailEnabled } from '@/lib/email';
import { createServiceClient } from '@/lib/supabase/service';
import { lineaDeCorreos, lineaDeRevision, lineasDeTareas, type LineaDeSistema, type TareaCruda } from '@/lib/super/sistema';

/** platform_settings: a dónde llama la base cada hora. Vacía = apagada (mig. 225). */
export const CLAVE_REVISION = 'revision_url';

export type Sistema = { lineas: LineaDeSistema[]; encendida: boolean; fallos: string[] };

/** Las tareas de Leogin en palabras. Lo que no se pudo leer va en `fallos`, no como «bien». */
export const getSistema = cache(async (): Promise<Sistema> => {
  const db = createServiceClient();
  const ahora = Date.now();
  const ayer = new Date(ahora - 86_400_000).toISOString();
  const deAyer = (tabla: string) => db.from(tabla).select('tipo', { count: 'exact', head: true }).gte('enviado_en', ayer);
  const sinSalir = (tabla: string) => db.from(tabla).select('tipo', { count: 'exact', head: true })
    .is('enviado_en', null).lt('reservado_hasta', new Date(ahora).toISOString()).gte('reservado_hasta', ayer);
  const [tareas, direccion, ultima, ...correos] = await Promise.all([
    db.rpc('leogin_super_tareas'),
    db.from('platform_settings').select('value').eq('key', CLAVE_REVISION).maybeSingle(),
    db.from('super_revisiones').select('pedida_en, terminada_en, bien').order('pedida_en', { ascending: false }).limit(1).maybeSingle(),
    deAyer('cobro_aviso_envios'), deAyer('prueba_aviso_envios'), sinSalir('cobro_aviso_envios'), sinSalir('prueba_aviso_envios'),
  ]);
  const fallos: string[] = [];
  const lineas: LineaDeSistema[] = [];
  const encendida = !!direccion.data?.value;

  if (direccion.error || ultima.error) fallos.push('la revisión de cada hora');
  else lineas.push(lineaDeRevision({ encendida, ultima: ultima.data as Parameters<typeof lineaDeRevision>[0]['ultima'] }, ahora));
  if (tareas.error) fallos.push('las tareas');
  else lineas.push(...lineasDeTareas((tareas.data ?? []) as TareaCruda[], ahora));
  if (correos.some((c) => c.error)) fallos.push('los correos');
  else {
    const [a, b, c, d] = correos.map((x) => x.count ?? 0);
    lineas.push(lineaDeCorreos({ conectado: emailEnabled(), enviados: a + b, sinSalir: c + d }));
  }
  for (const r of [tareas, direccion, ultima, ...correos]) if (r.error) console.error('[sistema]', r.error.message);
  return { lineas, encendida, fallos };
});
