'use client';

import { useLayoutEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useReauth } from '@/components/auth/reauth';
import { permitirCambios, salirDelPanel } from '@/lib/actions/panel-de-cliente';

/* La franja que ve el equipo de Leogin (y nadie más) dentro del panel de un
   cliente: en cuál está, si puede guardar y cómo se sale. */

declare global {
  interface Window {
    /** La lee lib/supabase/client.ts: con ella, el navegador tampoco escribe. */
    __leoginSoloMirar?: boolean;
  }
}

export default function FranjaSoporte({ local, cambios }: { local: string; cambios: boolean }) {
  const router = useRouter();
  const { asegurar, dialog } = useReauth();
  const [error, setError] = useState<string | null>(null);
  const [ocupado, start] = useTransition();

  useLayoutEffect(() => {
    window.__leoginSoloMirar = !cambios;
    return () => { delete window.__leoginSoloMirar; };
  }, [cambios]);

  const permitir = () => start(async () => {
    setError(null);
    if (!(await asegurar())) return;
    const r = await permitirCambios();
    if ('error' in r) setError(r.error);
    else router.refresh();
  });
  const salir = () => start(async () => {
    const r = await salirDelPanel();
    window.location.assign(r.url);
  });

  return (
    <div className="franja-soporte" data-cambios={cambios || undefined} role="status">
      <p>
        <b>{cambios ? 'Haciendo cambios en' : 'Viendo el panel de'} {local}</b>
        <small>{error ?? (cambios ? 'Lo que cambies queda a nombre de Leogin' : 'Solo mirar: nada se guarda')}</small>
      </p>
      {!cambios && <button type="button" onClick={permitir} disabled={ocupado} data-suave>Hacer cambios</button>}
      <button type="button" onClick={salir} disabled={ocupado}>Salir</button>
      {dialog}
    </div>
  );
}
