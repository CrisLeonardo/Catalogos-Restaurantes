/* Local en pausa a mano (prueba de fuego 2026-12-29): quien escanea lee el
   nombre del lugar y qué hacer, en cualquiera de sus direcciones. Por falta
   de pago la carta se sigue viendo, y una dirección inventada sigue en 404. */
import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

try {
  for (const linea of readFileSync(join(__dirname, '../../.env.local'), 'utf8').split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(linea.trim());
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
} catch { /* CI recibe el entorno. */ }

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) throw new Error('Solo crea datos en Supabase local.');
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const raiz = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();
const slug = `pw-pausa-${Math.random().toString(36).slice(2, 8)}`;
const carta = `http://${slug}.${raiz}`;
const nombre = 'Comedor Doña Tencha';
let local = '';

const estado = async (status: 'active' | 'suspended', porImpago = false) => {
  const r = await db.from('restaurants').update({ status }).eq('id', local);
  if (r.error) throw r.error;
  const c = await db.from('restaurant_billing').upsert({ restaurant_id: local, suspended_for_nonpayment: porImpago });
  if (c.error) throw c.error;
};

test.beforeAll(async () => {
  const r = await db.from('restaurants').insert({ name: nombre, slug, status: 'active', plan_actual: 'PREMIUM', onboarding_done: true, modules: { orders: true } }).select('id').single();
  if (r.error) throw r.error;
  local = r.data.id;
  const cat = await db.from('categories').insert({ restaurant_id: local, name: 'Platos', sort_order: 0, is_active: true }).select('id').single();
  if (cat.error) throw cat.error;
  const p = await db.from('products').insert({ restaurant_id: local, category_id: cat.data.id, name: 'Caldo de res', price: 45, is_active: true });
  if (p.error) throw p.error;
});
test.afterAll(async () => { if (local) await db.from('restaurants').delete().eq('id', local); });

test('dice el nombre y qué hacer, y vuelve solo cuando el local regresa', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await estado('suspended');
  for (const ruta of ['/', '/?mesa=4', '/checkout', '/mis-pedidos', `/pedido/${randomUUID()}`]) {
    const r = await page.goto(carta + ruta, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: nombre }), ruta).toBeVisible({ timeout: 60_000 });
    expect(r!.status(), ruta).toBe(404);
  }
  await page.goto(`${carta}/?mesa=4`);
  await expect(page).toHaveTitle(nombre);
  await expect(page.getByText('Si estás en el local, pídele la carta al personal.')).toBeVisible();
  // Ni el motivo, ni la oferta de crear un restaurante.
  await expect(page.locator('body')).not.toContainText(/suspend|gratis|no existe/i);
  await expect(page.getByRole('link', { name: '¿Es tu restaurante? Escríbenos' })).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=.*Tencha/);

  await estado('active');
  await page.getByRole('link', { name: 'Volver a intentar' }).click();
  await expect(page.getByText('Caldo de res').first()).toBeVisible({ timeout: 60_000 });
  expect(new URL(page.url()).searchParams.get('mesa') ?? '4').toBe('4');
});

test('por falta de pago la carta se sigue viendo; una dirección inventada sigue sin existir', async ({ page }) => {
  test.setTimeout(150_000);
  await estado('suspended', true);
  await page.goto(carta, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Caldo de res').first()).toBeVisible({ timeout: 60_000 });
  await page.goto(`http://${slug}-no.${raiz}/`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Este menú no existe' })).toBeVisible({ timeout: 60_000 });
});
