import { estaEnControl } from '@/lib/auth/cookie-de-acceso';
import { currentSuperAdmin } from '@/lib/auth/super-admin-guard';
import { createClient } from '@/lib/supabase/server';

/* El pase corto para Realtime y para subir fotos dentro de Leogin Control,
   donde la cookie de la sesión no la puede leer la página. Nunca devuelve el
   token con el que se renueva la sesión. */
export async function GET(req: Request) {
  // Solo lo pide la propia página: otra dirección nuestra no puede leerlo.
  const desde = req.headers.get('sec-fetch-site');
  if (!(await estaEnControl()) || (desde && desde !== 'same-origin') || !(await currentSuperAdmin())) {
    return Response.json({ error: 'no' }, { status: 401 });
  }
  const { data: { session } } = await (await createClient()).auth.getSession();
  if (!session) return Response.json({ error: 'no' }, { status: 401 });
  return Response.json(
    { token: session.access_token, vence: (session.expires_at ?? 0) * 1000 },
    { headers: { 'cache-control': 'no-store' } },
  );
}
