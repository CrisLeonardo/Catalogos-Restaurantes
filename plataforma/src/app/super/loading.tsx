import PageSkeleton from '@/components/admin/page-skeleton';
import { Vista, Zona } from '@/components/super/control/piezas';

/** Señal de que la pantalla ya viene, mientras se juntan los datos. */
export default function SuperLoading() {
  return <Vista><span /><Zona><PageSkeleton label="el control" cards={4} /></Zona></Vista>;
}
