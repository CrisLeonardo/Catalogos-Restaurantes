import type { MetadataRoute } from 'next';

/* Leogin Control como app aparte: por vivir en otra dirección, el teléfono la
   guarda con su ícono y sus avisos, sin mezclarla con la de Leogin. Los íconos
   los genera scripts/marca/generar-iconos.mjs. */
export const MANIFIESTO_DE_CONTROL: MetadataRoute.Manifest = {
  name: 'Leogin Control',
  short_name: 'Control',
  description: 'Clientes, cobros y estado de Leogin',
  id: '/',
  start_url: '/super',
  scope: '/',
  display: 'standalone',
  background_color: '#0b0b0c',
  theme_color: '#0b0b0c',
  icons: [
    { src: '/control/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/control/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/control/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  shortcuts: [
    { name: 'Clientes', url: '/super/restaurantes' },
    { name: 'Cobros', url: '/super/cobros' },
  ],
};
