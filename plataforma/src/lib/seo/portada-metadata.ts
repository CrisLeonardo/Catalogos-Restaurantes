import type { Metadata } from 'next';
import { imagenesWeb } from '@/lib/og-web';

/* Metadata de la portada comercial de Leogin (dominio raíz). La usan `/`
   (cuando no hay restaurante) y `/portada`, a la que el proxy reescribe `/`. */
export function metadataPortada(): Metadata {
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.split(',')[0]?.trim();
  const base = root && !root.includes('localhost') ? `https://${root}` : undefined;
  const title = 'Leogin — Tu restaurante, bajo control';
  const description =
    'Menú digital con QR, pedidos, cocina, caja e inventario en tu celular, aunque no estés. Gratis para empezar y sin comisión sobre lo que vendes.';
  return {
    title,
    description,
    keywords: [
      'menú digital', 'menú QR', 'restaurantes', 'pedidos en línea',
      'carta digital', 'Guatemala', 'sistema para restaurantes',
      'pantalla de cocina', 'KDS', 'programa de lealtad',
    ],
    ...(base ? { metadataBase: new URL(base), alternates: { canonical: '/' } } : {}),
    openGraph: {
      title,
      description,
      siteName: 'Leogin',
      locale: 'es_GT',
      type: 'website',
      ...(base ? { url: base } : {}),
      images: imagenesWeb('portada', 'Leogin: tu restaurante, bajo control').og,
    },
    twitter: { ...imagenesWeb('portada', 'Leogin: tu restaurante, bajo control').twitter, title, description },
  };
}
