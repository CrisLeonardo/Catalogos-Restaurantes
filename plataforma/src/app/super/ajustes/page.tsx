/* En la computadora, Ajustes abre en Seguridad; en el teléfono, en el índice. */
import Seguridad from './seguridad/page';

export const metadata = { title: 'Ajustes — Leogin' };
export const dynamic = 'force-dynamic';

export default function AjustesPage() {
  return <Seguridad />;
}
