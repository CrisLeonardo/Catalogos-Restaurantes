/* ============================================================
   SALUD DE LOS CLIENTES — disparador HTTP (MON-04)
   ------------------------------------------------------------
   Revisa la salud de todos los restaurantes (lib/client-health.ts) y manda
   al celular del Super Admin lo GRAVE — la PC del local caída en horario de
   servicio, muchas comandas sin imprimir — sin repetir el mismo aviso antes
   de HORAS_ENTRE_AVISOS. El mismo reloj manda los correos al dueño: los de
   su prueba gratis (204) y los de su mensualidad (222), y repasa los pagos
   en línea que no se llegaron a confirmar (224).

   Autenticación: Authorization: Bearer <pase>. Dos maneras de entrar:

   · El reloj de la propia base (pg_cron, migración 225): cada hora crea un
     pase de un solo uso que vence a los 10 minutos y llama aquí con él. No
     hay clave que guardar. Es la que se enciende desde el super admin, y la
     que deja escrito en `super_revisiones` cuándo corrió y cómo le fue.
   · SALUD_CRON_SECRET, si está puesta: para un reloj de afuera
     (.github/workflows/salud-clientes.yml).

   Con un pase que no es ninguno de los dos responde 404, como si no existiera.
   ============================================================ */

import { createHash } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { getClientHealth } from '@/lib/db/client-health';
import { alertasDeSalud, alertasPorAvisar } from '@/lib/client-health';
import { sendPushToSuperAdmins } from '@/lib/push';
import { enviarAvisosDePrueba } from '@/lib/db/avisos-de-prueba';
import { enviarAvisosDeCobro } from '@/lib/db/avisos-de-cobro';
import { repasarPagosEnLinea } from '@/lib/db/pagos-en-linea';
import { getSistema } from '@/lib/db/control-sistema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function esLaClave(token: string, esperado: string | undefined): boolean {
  if (!esperado || token.length !== esperado.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= token.charCodeAt(i) ^ esperado.charCodeAt(i);
  return diff === 0;
}

/** Un pase de la base: 64 cifras hexadecimales, y solo sirve una vez. */
async function canjearPase(token: string): Promise<string | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const huella = createHash('sha256').update(token).digest('hex');
  const { data, error } = await createServiceClient().rpc('leogin_usar_pase_de_revision', { p_huella: huella });
  return error ? null : ((data as string | null) ?? null);
}

export async function POST(req: Request) {
  const cabecera = req.headers.get('authorization') ?? '';
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : '';
  const revision = esLaClave(token, process.env.SALUD_CRON_SECRET) ? 'con-clave' : await canjearPase(token);
  if (!revision) return new Response('Not found', { status: 404 });

  let res: Response;
  try {
    res = await revisar();
  } catch (e) {
    console.error('[revision] falló:', e);
    res = Response.json({ ok: false, error: 'La revisión se interrumpió.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
  if (revision !== 'con-clave') {
    const { error } = await createServiceClient().from('super_revisiones')
      .update({ terminada_en: new Date().toISOString(), bien: res.ok, resultado: await res.clone().json() })
      .eq('id', revision);
    if (error) console.error('[revision] no se pudo anotar:', error.message);
  }
  return res;
}

async function revisar(): Promise<Response> {
  // Antes que los avisos: a quien ya pagó no se le escribe que debe.
  const enLinea = await repasarPagosEnLinea();
  const [salud, pruebas, cobros] = await Promise.all([getClientHealth(), enviarAvisosDePrueba(), enviarAvisosDeCobro()]);
  const fallidos = pruebas.fallidos + cobros.fallidos + enLinea.fallidos;
  if (salud.estado === 'falta-migracion') {
    return Response.json({ ok: true, faltaMigracion: true, avisos: 0 }, { headers: { 'Cache-Control': 'no-store' } });
  }
  /* Si la consulta falló, «0 avisos» sería decir que todo está sano.
     Responde con error para que quien programa el cron lo vea (auditoría
     2026-11-03, N12). */
  if (salud.estado === 'error') {
    return Response.json({ ok: false, error: 'No se pudo consultar la salud de los clientes.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const alertas = alertasDeSalud(salud.restaurantes, salud.cuentas);
  // Una tarea detenida no hace ruido. La revisión no se vigila a sí misma: si
  // se detiene, lo dice Hoy.
  const detenidas = (await getSistema()).lineas.filter((l) => l.estado === 'mal' && l.clave !== 'revision')
    .map((l) => ({ key: `sistema:${l.clave}`, title: `Leogin: ${l.nombre}`, body: l.detalle, href: '/super/ajustes/sistema', grave: true }));
  const graves = [...alertas.filter((a) => a.grave), ...detenidas];

  const db = createServiceClient();
  const { data: filas } = graves.length
    ? await db.from('super_alertas_enviadas').select('clave, enviada_en').in('clave', graves.map((a) => a.key))
    : { data: [] };
  const enviadas = new Map((filas ?? []).map((f) => [f.clave as string, f.enviada_en as string]));
  const nuevas = alertasPorAvisar(graves, enviadas);

  let aparatos = 0;
  for (const a of nuevas) {
    aparatos += await sendPushToSuperAdmins({
      title: a.title,
      body: a.body,
      url: a.href,
      tag: `super-${a.key}`,
      requireInteraction: true,
    }, a.key.startsWith('sistema:') ? 'sistema' : 'salud');
  }

  if (nuevas.length) {
    const ahora = new Date().toISOString();
    await db.from('super_alertas_enviadas').upsert(nuevas.map((a) => ({ clave: a.key, enviada_en: ahora })));
  }
  // Limpieza: lo de hace una semana ya no sirve para no repetir nada.
  await db.from('super_alertas_enviadas').delete().lt('enviada_en', new Date(Date.now() - 7 * 86_400_000).toISOString());

  return Response.json(
    { ok: fallidos === 0, alertas: alertas.length, graves: graves.length, avisadas: nuevas.length, aparatos, avisosPrueba: pruebas, avisosCobro: cobros, pagosEnLinea: enLinea },
    { status: fallidos ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
