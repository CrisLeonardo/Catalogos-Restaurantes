/**
 * Pedidos en dos formas (2026-12-12) — recorridos de punta a punta.
 *
 *  · Ajustes: elegir «Directo» guarda sus respuestas, y Pedidos queda en
 *    Ahora · Mesas · Cocina (sin Cocina si el local no tiene pantalla).
 *  · Quien prepara también entrega: un pedido para llevar y uno a domicilio
 *    salen de «En cocina» sin pasar por «Listo» (migración 218). El de
 *    llevar se entrega sin cobrar y el saldo sigue a la vista.
 *  · Mesa: sentar sin pedir y anotar alergia desde la hoja de la mesa, y una
 *    segunda ronda que sigue pasando por «Revisar pedido».
 *
 * Cada corrida crea su restaurante en Supabase LOCAL y lo borra al terminar.
 */
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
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
const suffix = Math.random().toString(36).slice(2, 8);

let restaurantId = '';
let slug = '';
let ownerId = '';
let ownerEmail = '';
let productId = '';
const productName = `Tostada ${suffix}`;

async function login(context: BrowserContext, email: string) {
  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
  if (error) throw error;
  const jar = new Map<string, string>();
  const client = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: async (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
        await context.addCookies(cookies.map(({ name, value }) => ({ name, value, url: origin })));
      },
    },
  });
  const result = await client.auth.verifyOtp({ type: 'magiclink', token_hash: data.properties.hashed_token });
  if (result.error) throw result.error;
  await context.addInitScript(() => localStorage.setItem('leogin_tour_completed', 'true'));
}

/** Abre una pantalla del panel; la primera compilación en frío tarda. */
async function abrir(page: Page, ruta: string, listo: () => Promise<void>) {
  await expect(async () => {
    await page.goto(`${origin}/panel/${slug}${ruta}`, { waitUntil: 'domcontentloaded' });
    await listo();
  }).toPass({ timeout: 180_000 });
}

async function config(patch: Record<string, unknown>) {
  const { data } = await db.from('restaurant_themes').select('config').eq('restaurant_id', restaurantId).single();
  const r = await db.from('restaurant_themes').update({ config: { ...(data?.config ?? {}), ...patch } }).eq('restaurant_id', restaurantId);
  if (r.error) throw r.error;
}

async function pedidoEnCocina(numero: string, tipo: 'PICKUP' | 'DELIVERY') {
  const o = await db.from('orders').insert({
    restaurant_id: restaurantId, order_number: numero, customer_name: `Cliente ${numero}`, customer_phone: '00000000',
    order_type: tipo, status: 'PREP', subtotal: 40, total: 40, accepted_at: new Date().toISOString(),
    ...(tipo === 'DELIVERY' ? { address: '6a avenida 10-20, zona 10' } : {}),
  }).select('id').single();
  if (o.error) throw o.error;
  const it = await db.from('order_items').insert({ order_id: o.data!.id, product_id: productId,
    name_snapshot: productName, price_snapshot: 40, quantity: 1, subtotal: 40 });
  if (it.error) throw it.error;
  return o.data!.id as string;
}

test.describe('Pedidos en dos formas', () => {
  test.setTimeout(300_000);

  test.beforeAll(async () => {
    slug = `formas-${suffix}`;
    const r = await db.from('restaurants').insert({
      name: `Formas ${suffix}`, slug, status: 'active', plan_actual: 'PREMIUM', onboarding_done: true,
      modules: { orders: true }, reparto_confirmado_en: new Date().toISOString(),
    }).select('id').single();
    if (r.error) throw r.error;
    restaurantId = r.data!.id as string;
    const theme = await db.from('restaurant_themes').insert({
      restaurant_id: restaurantId, brand_name: `Formas ${suffix}`,
      config: { orderTypes: ['dine_in', 'pickup', 'delivery'], dineInTableCount: 6 },
    });
    if (theme.error) throw theme.error;
    const cat = await db.from('categories').insert({ restaurant_id: restaurantId, name: 'Platos', sort_order: 0, is_active: true }).select('id').single();
    if (cat.error) throw cat.error;
    const prod = await db.from('products').insert({ restaurant_id: restaurantId, category_id: cat.data!.id, name: productName, price: 40, is_active: true }).select('id').single();
    if (prod.error) throw prod.error;
    productId = prod.data!.id as string;

    ownerEmail = `formas-${suffix}@test.local`;
    const u = await db.auth.admin.createUser({ email: ownerEmail, email_confirm: true });
    if (u.error) throw u.error;
    ownerId = u.data.user!.id;
    const prof = await db.from('profiles').upsert({ id: ownerId, role: 'RESTAURANT_OWNER', restaurant_id: restaurantId, full_name: 'Dueño Formas' });
    if (prof.error) throw prof.error;
    const member = await db.from('restaurant_members').insert({ user_id: ownerId, restaurant_id: restaurantId, role: 'OWNER', status: 'active' });
    if (member.error) throw member.error;
  });

  test.afterAll(async () => {
    if (restaurantId) await db.from('restaurants').delete().eq('id', restaurantId);
    if (ownerId) await db.auth.admin.deleteUser(ownerId);
  });

  test('elegir «Directo» guarda sus respuestas y Pedidos queda en Ahora · Mesas · Cocina', async ({ page, context }) => {
    await login(context, ownerEmail);
    const directo = page.getByRole('radio', { name: /^Directo/ });
    await abrir(page, '/ajustes/pedidos', () => expect(directo).toBeVisible({ timeout: 20_000 }));
    await directo.click();
    await expect(directo).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Cambios guardados')).toBeVisible({ timeout: 30_000 });

    const { data } = await db.from('restaurant_themes').select('config').eq('restaurant_id', restaurantId).single();
    expect(data?.config).toMatchObject({ autoConfirmEnabled: true, kdsConfirmFirst: true, entregaQuienPrepara: true, pasoLimpieza: false });

    const pestanas = page.getByRole('navigation', { name: 'Pedidos' }).getByRole('link');
    await abrir(page, '/pedidos', () => expect(pestanas.first()).toBeVisible({ timeout: 20_000 }));
    await expect(pestanas).toHaveText(['Ahora', 'Mesas', 'Cocina']);

    // Sin pantalla en la cocina, no hay pestaña Cocina.
    await config({ cocinaConPantalla: false });
    await abrir(page, '/pedidos', () => expect(pestanas.first()).toBeVisible({ timeout: 20_000 }));
    await expect(pestanas).toHaveText(['Ahora', 'Mesas']);
    await config({ cocinaConPantalla: true });
  });

  test('quien prepara también entrega: llevar y domicilio salen de «En cocina» sin «Listo»', async ({ page, context }) => {
    await config({ entregaQuienPrepara: true, autoConfirmEnabled: false });
    const llevar = await pedidoEnCocina(`LL-${suffix}`, 'PICKUP');
    const domicilio = await pedidoEnCocina(`DO-${suffix}`, 'DELIVERY');
    await login(context, ownerEmail);

    const tarjetaLlevar = page.getByRole('article', { name: `Pedido LL-${suffix}` });
    await abrir(page, '/pedidos', () => expect(tarjetaLlevar).toBeVisible({ timeout: 20_000 }));

    // Para llevar: «Entregar y cobrar» desde «En cocina», entregado sin cobrar.
    await tarjetaLlevar.getByRole('button', { name: 'Entregar y cobrar' }).click();
    await page.getByRole('button', { name: 'Entregar sin cobrar' }).click();
    await expect.poll(async () => (await db.from('orders').select('status, ready_at').eq('id', llevar).single()).data,
      { timeout: 30_000 }).toEqual({ status: 'DELIVERED', ready_at: null });
    // El saldo no se pierde: el botón de los cerrados dice cuántos faltan por cobrar.
    await expect(page.getByRole('button', { name: /^1 cerrado hoy.*1 por cobrar/ })).toBeVisible({ timeout: 30_000 });

    // A domicilio: «Salió a entregar» desde «En cocina» (con sus segundos para deshacer).
    await page.getByRole('article', { name: `Pedido DO-${suffix}` }).getByRole('button', { name: 'Salió a entregar' }).click();
    await expect.poll(async () => (await db.from('orders').select('status, ready_at').eq('id', domicilio).single()).data,
      { timeout: 30_000 }).toEqual({ status: 'TRANSIT', ready_at: null });

    // Cobrado al entregar: el pedido sale de la columna y el vuelto se sigue viendo.
    await pedidoEnCocina(`VU-${suffix}`, 'PICKUP');
    const conVuelto = page.getByRole('article', { name: `Pedido VU-${suffix}` });
    await abrir(page, '/pedidos', () => expect(conVuelto).toBeVisible({ timeout: 20_000 }));
    await conVuelto.getByRole('button', { name: 'Entregar y cobrar' }).click();
    await page.getByRole('button', { name: 'Efectivo', exact: true }).click();
    await page.getByLabel('Efectivo recibido').fill('100');
    await page.getByRole('button', { name: /^Cobrar y entregar/ }).click();
    await expect(page.getByText(/^Entrega Q\d+\.\d{2} de vuelto$/).first()).toBeVisible({ timeout: 20_000 });
    await expect(conVuelto).toHaveCount(0);
    await expect(page.getByText(/^Entrega Q\d+\.\d{2} de vuelto$/).first()).toBeVisible();
  });

  test('por etapas, «En cocina» sigue pidiendo «Listo»', async ({ page, context }) => {
    await config({ entregaQuienPrepara: false });
    await pedidoEnCocina(`ET-${suffix}`, 'PICKUP');
    await login(context, ownerEmail);
    const tarjeta = page.getByRole('article', { name: `Pedido ET-${suffix}` });
    await abrir(page, '/pedidos', () => expect(tarjeta).toBeVisible({ timeout: 20_000 }));
    await expect(tarjeta.getByRole('button', { name: 'Marcar listo' })).toBeVisible();
    await expect(tarjeta.getByRole('button', { name: 'Entregar y cobrar' })).toHaveCount(0);
  });

  test('mesa: sentar sin pedir, alergia y segunda ronda por «Revisar pedido»', async ({ page, context }) => {
    await login(context, ownerEmail);
    const opciones = page.getByRole('button', { name: 'Opciones de la mesa' }).first();
    await abrir(page, '/mesero?mesa=2&vista=carta', () => expect(opciones).toBeVisible({ timeout: 20_000 }));

    // Sentar sin pedir.
    await opciones.click();
    const hoja = page.getByRole('dialog', { name: /Opciones de Mesa 2/ });
    await hoja.getByRole('button', { name: 'Una persona más' }).click();
    await hoja.getByRole('button', { name: 'Sentar sin pedir' }).click();
    const turno = async () => (await db.from('table_sessions').select('party_size, allergies')
      .eq('restaurant_id', restaurantId).eq('table_number', 2).is('closed_at', null).maybeSingle()).data;
    await expect.poll(async () => (await turno())?.party_size, { timeout: 30_000 }).toBe(3);

    // La alergia queda en la mesa sentada (y sale en cada comanda).
    await opciones.click();
    await hoja.getByPlaceholder('Ej. maní, mariscos').fill('maní');
    await hoja.getByPlaceholder('Ej. maní, mariscos').blur();
    await expect.poll(async () => (await turno())?.allergies, { timeout: 30_000 }).toBe('maní');
    await page.keyboard.press('Escape');

    // Dos rondas: cada una pasa por «Revisar pedido» antes de ir a cocina.
    for (const ronda of [1, 2]) {
      // Al enviar se vuelve al salón con la mesa abierta: la segunda sale de ahí.
      if (ronda === 2) await page.getByRole('button', { name: 'Agregar platillos', exact: true }).click();
      await page.getByRole('button', { name: new RegExp(`^Puesto \\d+ · ${productName}$`) }).click();
      await page.getByRole('button', { name: /^Revisar pedido · 1/ }).click();
      const revisar = page.getByRole('dialog', { name: /^Revisar el pedido/ });
      await revisar.getByRole('button', { name: /^Enviar a cocina · Mesa 2/ }).click();
      // La hoja se va con animación: hasta que no se cierra, su botón sigue ahí.
      await expect(revisar).toHaveCount(0);
      await expect.poll(async () => (await db.from('orders').select('id', { count: 'exact', head: true })
        .eq('restaurant_id', restaurantId).eq('table_number', 2)).count, { timeout: 30_000 }).toBe(ronda);
    }
  });
});
