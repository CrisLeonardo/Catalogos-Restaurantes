/**
 * Correcciones de diciembre 2026, P2 (docs/planes/PLAN_CORRECCIONES_DIC_2026-12-22.md).
 * D12-15 se recorre en correcciones-dic-p1.spec.ts, con el pedido de cada modalidad.
 */
import { test, expect } from '@playwright/test';

const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();
const demo = `http://demo.${rootDomain}`;

test.describe('Correcciones dic-2026 · P2', () => {
  test.setTimeout(90_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test('D12-12 · la demo de mesas termina con el resumen y la ayuda', async ({ page }) => {
    await page.goto(`${demo}/?caso=mesas`);
    const fin = page.getByRole('heading', { name: 'Atendiste una mesa completa' });
    await expect(async () => {
      if (await fin.count() === 0) await page.getByRole('button', { name: /Hazlo por mí/i }).first().click({ timeout: 2_000 });
      await expect(fin).toBeVisible({ timeout: 300 });
    }).toPass({ timeout: 45_000 });

    const resumen = page.getByRole('list', { name: 'Resumen de la demo' });
    await expect(resumen.getByRole('listitem')).toHaveCount(4);
    await expect(resumen).toContainText('sin cebolla');
    await expect(resumen).toContainText(/Q[\d.]+ \+ Q[\d.]+ \+ Q[\d.]+ = Q[\d.]+/);
    await expect(page.getByRole('link', { name: /Probar Estándar|Empezar con Estándar/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Prefiero que me ayuden por WhatsApp' })).toHaveAttribute('href', /wa\.me\/\d+\?text=.*mesas/);
  });

  test('D12-14 · «Todo» agrupa por categoría con los favoritos arriba', async ({ page }) => {
    await page.goto(demo);
    const secciones = page.locator('section[data-cat]');
    await expect(secciones.nth(1)).toBeAttached({ timeout: 30_000 });
    expect(await secciones.first().getAttribute('data-cat')).toBe('_favoritos');
    const favoritos = secciones.first().getByRole('button', { name: /^Agregar / });
    const n = await favoritos.count();
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(4);

    // Cada categoría lleva su título y conserva sus favoritos.
    const primero = await favoritos.first().getAttribute('aria-label');
    await expect(page.locator('section[data-cat]:not([data-cat="_favoritos"])').getByRole('button', { name: primero!, exact: true })).toHaveCount(1);
    await expect(secciones.first()).toContainText('Favoritos');
    await expect(page.locator('section[data-cat]').filter({ hasText: 'Hamburguesas' }).first()).toBeAttached();

    // Al elegir una categoría vuelve la lista de esa sola, sin «Favoritos».
    await expect(async () => {
      await page.getByRole('button', { name: 'Hamburguesas' }).filter({ visible: true }).first().click({ timeout: 2_000 });
      await expect(secciones).toHaveCount(1, { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.locator('[data-cat="_favoritos"]')).toHaveCount(0);
  });
});
