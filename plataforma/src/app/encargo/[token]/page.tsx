import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ThemeProvider } from '@/lib/theme/context';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { getEncargoPublicoPorToken } from '@/lib/db/encargos';
import EncargoTracker from '@/components/encargo-tracker';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Seguimiento de encargo',
  robots: { index: false, follow: false },
};

export default async function EncargoPublicoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const slug = (await headers()).get('x-tenant-slug');
  if (!slug) notFound();

  const data = await getRestaurantBySlug(slug);
  if (!data) notFound();

  const encargo = await getEncargoPublicoPorToken(token, data.restaurant.id);
  if (!encargo) notFound();

  return (
    <ThemeProvider config={data.resolved.config} content={data.resolved.content}>
      <EncargoTracker
        token={token}
        restaurantId={data.restaurant.id}
        initialEncargo={encargo}
        whatsapp={data.restaurant.orders_whatsapp || data.restaurant.whatsapp_number || null}
      />
    </ThemeProvider>
  );
}
