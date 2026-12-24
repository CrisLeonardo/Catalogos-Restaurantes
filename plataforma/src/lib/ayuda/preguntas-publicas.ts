import {
  configAsistidaCopy,
  impresionCopy,
  PLANS, PUBLIC_PLANS, planPriceLabel,
  primerPlanConImpresion,
  type PlanPricing,
} from '@/lib/plans';
import type { PreguntaPublica } from './consulta-publica';
import { temasComercialesAdicionales } from './temas-comerciales';
import { escenariosPublicosLeo, primerosPasosPublicosLeo } from './orientacion-publica';

/** La misma respuesta en la portada, en /planes y en Leo (D12-09). Leogin no
    emite FEL: no se promete ni se insinúa una integración. */
export const PREGUNTA_FEL: PreguntaPublica = {
  id: 'facturacion', q: '¿Leogin emite factura electrónica (FEL)?',
  a: 'No. Leogin lleva tus pedidos, tu caja y tus ventas, y tú sigues facturando con el sistema que ya usas. El recibo que imprime Leogin es un comprobante interno, no una factura.',
  frases: ['factura electronica', 'fel', 'facturar a la sat', 'facturacion electronica', 'emitir fel', 'factura con nit'],
};

export function frecuentesPublicas(pricing: PlanPricing): PreguntaPublica[] {
  return [
    {
      id: 'configuracion', q: '¿Necesito saber de tecnología?',
      a: `No. Te guiamos paso a paso y en minutos tienes tu menú en vivo. ¿Prefieres que lo hagamos contigo? ${configAsistidaCopy(pricing)}.`,
      frases: ['configuracion asistida', 'ayuda para configurar', 'como empiezo', 'saber de tecnologia', 'configurar mi restaurante', 'crear mi cuenta'],
    },
    {
      id: 'comision', q: '¿Cobran comisión por cada pedido?',
      a: 'No. Pagas una mensualidad fija según tu plan. Lo que vendes es tuyo: igual en un mes flojo que en tu mejor mes, sin porcentajes sobre tus ventas.',
      frases: ['comision', 'comisiones', 'comision por pedido', 'comision por cada pedido', 'porcentaje de ventas', 'cobran por pedido', 'cobran por cada pedido'],
    },
    {
      id: 'descarga', q: '¿Mis clientes tienen que descargar una app?',
      a: 'No. Todo abre con el QR en el navegador del celular, al instante. Si tu cliente quiere, puede “instalarlo” en su pantalla de inicio, pero es opcional.',
      frases: ['descargar una app', 'descargar la app', 'instalar una app', 'instalar la app', 'instalar una aplicacion', 'mis clientes necesitan una app', 'pedir desde el navegador'],
    },
    {
      id: 'conexion', q: '¿Y si se va el internet en el restaurante?',
      a: `Si configuramos contigo una PC principal con Leogin Escritorio, el local sigue tomando pedidos por tu red (y, desde ${primerPlanConImpresion()}, imprimiendo las comandas) y todo se sincroniza con la nube al volver la conexión. Sin esa PC, el panel necesita internet. ${impresionCopy()}`,
      frases: ['sin internet', 'sin conexion', 'se va el internet', 'se cae el internet', 'modo offline', 'se cae la red'],
      enlace: { href: '/descargas', texto: 'Conocer Leogin Escritorio' },
    },
    {
      id: 'personalizacion', q: '¿Cómo se verá mi carta?',
      a: 'Con tus colores, tu logo y tus fotos. Al crear tu restaurante eliges entre ocho maneras de recorrer la carta y decenas de paletas, y la cambias cuando quieras. La demo de Rincón 502 es una de ellas.',
      frases: ['personalizar el menu', 'personalizar mi menu', 'como se vera mi carta', 'mi propio logo', 'mis colores', 'diseno del menu'],
    },
    {
      id: 'crecer', q: '¿Qué pasa cuando crezca?',
      a: 'Empiezas con lo que necesitas hoy y subes de plan cuando lo pidas, sin cambiar de sistema: mesas, cocina, inventario, lealtad, reservas y varias sucursales viven en el mismo panel.',
      frases: ['cuando crezca', 'mi negocio crece', 'mi restaurante crece', 'agregar funciones'],
    },
    {
      id: 'cambiar-plan', q: '¿Puedo cambiar de plan después?',
      a: 'Sí, cuando quieras y sin penalización. Empiezas en el plan que te convenga hoy y subes a medida que creces.',
      frases: ['cambiar de plan', 'cambiar mi plan', 'subir de plan', 'bajar de plan', 'cambio de plan'],
      enlace: { href: '/planes', texto: 'Comparar planes' },
    },
    {
      id: 'sucursales', q: '¿Sirve si tengo varias sucursales?',
      a: 'Sí. Cada sucursal tiene su propio menú, su QR y su equipo, y tú ves todo consolidado desde Mi cuenta.',
      frases: ['sucursal', 'sucursales', 'varios restaurantes', 'varios locales', 'dos locales'],
    },
    PREGUNTA_FEL,
    {
      id: 'exportar', q: '¿De quién son mis datos?',
      a: 'Tuyos. Puedes exportar tu menú, tus pedidos y tus reportes cuando quieras desde el panel, sin pedirle permiso a nadie.',
      frases: ['exportar mis datos', 'exportar mi menu', 'exportar mis pedidos', 'exportar reportes', 'de quien son mis datos'],
    },
  ];
}
export function preguntasPublicas(pricing: PlanPricing, demoUrl: string, pagoEnLinea = false): PreguntaPublica[] {
  return [
    ...primerosPasosPublicosLeo(demoUrl),
    {
      id: 'planes', q: '¿Cuánto cuesta Leogin?',
      a: `Puedes empezar con el plan Gratis. ${PUBLIC_PLANS.filter(code => code !== 'BASICO')
        .map(code => `${PLANS[code].name}: ${planPriceLabel(pricing, code)}`).join(' · ')}.`,
      frases: ['cuanto cuesta', 'cuanto vale', 'cuanto cobran', 'precios', 'precio de leogin', 'costo de leogin', 'mensualidad', 'planes', 'cuanto sale', 'cuanto es al mes', 'cuanto pisto'],
      enlace: { href: '/planes', texto: 'Ver planes' },
      sugerencia: 'Ver planes',
      siguientes: ['orientacion-negocio', 'prueba'],
    },
    {
      id: 'demo', q: '¿Puedo probar una demo?',
      a: 'Puedes explorar el menú y hacer un pedido de muestra en Rincón 502, nuestro restaurante de ejemplo.',
      frases: ['demo', 'demostracion', 'ver un ejemplo', 'quiero ver como se ve', 'muestrame la plataforma', 'quiero probar', 'puedo probar', 'quiero una demo', 'pedido de prueba', 'ver la app en accion', 'como se mira'],
      enlace: { href: demoUrl, texto: 'Abrir la demo' },
      etiqueta: 'Probar la demo',
      siguientes: ['flujo-pedido', 'registro'],
    },
    ...escenariosPublicosLeo(pricing),
    ...frecuentesPublicas(pricing),
    ...temasComercialesAdicionales(pricing, demoUrl, pagoEnLinea),
  ];
}
