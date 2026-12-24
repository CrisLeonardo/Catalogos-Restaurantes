import Accesos, { type Acceso } from '@/components/super/control/accesos';
import { listAccounts } from '@/lib/db/accounts';
import { getControl } from '@/lib/db/control';
import { getRestaurantUsers } from '@/lib/db/super-admin';
import { emailEnabled } from '@/lib/email';
import { PAPELES, papelActual } from '@/lib/permisos-trabajo';
import { isSyntheticStaffEmail } from '@/lib/staff-email';
import { comoEntra } from '@/lib/super/personas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Personas — Leogin' };

const elMomento = () => Date.now();

export default async function FichaAccesosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ clientes }, usuarios, cuentas] = await Promise.all([getControl(), getRestaurantUsers(id), listAccounts()]);
  const c = clientes.find((x) => x.id === id);
  if (!c) return null;
  const cuentaDe = new Map(cuentas.rows.map((r) => [r.id, r]));

  const accesos = usuarios.map((u): Acceso => {
    const cuenta = cuentaDe.get(u.id);
    const esPin = isSyntheticStaffEmail(u.email);
    const papel = u.memberRole ? papelActual(u.memberRole, u.memberPuesto) : u.role === 'RESTAURANT_OWNER' ? 'OWNER' : '';
    return {
      id: u.id, correo: u.email, providers: cuenta?.providers ?? [], esPin, verificado: cuenta?.verificado ?? true,
      nombre: u.full_name?.trim() || (esPin ? 'Sin nombre' : u.email ?? 'Sin nombre'),
      papel, papelEnPalabras: papel === 'OWNER' ? 'Dueño' : PAPELES.find((p) => p.value === papel)?.label ?? 'Personal',
      porMembresia: !!u.memberRole, entraCon: esPin ? 'Entra con PIN' : comoEntra(cuenta?.providers ?? []), ultimoAcceso: u.lastSignInAt ?? null,
    };
  });

  return <Accesos local={{ id, nombre: c.nombre, telefono: c.telefono }} accesos={accesos} correoDisponible={emailEnabled()} ahora={elMomento()} />;
}
