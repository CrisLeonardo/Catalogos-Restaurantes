import { PLANS, PUBLIC_PLANS, type PlanPricing } from '@/lib/plans';
import { frecuentesPublicas } from '@/lib/ayuda/preguntas-publicas';
import { rootDomainForUrls } from '@/lib/tenant';

/* Datos estructurados (JSON-LD): ficha de producto + FAQ para que Google
   entienda qué es Leogin, muestre precios y despliegue las preguntas
   frecuentes como rich results en la búsqueda. */
export function structuredData(pricing: PlanPricing) {
  const root = rootDomainForUrls();
  const isLocal = root.includes('localhost') || root.startsWith('127.');
  const url = `${isLocal ? 'http' : 'https'}://${root}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Leogin',
      url,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      description:
        'Sistema para restaurantes con menú digital QR, pedidos en línea, pantalla de cocina, panel de mesero, inventario, finanzas y programa de lealtad. Hecho en Guatemala.',
      inLanguage: 'es',
      offers: PUBLIC_PLANS.map((code) => ({
        '@type': 'Offer',
        name: `Plan ${PLANS[code].name}`,
        price: pricing.prices[code],
        priceCurrency: 'GTQ',
        category: 'subscription',
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: frecuentesPublicas(pricing).map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];
}
