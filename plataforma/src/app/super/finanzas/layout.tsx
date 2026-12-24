import type { ReactNode } from 'react';
import Pestanas from '@/components/super/control/pestanas';
import { Cabeza, Vista, Zona } from '@/components/super/control/piezas';

export default function FinanzasLayout({ children }: { children: ReactNode }) {
  return (
    <Vista>
      <Cabeza titulo="Cobros" />
      <Zona tope>
        <Pestanas
          base="/super/finanzas" nombre="Partes de Cobros"
          partes={[{ seg: '', titulo: 'Resumen' }, { seg: 'cobranza', titulo: 'Por cobrar' }, { seg: 'comprobantes', titulo: 'Por revisar' }, { seg: 'pagos', titulo: 'Pagados' }]}
        />
        {children}
      </Zona>
    </Vista>
  );
}
