'use client';

import { Vista, Zona, Vacio } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { useReportarError } from '@/lib/observability/report-client-error';

export default function SuperError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // MON-01: que Leogin se entere, no solo quien lo está viendo.
  useReportarError(error);
  return (
    <Vista>
      <span />
      <Zona tope>
        <Vacio titulo="No se pudo abrir esta pantalla.">
          Revisa la conexión e inténtalo de nuevo. Lo que ya habías guardado sigue guardado.
          <button type="button" className={`${s.boton} ${s.principal}`} onClick={reset}>Intentar de nuevo</button>
        </Vacio>
      </Zona>
    </Vista>
  );
}
