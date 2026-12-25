import type { ReactNode } from 'react';
import MarcoDeAjustes, { type PorAtender } from '@/components/super/control/marco-ajustes';
import { aparatosConAvisos, getSeguridad, porCerrar } from '@/lib/db/control-seguridad';
import { getSistema } from '@/lib/db/control-sistema';

/** Lo que falta en cada parte. Sin poder leerlo no se pone número: lo dice la propia parte. */
async function loQueFalta(): Promise<PorAtender> {
  const [seguridad, aparatos, sistema] = await Promise.all([
    getSeguridad().then(porCerrar, () => 0),
    aparatosConAvisos().then((n) => (n === 0 ? 1 : 0), () => 0),
    getSistema().then((x) => x.lineas.filter((l) => l.estado === 'mal').length, () => 0),
  ]);
  return { seguridad, avisos: aparatos, sistema };
}

export default function AjustesLayout({ children }: { children: ReactNode }) {
  // Sin `await`: el índice sale ya y los números llegan cuando llegan.
  return <MarcoDeAjustes porAtender={loQueFalta()}>{children}</MarcoDeAjustes>;
}
