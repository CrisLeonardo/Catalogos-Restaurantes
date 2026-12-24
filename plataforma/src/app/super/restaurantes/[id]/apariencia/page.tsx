import { notFound } from 'next/navigation';
import { Cabeza, Vista, Zona } from '@/components/super/control/piezas';
import ThemeEditor from '@/components/super/theme-editor';
import { getRestaurantFullById } from '@/lib/db/super-admin';
import { listThemeTemplates } from '@/lib/actions/super-admin';
import { resolveTheme, type ThemeRow } from '@/lib/theme/resolve';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Diseño de la carta — Leogin' };

export default async function FichaAparienciaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { saved } = await searchParams;
  const row = await getRestaurantFullById(id);
  if (!row) notFound();

  const theme = row.restaurant_themes[0] ?? null;
  const templates = await listThemeTemplates();
  const resolved = resolveTheme(theme as ThemeRow | null, row.slug, {
    brandName: row.name,
    tagline: row.tagline,
  });

  return (
    <Vista>
      <Cabeza titulo="Diseño de la carta" junto={saved === 'tema' ? `${row.name}. Guardado` : row.name} volver={{ href: `/super/restaurantes/${id}/informacion`, nombre: `Volver a ${row.name}` }} />
      <Zona>
        <ThemeEditor
          key={row.id}
          restaurantId={row.id}
          config={resolved.config}
          content={resolved.content}
          customCss={resolved.customCss}
          templates={templates}
        />
      </Zona>
    </Vista>
  );
}
