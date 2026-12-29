'use client';

/* Ajustes › Tu cuenta: sacar esta cuenta de los demás aparatos (un teléfono
   perdido). Con la sesión sin vencimiento, es la forma de hacerlo. */

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { ListButton, ListText } from '@/components/ui/list';
import { useToastManager } from '@/components/ui/toast';
import { cerrarOtrasSesiones } from '@/lib/actions/otros-aparatos';

/** El aparato de los avisos es este: ese no se borra. */
async function avisosDeEsteAparato(): Promise<string | null> {
  try {
    const registro = await navigator.serviceWorker?.getRegistration();
    return (await registro?.pushManager.getSubscription())?.endpoint ?? null;
  } catch {
    return null;
  }
}

export default function CerrarOtrasFila() {
  const { confirm, dialog } = useConfirm();
  const toast = useToastManager();
  const [cerrando, setCerrando] = useState(false);

  async function cerrar() {
    const si = await confirm({
      title: '¿Cerrar tu sesión en los otros aparatos?',
      description: 'Tendrán que volver a entrar. Este aparato sigue igual.',
      confirmLabel: 'Cerrar en los otros',
      destructive: false,
    });
    if (!si) return;
    setCerrando(true);
    try {
      const r = await cerrarOtrasSesiones(await avisosDeEsteAparato());
      if ('ok' in r) toast.add({ title: 'Listo: tu sesión queda solo aquí', type: 'success' });
      else toast.add({ title: r.error, type: 'error' });
    } catch {
      toast.add({ title: 'Sin conexión. Inténtalo de nuevo.', type: 'error' });
    }
    setCerrando(false);
  }

  return (
    <>
      <ListButton data-ajuste="Cerrar sesión en otros aparatos teléfono perdido seguridad Tu cuenta" onClick={cerrar} disabled={cerrando}>
        <span className="grid size-7 shrink-0 place-items-center rounded-adm-md" style={{ background: 'color-mix(in srgb, var(--u-text) 8%, transparent)', color: 'var(--u-text-2)' }}>
          <Icon name="logOut" size={16} />
        </span>
        <ListText
          title="Cerrar sesión en otros aparatos"
          desc={cerrando ? 'Cerrando…' : 'Para un teléfono o una PC que ya no tienes a mano'}
        />
      </ListButton>
      {dialog}
    </>
  );
}
