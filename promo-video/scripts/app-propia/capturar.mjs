// Captura el menú público REAL de la demo (Rincón 502) para el video «Tu propia app».
// Solo lectura: abre la página pública, no hace pedidos ni inicia sesión.
//
//   node scripts/app-propia/capturar.mjs
//
// Deja en public/app-propia/: menu-1.png (portada del menú), menu-2.png (más abajo),
// ficha.png (un platillo abierto) e icono.png (el ícono de la app del restaurante).

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SALIDA = join(RAIZ, 'public', 'app-propia');
const MENU = process.env.PROMO_MENU_URL ?? 'https://rincon502.distleogin.com';
mkdirSync(SALIDA, { recursive: true });

const navegador = await chromium.launch();
const ctx = await navegador.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  locale: 'es-GT',
});
const pagina = await ctx.newPage();
await pagina.goto(MENU, { waitUntil: 'networkidle' });
await pagina.waitForTimeout(1500);
// Fuera avisos de cookies o de instalación, si aparecen.
await pagina.screenshot({ path: join(SALIDA, 'menu-1.png') });
await pagina.mouse.wheel(0, 700);
await pagina.waitForTimeout(900);
await pagina.screenshot({ path: join(SALIDA, 'menu-2.png') });
await pagina.mouse.wheel(0, 700);
await pagina.waitForTimeout(900);
await pagina.screenshot({ path: join(SALIDA, 'menu-3.png') });

// El ícono que el comensal ve en su pantalla de inicio.
const r = await ctx.request.get(`${MENU}/api/icon/rincon502`);
writeFileSync(join(SALIDA, 'icono.png'), await r.body());
console.log('icono', r.status(), r.headers()['content-type']);

await navegador.close();
console.log('listo →', SALIDA);
