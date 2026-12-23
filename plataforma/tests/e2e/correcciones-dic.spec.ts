/**
 * Correcciones de diciembre 2026 (docs/planes/PLAN_CORRECCIONES_DIC_2026-12-22.md).
 *
 *  · D12-01: la demo de mesas termina ofreciendo Estándar, no Premium.
 *  · D12-02: la etiqueta de plan de cada función en la portada es la misma
 *    que se lee en la comparativa de /planes.
 *  · D12-03: «Pedir de nuevo» agrega todo, o dice qué faltó.
 *
 * El pedido real se crea en Supabase LOCAL y se borra al terminar.
 */
import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

try {
  for (const line of readFileSync(join(__dirname, '../../.env.local'), 'utf8').split('\n')) {
    const match = line.trim().match(/^([A-Z_]+)=(.*)$/);
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].trim();
  }
} catch { /* CI recibe el entorno. */ }

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) {
  throw new Error('Estas pruebas solo crean datos en Supabase local.');
}
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();
const origin = `http://${rootDomain}`;
const demo = `http://demo.${rootDomain}`;
const suffix = Math.random().toString(36).slice(2, 8);

/** Cierra lo que puede tapar la carta al entrar. */
async function abrirCarta(page: Page, destino: string) {
  await page.goto(destino);
  for (const name of ['Ver el menú', 'Ahora no']) {
    const b = page.getByRole('button', { name });
    await b.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => {});
    if (await b.isVisible().catch(() => false)) await b.click();
  }
}
const irAPedidos = (page: Page) => page.getByRole('button', { name: /^Pedidos/ }).filter({ visible: true }).first().click();

test.describe('Correcciones dic-2026', () => {
  test.setTimeout(180_000);

  test('D12-01 · recorrer la demo de mesas lleva a Estándar', async ({ page }) => {
    await page.goto(`${demo}/?caso=mesas`);
    const final = page.getByRole('link', { name: /^(Probar|Empezar con) / });
    await expect(async () => {
      if (await final.count() === 0) await page.getByRole('button', { name: 'Hazlo por mí' }).click({ timeout: 2_000 });
      await expect(final).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 90_000 });
    await expect(final).toHaveText(/Estándar/);
    await expect(final).toHaveAttribute('href', /\/registro\?plan=ESTANDAR&caso=mesas$/);
    await expect(page.locator('a[href*="plan=PREMIUM"]')).toHaveCount(0);

    await page.goto(`${demo}/?caso=mesas&vista=carta`);
    await expect(page.getByRole('link', { name: /Empezar con Estándar/ })).toHaveAttribute('href', /plan=ESTANDAR&caso=mesas/);
  });

  test('D12-02 · la portada dice el mismo plan que /planes', async ({ page }) => {
    await page.goto(`${origin}/planes`);
    const minimo = await page.locator('.pr-cmp-table').evaluate((tabla) => {
      const planes = [...tabla.querySelectorAll('thead th')].slice(1).map((th) => th.firstChild!.textContent!.trim());
      return Object.fromEntries([...tabla.querySelectorAll<HTMLElement>('tr[data-funcion]')].map((tr) => {
        const i = [...tr.querySelectorAll('td')].findIndex((td) => td.textContent!.trim() === 'Incluido');
        const etiqueta = i < 0 ? '' : i === 0 || i === planes.length - 1 ? planes[i] : `Desde ${planes[i]}`;
        return [tr.dataset.funcion!, etiqueta];
      }));
    });

    await page.goto(origin);
    const pestanas = page.getByRole('tablist', { name: 'Áreas de funciones de Leogin' }).getByRole('tab');
    await expect(pestanas).toHaveCount(4);
    let vistas = 0;
    for (const tab of await pestanas.all()) {
      await expect(async () => {
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 1_000 });
      }).toPass({ timeout: 30_000 });
      for (const t of await page.locator('li[data-funcion]').all()) {
        const funcion = (await t.getAttribute('data-funcion'))!;
        expect.soft(await t.locator('.pr-b-plan').textContent(), funcion).toBe(minimo[funcion]);
        vistas++;
      }
    }
    expect(vistas).toBe(16);
  });

  test('D12-03 · la demo repite completo cada pedido anterior', async ({ page }) => {
    await abrirCarta(page, demo);
    await irAPedidos(page);
    const repetir = page.getByRole('button', { name: 'Pedir de nuevo' });
    await expect(repetir).toHaveCount(2);
    await repetir.nth(1).click();
    const carrito = page.getByRole('dialog');
    await expect(carrito.getByText('Doble Bacon').first()).toBeVisible();
    await expect(carrito.getByText(/Aros de Cebolla|Alitas BBQ/).first()).toBeVisible();
    await expect(carrito.getByText('Ya no est')).toHaveCount(0);
  });

  test('D12-03 · en una carta real dice lo que ya no está y cobra el precio de hoy', async ({ page }) => {
    const slug = `dic26-${suffix}`;
    const r = await db.from('restaurants').insert({
      name: `DIC ${suffix}`, slug, status: 'active', plan_actual: 'PREMIUM', onboarding_done: true, modules: { orders: true },
    }).select('id').single();
    if (r.error) throw r.error;
    const restaurant_id = r.data.id as string;
    try {
      const theme = await db.from('restaurant_themes').insert({ restaurant_id, brand_name: `DIC ${suffix}`, config: { orderTypes: ['pickup'] } });
      if (theme.error) throw theme.error;
      const cat = await db.from('categories').insert({ restaurant_id, name: 'Platos', sort_order: 0, is_active: true }).select('id').single();
      if (cat.error) throw cat.error;
      const prods = await db.from('products').insert([
        { restaurant_id, category_id: cat.data.id, name: 'Doble de prueba', price: 70, is_active: true, is_available: true, options: [{ id: 't', name: 'Tamaño', type: 'single', required: true, choices: [{ id: 'g', name: 'Grande', priceDelta: 20 }] }] },
        { restaurant_id, category_id: cat.data.id, name: 'Aros de prueba', price: 30, is_active: true, is_available: false, options: null },
      ]).select('id, name');
      if (prods.error) throw prods.error;
      const id = (n: string) => prods.data.find((p) => p.name === n)!.id as string;

      const pedido = async (numero: string, platos: Array<{ nombre: string; options?: unknown }>) => {
        const o = await db.from('orders').insert({
          restaurant_id, order_number: numero, customer_name: 'Cliente', customer_phone: '55557777', order_type: 'PICKUP',
          status: 'CANCEL', subtotal: 60, total: 60,
        }).select('public_token').single();
        if (o.error) throw o.error;
        const fila = await db.from('orders').select('id').eq('public_token', o.data.public_token).single();
        const items = await db.from('order_items').insert(platos.map((p) => ({
          order_id: fila.data!.id, product_id: id(p.nombre), name_snapshot: p.nombre, price_snapshot: 60, quantity: 1, subtotal: 60, options_snapshot: p.options ?? null,
        })));
        if (items.error) throw items.error;
        return { token: o.data.public_token as string, orderNumber: numero, createdAt: new Date().toISOString(), total: 60 };
      };
      const grande = [{ group: 'Tamaño', choice: 'Grande', priceDelta: 10 }];
      const refs = [
        await pedido('ORD-0002', [{ nombre: 'Doble de prueba', options: grande }, { nombre: 'Aros de prueba' }]),
        await pedido('ORD-0001', [{ nombre: 'Aros de prueba' }]),
      ];
      await page.addInitScript(([clave, valor]) => localStorage.setItem(clave, valor), [`myorders-${restaurant_id}`, JSON.stringify(refs)]);

      await abrirCarta(page, `http://${slug}.${rootDomain}/`);
      await irAPedidos(page);
      const repetir = page.getByRole('button', { name: 'Pedir de nuevo' });
      await expect(repetir).toHaveCount(2, { timeout: 30_000 });

      // Ninguno disponible: lo dice ahí mismo y ofrece la carta.
      await repetir.nth(1).click();
      await expect(page.getByRole('status').filter({ hasText: 'Estos platillos ya no están en la carta.' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ver la carta' })).toBeVisible();

      // Uno sí y otro no: agrega el que está, con su opción y el precio de hoy.
      await repetir.nth(0).click();
      const carrito = page.getByRole('dialog');
      await expect(carrito.getByRole('status').filter({ hasText: 'Ya no está disponible: Aros de prueba. Agregamos el resto.' })).toBeVisible();
      await expect(carrito.getByText('Grande').first()).toBeVisible();
      await expect(carrito.getByText(/Q\s?90/).first()).toBeVisible();
    } finally {
      await db.from('restaurants').delete().eq('id', restaurant_id);
    }
  });
});
