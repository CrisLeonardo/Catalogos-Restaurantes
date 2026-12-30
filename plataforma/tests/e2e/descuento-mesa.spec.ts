/* Descuento de una mesa, desde la hoja de cobro (prueba de fuego 2026-12-29):
   el dueño lo aplica solo y lo quita; el mesero necesita el PIN de un
   encargado. Crea su local en Supabase LOCAL y lo borra al terminar. */
import { test, expect as esperar, type BrowserContext, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { randomUUID, scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

try {
  for (const linea of readFileSync(join(__dirname, '../../.env.local'), 'utf8').split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(linea.trim());
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
} catch { /* CI recibe el entorno. */ }

// Aplicar y releer la mesa son varios viajes: en CI pueden pasar de los 5 s.
const expect = esperar.configure({ timeout: 20_000 });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) throw new Error('Solo crea datos en Supabase local.');
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const origen = `http://${(process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim()}`;
const sufijo = Math.random().toString(36).slice(2, 8);
const slug = `pw-descuento-${sufijo}`;
const PIN_DE_PRUEBA = '4821';
let local = '';
const gente: Record<'dueno' | 'encargada' | 'mesero', { id: string; email: string }> = {} as never;

async function ok<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const r = await p;
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

async function entrar(context: BrowserContext, email: string) {
  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
  if (error) throw error;
  const frasco = new Map<string, string>();
  const cliente = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { cookies: {
    getAll: () => [...frasco].map(([name, value]) => ({ name, value })),
    setAll: async (cookies) => {
      for (const { name, value } of cookies) frasco.set(name, value);
      await context.addCookies(cookies.map(({ name, value }) => ({ name, value, url: origen })));
    },
  } });
  const r = await cliente.auth.verifyOtp({ type: 'magiclink', token_hash: data.properties.hashed_token });
  if (r.error) throw r.error;
  await context.addInitScript(() => localStorage.setItem('leogin_tour_completed', 'true'));
}

/** Una mesa servida: Q100 de comida y Q10 de propina. */
async function sentar(mesa: number) {
  const o = await ok(db.from('orders').insert({ restaurant_id: local, order_number: `PW-${randomUUID().slice(0, 8)}`,
    customer_name: 'Mesa de prueba', customer_phone: '00000000', order_type: 'DINE_IN', table_number: mesa, address: `Mesa ${mesa}`,
    status: 'SERVED', waiter_id: gente.mesero.id, subtotal: 100, tip: 10, total: 110 }).select('id').single());
  await ok(db.from('order_items').insert({ order_id: o!.id, name_snapshot: 'Parrillada', price_snapshot: 100, quantity: 1, subtotal: 100 }));
  return o!.id as string;
}
const pedido = async (id: string) => {
  const o = await ok(db.from('orders').select('discount, tip, total, descuento_motivo').eq('id', id).single());
  return { ...o, discount: Number(o!.discount), tip: Number(o!.tip), total: Number(o!.total) };
};

async function cobrar(page: Page, mesa: number) {
  const hoja = page.getByRole('dialog', { name: `Cobrar Mesa ${mesa}` });
  await expect(async () => {
    await page.goto(`${origen}/panel/${slug}/mesero?mesa=${mesa}&ir=cobrar`, { waitUntil: 'domcontentloaded' });
    await expect(hoja.getByRole('button', { name: 'Dividir cuenta' })).toBeVisible({ timeout: 20_000 });
  }).toPass({ timeout: 120_000 });
  return hoja;
}

test.beforeAll(async () => {
  local = (await ok(db.from('restaurants').insert({ name: `Descuento ${sufijo}`, slug, status: 'active', plan_actual: 'PREMIUM', onboarding_done: true, modules: { orders: true } }).select('id').single()))!.id;
  await ok(db.from('restaurant_themes').insert({ restaurant_id: local, brand_name: `Descuento ${sufijo}`, config: { orderTypes: ['dine_in'], dineInTableCount: 6 } }));
  const cat = await ok(db.from('categories').insert({ restaurant_id: local, name: 'Platos', sort_order: 0, is_active: true }).select('id').single());
  await ok(db.from('products').insert({ restaurant_id: local, category_id: cat!.id, name: 'Parrillada', price: 100, is_active: true }));
  for (const [clave, full_name, role, permissions] of [
    ['dueno', 'Dueño de prueba', 'RESTAURANT_OWNER', null],
    ['encargada', 'Marta', 'RESTAURANT_STAFF', ['mesero', 'caja.cobrar', 'caja.corregir', 'personal']],
    ['mesero', 'Leo', 'RESTAURANT_STAFF', ['mesero', 'caja.cobrar']],
  ] as const) {
    const email = `pw-${clave}-${sufijo}@test.local`;
    const u = await db.auth.admin.createUser({ email, email_confirm: true });
    if (u.error) throw u.error;
    gente[clave] = { id: u.data.user.id, email };
    await ok(db.from('profiles').upsert({ id: u.data.user.id, role, restaurant_id: local, full_name, permissions }));
  }
  const pin_salt = randomUUID();
  await ok(db.from('staff_pins').insert({ profile_id: gente.encargada.id, restaurant_id: local, pin_salt, pin_hash: scryptSync(PIN_DE_PRUEBA, pin_salt, 64).toString('hex') }));
});
test.afterAll(async () => {
  if (local) await db.from('restaurants').delete().eq('id', local);
  for (const p of Object.values(gente)) await db.auth.admin.deleteUser(p.id);
});

test('el dueño descuenta, cambia y quita; la propina no se toca', async ({ page, context }) => {
  test.setTimeout(150_000);
  const id = await sentar(1);
  await entrar(context, gente.dueno.email);
  const cobro = await cobrar(page, 1);
  await cobro.getByRole('button', { name: 'Descuento' }).click();

  const hoja = page.getByRole('dialog', { name: 'Descuento · Mesa 1' });
  await expect(hoja.getByRole('button', { name: 'Elige cuánto se le quita' })).toBeDisabled();
  await expect(hoja.getByText('¿Quién autoriza?')).toHaveCount(0);
  await hoja.getByLabel('Otra cantidad, en quetzales').fill('101');
  await expect(hoja.getByRole('alert')).toContainText('No puede pasar de Q100.00');
  await hoja.getByRole('button', { name: '10%' }).click();
  await expect(hoja.getByRole('button', { name: 'Elige el motivo' })).toBeDisabled();
  await hoja.getByRole('button', { name: 'Una queja' }).click();
  await expect(hoja).toContainText('Q100.00, antes Q110.00');
  await hoja.getByRole('button', { name: 'Descontar Q10.00' }).click();

  await expect(cobro).toContainText('Incluye Q10.00 de propina · Descuento Q10.00 · Una queja');
  await expect(cobro.getByRole('button', { name: 'Cobrar Q100.00 en efectivo' })).toBeVisible();
  expect(await pedido(id)).toEqual({ discount: 10, tip: 10, total: 100, descuento_motivo: 'Una queja' });

  await cobro.getByRole('button', { name: 'Cambiar descuento' }).click();
  await hoja.getByRole('button', { name: 'Quitar el descuento de Q10.00' }).click();
  await expect(cobro.getByRole('button', { name: 'Cobrar Q110.00 en efectivo' })).toBeVisible();
  await expect(cobro).not.toContainText('Una queja');
  expect(await pedido(id)).toEqual({ discount: 0, tip: 10, total: 110, descuento_motivo: null });

  // «Atrás» de la hoja vuelve al cobro, no al salón.
  await cobro.getByRole('button', { name: 'Descuento' }).click();
  await hoja.getByRole('button', { name: 'Volver al cobro' }).click();
  await expect(cobro).toBeVisible();
});

test.describe('en el teléfono', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('el mesero pide el PIN de la encargada, y queda quién firmó', async ({ page, context }) => {
    test.setTimeout(150_000);
    const id = await sentar(2);
    await entrar(context, gente.mesero.email);
    const cobro = await cobrar(page, 2);
    await cobro.getByRole('button', { name: 'Descuento' }).click();
    const hoja = page.getByRole('dialog', { name: 'Descuento · Mesa 2' });
    await hoja.getByLabel('Otra cantidad, en quetzales').fill('25');
    await hoja.getByLabel('Otro motivo').fill('Tardó la comida');
    await expect(hoja.getByRole('button', { name: 'Falta quién autoriza' })).toBeDisabled();
    await hoja.getByRole('button', { name: 'Marta · Encargado' }).click();
    await hoja.getByLabel('PIN de quien autoriza').fill('0000');
    await hoja.getByRole('button', { name: 'Descontar Q25.00' }).click();
    await expect(hoja.getByRole('alert')).toContainText('PIN incorrecto');
    expect((await pedido(id)).discount).toBe(0);

    await hoja.getByLabel('PIN de quien autoriza').fill(PIN_DE_PRUEBA);
    await hoja.getByRole('button', { name: 'Descontar Q25.00' }).click();
    await expect(cobro.getByRole('button', { name: 'Cobrar Q85.00 en efectivo' })).toBeVisible();
    expect(await pedido(id)).toEqual({ discount: 25, tip: 10, total: 85, descuento_motivo: 'Tardó la comida' });
    const log = await ok(db.from('activity_log').select('actor_id, meta').eq('restaurant_id', local).eq('action', 'descuento_mesa').eq('entity', '2').single());
    expect(log).toMatchObject({ actor_id: gente.mesero.id, meta: { autorizo: 'Marta', firmante: gente.encargada.id } });

    await cobro.getByRole('button', { name: 'Exacto' }).click();
    await cobro.getByRole('button', { name: 'Cobrar Q85.00 en efectivo' }).click();
    await expect(page.getByRole('dialog', { name: /cobrada/i })).toBeVisible();
    const pagos = await ok(db.from('order_payments').select('amount').eq('order_id', id));
    expect(pagos!.map((p) => Number(p.amount))).toEqual([85]);
  });
});
