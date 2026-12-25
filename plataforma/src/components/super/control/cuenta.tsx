'use client';

import { useAdminScheme } from '@/components/admin/theme-toggle';
import { Icon } from '@/components/icons';
import { logout } from '@/lib/actions/auth';

/** Claro u oscuro, y salir. En la barra lateral y, en el teléfono, en Ajustes. */
export default function MandosDeCuenta({ clase }: { clase?: string }) {
  const { scheme, toggle } = useAdminScheme();
  const claro = scheme === 'light';
  return (
    <>
      <button type="button" className={clase} onClick={toggle} title={claro ? 'Tema oscuro' : 'Tema claro'} aria-label={claro ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}>
        <Icon name={claro ? 'moon' : 'sol'} size={19} strokeWidth={1.5} />
      </button>
      <form action={logout}>
        <button type="submit" className={clase} title="Salir" aria-label="Salir"><Icon name="logOut" size={19} strokeWidth={1.5} /></button>
      </form>
    </>
  );
}
