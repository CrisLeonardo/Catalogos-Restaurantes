import { redirect } from 'next/navigation';
/* Estilos del área de personal (ver el encabezado de admin.css). */
import '../admin.css';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { createClient, getStaffSessionRaw, getStaffUser } from '@/lib/supabase/server';
import { isSessionStale, leerActividad } from '@/lib/auth/session-activity';
import { puertaCerrada } from '@/lib/auth/puerta-del-super';
import { controlUrl } from '@/lib/tenant';
import SessionHeartbeat from '@/components/admin/session-heartbeat';
import SuperShell from '@/components/super/shell';
import DocumentoDelPanel from '@/components/documento-del-panel';
import { getControl } from '@/lib/db/control';
import { anotarAparato } from '@/lib/db/control-seguridad';
import { clientIp } from '@/lib/rate-limit';
import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';

export default async function SuperLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    redirect('/');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await getStaffUser();
  if (!user) redirect('/login');

  // Checklist 2026-08-25 §2 — ver /admin/(protected)/layout.tsx. El super
  // admin no tenía NINGÚN candado de inactividad hasta ahora.
  if (isSessionStale(await leerActividad(), user.id)) {
    redirect('/admin/logout-operator');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'SUPER_ADMIN') redirect('/admin');
  if (await puertaCerrada()) redirect(controlUrl('/super'));

  // Desde dónde se usa esta sesión: es lo que enseña Ajustes › Seguridad.
  const [{ sesionId }, h] = await Promise.all([getStaffSessionRaw(), headers()]);
  after(() => anotarAparato(sesionId, h.get('user-agent'), clientIp(h)));

  const { barraPlegada } = await preferenciasDelAparato();
  // Sin `await`: el marco sale ya y el número de pendientes llega cuando llega.
  const pendientes = getControl().then((c) => c.cola.asuntos.length, () => 0);

  return (
    <SuperShell plegada={barraPlegada} pendientes={pendientes}>
      <DocumentoDelPanel />
      <SessionHeartbeat />
      {children}
    </SuperShell>
  );
}
