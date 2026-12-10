import type { MetadataRoute } from 'next';
import { marketingUrl } from '@/lib/tenant';
import { PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';

/* Sitemap del sitio comercial (dominio raíz). Los menús de cada restaurante
   viven en subdominios dinámicos y se indexan por su propia metadata. */

export default function sitemap(): MetadataRoute.Sitemap {
  const base = marketingUrl('');
  const now = new Date();
  return [
    { url: `${base}/`,          lastModified: now, changeFrequency: 'weekly',  priority: 1 },
    { url: `${base}/planes`,    lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    ...(PLAN_EN_LINEA_HABILITADO
      ? [{ url: `${base}/vende-en-linea`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.8 }]
      : []),
    { url: `${base}/descargas`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/registro`,  lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/terminos`,  lastModified: now, changeFrequency: 'yearly',  priority: 0.3 },
    { url: `${base}/privacidad`,lastModified: now, changeFrequency: 'yearly',  priority: 0.3 },
  ];
}
