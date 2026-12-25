import type { NextConfig } from "next";

/* ============================================================
   Las cabeceras de seguridad (CSP, HSTS, X-Frame-Options,
   Referrer-Policy, Permissions-Policy, etc.) se aplican en UN
   solo lugar: el proxy (src/proxy.ts → applySecurityHeaders),
   que corre en cada petición. Antes también se definían aquí,
   lo que producía dos fuentes en conflicto (el proxy ganaba y
   anulaba estas). Se consolidaron en el proxy; aquí queda solo
   la configuración de imágenes.
   ============================================================ */
/* Pantallas que se fusionaron en «La PC del local» y cuyas rutas se
   conservan por los enlaces viejos (guía impresa, correos, marcadores).
   Se redirigen AQUÍ, antes de pintar nada, y no con `redirect()` dentro
   de la página: allí el armazón del panel ya se había enviado, el router
   de Next resolvía la redirección con una navegación dura y, al volver a
   pintarse, lanzaba «Rendered more hooks than during the previous render»
   (React #310) — visto en consola en cada carga directa de estas rutas,
   con una recarga de más por el camino. Las páginas se quedan como
   respaldo por si una petición llega por otro camino. */
const FUSIONADAS_EN_MI_PC = ['impresion', 'escritorio', 'sin-internet'];

const nextConfig: NextConfig = {
  /* Sin «X-Powered-By: Next.js» (auditoría 28-nov, SEC-01). */
  poweredByHeader: false,
  /* exceljs solo corre en el servidor y se deja fuera del paquete: Node lo
     carga de node_modules. Desde unzipper 0.12 (forzada en package.json por
     la alerta Zip Slip GHSA-2756-j7rr-9464) su lector abre archivos de S3
     con un `require('@aws-sdk/client-s3')` opcional que Turbopack intentaba
     resolver y rompía el build. Ese camino nunca se usa aquí. */
  serverExternalPackages: ['exceljs'],
  async redirects() {
    return [
      ...FUSIONADAS_EN_MI_PC.flatMap((ruta) => [
        { source: `/panel/:slug/${ruta}`, destination: '/panel/:slug/mi-pc', permanent: false },
        { source: `/admin/${ruta}`, destination: '/admin/mi-pc', permanent: false },
      ]),
      /* «Canales externos» (Fase 5A) sigue apagado: misma razón que arriba,
         la página hacía `redirect()` y la consola lanzaba React #310 en cada
         carga directa (auditoría 2026-10-02, N-08). Al encenderlo, quitar
         estas dos líneas junto con CANALES_HABILITADO de la página. */
      { source: '/panel/:slug/canales', destination: '/panel/:slug', permanent: false },
      { source: '/admin/canales', destination: '/admin', permanent: false },
      /* Pantallas del super admin que se juntaron con otra. Se redirige aquí
         y no con `redirect()` en la página: con el armazón ya en camino, el
         navegador lanzaba React #310 (barrido del 2026-10-03). */
      { source: '/super/finanzas/comprobantes', destination: '/super/cobros?ver=revisar', permanent: false },
      { source: '/super/finanzas/pagos', destination: '/super/cobros?ver=pagados', permanent: false },
      { source: '/super/finanzas/:resto*', destination: '/super/cobros', permanent: false },
      { source: '/super/configuracion', destination: '/super/ajustes/precios', permanent: false },
      { source: '/super/configuracion/soporte', destination: '/super/ajustes/contacto', permanent: false },
      { source: '/super/configuracion/portada', destination: '/super/ajustes/portada', permanent: false },
      { source: '/super/configuracion/api', destination: '/super/ajustes/llaves', permanent: false },
      { source: '/super/configuracion/bitacora', destination: '/super/ajustes/bitacora', permanent: false },
      { source: '/super/metricas', destination: '/super', permanent: false },
      { source: '/super/metricas/:id', destination: '/super/restaurantes/:id', permanent: false },
      { source: '/super/grupos', destination: '/super/restaurantes', permanent: false },
      { source: '/super/restaurantes/:id/plan', destination: '/super/restaurantes/:id/cobro', permanent: false },
      { source: '/super/restaurantes/:id/avanzado', destination: '/super/restaurantes/:id', permanent: false },
    ];
  },
  images: {
    // Las fotos del bucket `restaurant-assets` ya NO pasan por aquí: van por
    // /img (ver src/lib/asset-image.ts). Este optimizador queda para el
    // resto de fuentes. Los anchos son los mismos que acepta /img, para que
    // un srcset valga igual por los dos caminos.
    //
    // Escritos a mano y NO importados de src/lib/asset-image.ts: `next
    // start` compila este archivo suelto y no resuelve imports de .ts
    // ("Cannot find module './src/lib/asset-image'" — el build sí pasaba y
    // el servidor no arrancaba). La prueba asset-image.test.ts comprueba
    // que las dos listas sigan iguales.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [32, 48, 64, 96, 128, 256, 384],
    // 31 días en vez de 4 h: las URL de Supabase llevan nombre único por
    // subida, su contenido no cambia.
    minimumCacheTTL: 2678400,
    // Fotos de producto / logos servidos desde Supabase Storage. Permite que
    // next/image las optimice (redimensiona + webp) en vez de servir el original.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
