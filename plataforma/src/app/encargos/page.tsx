import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import EncargosCarta from '@/components/menu/encargos';
import { trabajosDeEncargo } from '@/lib/db/encargos';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { fechaHoyEncargos, whatsappEncargos } from '@/lib/encargos';
import { ThemeProvider } from '@/lib/theme/context';

export const metadata: Metadata = { title: 'Encargos' };

export default async function EncargosPage() {
  const h = await headers();
  const slug = h.get('x-tenant-slug');
  if (!slug) notFound();
  const data = await getRestaurantBySlug(slug);
  if (!data || data.restaurant.status !== 'active' || !data.restaurant.encargos_activos || !whatsappEncargos(data.restaurant)) {
    notFound();
  }
  const trabajos = await trabajosDeEncargo(data.restaurant.id, true);
  const hoy = fechaHoyEncargos(data.restaurant.timezone || 'America/Guatemala');
  const idEstable = h.get('x-tenant-stable-id');
  return (
    <ThemeProvider config={data.resolved.config} content={data.resolved.content}>
      <EncargosCarta negocio={data.resolved.config.brandName || data.restaurant.name} trabajos={trabajos} hoy={hoy}
        cartaHref={idEstable ? `/m/${idEstable}` : '/'} />
    </ThemeProvider>
  );
}
