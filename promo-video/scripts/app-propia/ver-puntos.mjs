// Mira (solo lectura) la pestaña «Puntos» del menú público de la demo, sin iniciar sesión.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SALIDA = process.argv[2] ?? join(RAIZ, 'out', 'app-propia');
mkdirSync(SALIDA, { recursive: true });
const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-GT' });
const p = await ctx.newPage();
await p.goto('https://rincon502.distleogin.com', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
await p.getByText('Puntos', { exact: true }).last().click();
await p.waitForTimeout(1800);
await p.screenshot({ path: join(SALIDA, 'ver-puntos-1.png') });
await p.mouse.wheel(0, 600);
await p.waitForTimeout(800);
await p.screenshot({ path: join(SALIDA, 'ver-puntos-2.png') });
console.log(p.url());
await nav.close();
