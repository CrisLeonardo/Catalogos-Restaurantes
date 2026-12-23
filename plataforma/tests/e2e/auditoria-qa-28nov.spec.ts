/**
 * Auditoría QA/UX del 28-nov-2026 — las pruebas que pide su §5.
 *
 *  · P0-01: tocar «Por zonas» y salir sin guardar no cambia la entrega.
 *  · P0-04: una llamada desde el QR cuenta en Mesas y el cliente solo ve
 *    «Ya viene» cuando alguien la atiende.
 *  · P0-05: ninguna pantalla del panel dice «sin comprobar».
 *  · SEC-03: en DELIVERY con zona de Q15, el envío lo pone el servidor
 *    aunque el carrito no lo traiga.
 *
 * Cada corrida crea su restaurante en Supabase LOCAL y lo borra al terminar.
 */
import { test, expect, type BrowserContext } from '@playwright/test';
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
let productName = '';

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

test.describe('Auditoría 28-nov', () => {
  test.setTimeout(300_000);

  test.beforeAll(async () => {
    slug = `aud28-${suffix}`;
    const r = await db.from('restaurants').insert({
      name: `AUD 28 ${suffix}`, slug, status: 'active', plan_actual: 'PREMIUM', onboarding_done: true,
      modules: { orders: true, llamada_mesero: true },
      // Por distancia: 3 km desde el centro de la Ciudad de Guatemala.
      location_lat: 14.64072, location_lng: -90.51327, delivery_radius_km: 3,
      reparto_confirmado_en: new Date().toISOString(),
    }).select('id').single();
    if (r.error) throw r.error;
    restaurantId = r.data!.id as string;
    const theme = await db.from('restaurant_themes').insert({
      restaurant_id: restaurantId, brand_name: `AUD 28 ${suffix}`,
      config: { orderTypes: ['dine_in', 'pickup', 'delivery'], dineInTableCount: 6 },
    });
    if (theme.error) throw theme.error;
    const cat = await db.from('categories').insert({ restaurant_id: restaurantId, name: 'Platos', sort_order: 0, is_active: true }).select('id').single();
    if (cat.error) throw cat.error;
    productName = `Plato AUD ${suffix}`;
    const prod = await db.from('products').insert({ restaurant_id: restaurantId, category_id: cat.data!.id, name: productName, price: 40, is_active: true });
    if (prod.error) throw prod.error;

    ownerEmail = `aud28-${suffix}@test.local`;
    const u = await db.auth.admin.createUser({ email: ownerEmail, email_confirm: true });
    if (u.error) throw u.error;
    ownerId = u.data.user!.id;
    const prof = await db.from('profiles').upsert({ id: ownerId, role: 'RESTAURANT_OWNER', restaurant_id: restaurantId, full_name: 'Dueño AUD 28' });
    if (prof.error) throw prof.error;
    const member = await db.from('restaurant_members').insert({ user_id: ownerId, restaurant_id: restaurantId, role: 'OWNER', status: 'active' });
    if (member.error) throw member.error;
  });

  test.afterAll(async () => {
    if (restaurantId) await db.from('restaurants').delete().eq('id', restaurantId);
    if (ownerId) await db.auth.admin.deleteUser(ownerId);
  });

  test('P0-01 · mirar «Por zonas» y salir sin guardar no toca la entrega', async ({ page, context }) => {
    await login(context, ownerEmail);
    const zonas = page.getByRole('radio', { name: 'Por zonas' });
    await expect(async () => {
      await page.goto(`${origin}/panel/${slug}/ajustes/entrega`, { waitUntil: 'domcontentloaded' });
      await expect(zonas.first()).toBeVisible({ timeout: 20_000 });
    }).toPass({ timeout: 120_000 });
    await zonas.first().click();
    await expect(page.getByText('Agrega al menos una zona para guardar')).toBeVisible();
    // «Guardar zonas» apagado: «Por zonas» sin zonas no se guarda.
    await expect(page.getByRole('button', { name: 'Guardar zonas' })).toBeDisabled();

    // Salir sin guardar (el diálogo de «¿Salir sin guardar?» no aplica a goto).
    page.on('dialog', (d) => d.accept());
    await page.goto(`${origin}/panel/${slug}/ajustes`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Hasta 3 km').first()).toBeVisible({ timeout: 60_000 });

    const { data } = await db.from('restaurants').select('delivery_radius_km').eq('id', restaurantId).single();
    expect(Number(data?.delivery_radius_km)).toBe(3);
  });

  test('P0-04 · la llamada del QR cuenta en Mesas y «Ya viene» llega al atenderla', async ({ browser }) => {
    const cliente = await browser.newPage();
    await expect(async () => {
      await cliente.goto(`${origin}/m/${slug}/4`, { waitUntil: 'domcontentloaded' });
      await expect(cliente.getByRole('button', { name: /Llamar al mesero · mesa 4/ }).last()).toBeVisible({ timeout: 20_000 });
    }).toPass({ timeout: 120_000 });
    await cliente.getByRole('button', { name: /Llamar al mesero · mesa 4/ }).last().click();
    await cliente.getByText('Necesito algo').click();
    // Avisado, todavía no «Ya viene».
    await expect(cliente.getByRole('button', { name: /Avisamos al mesero/ }).last()).toBeVisible({ timeout: 30_000 });
    await expect(cliente.getByText('Ya viene')).toHaveCount(0);

    const owner = await browser.newContext();
    await login(owner, ownerEmail);
    const panel = await owner.newPage();
    await expect(async () => {
      await panel.goto(`${origin}/panel/${slug}/mesas`, { waitUntil: 'domcontentloaded' });
      await expect(panel.getByRole('button', { name: /^Mesa 4\b.*[Tt]e llama/ }).first()).toBeVisible({ timeout: 20_000 });
    }).toPass({ timeout: 120_000 });
    await panel.getByRole('button', { name: /^Ya voy/ }).first().click();

    await expect(cliente.getByRole('button', { name: /ya viene/i }).last()).toBeVisible({ timeout: 30_000 });
    const { count } = await db.from('waiter_calls').select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId).is('resolved_at', null);
    expect(count).toBe(0);
    await owner.close();
    await cliente.close();
  });

  test('P0-05 · el panel no enseña «sin comprobar»', async ({ page, context }) => {
    await login(context, ownerEmail);
    for (const ruta of ['/suscripcion', '/modulos', '']) {
      await expect(async () => {
        await page.goto(`${origin}/panel/${slug}${ruta}`, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main, [role="main"], body').first()).toBeVisible({ timeout: 20_000 });
      }).toPass({ timeout: 120_000 });
      await page.waitForLoadState('networkidle').catch(() => {});
      expect(await page.content()).not.toMatch(/sin comprobar/i);
    }
  });

  test('SEC-03 · a domicilio, el envío de la zona lo pone el servidor', async ({ page }) => {
    // Por zonas: una zona de Q15 (y sin radio, para no pedir el mapa).
    await db.from('restaurants').update({ delivery_radius_km: null }).eq('id', restaurantId);
    const zona = await db.from('delivery_zones').insert({ restaurant_id: restaurantId, nombre: 'Zona 10', tarifa: 15, sort_order: 0 });
    if (zona.error) throw zona.error;

    await page.goto(`http://${slug}.${rootDomain}/`);
    const verMenu = page.getByRole('button', { name: 'Ver el menú' });
    if (await verMenu.isVisible().catch(() => false)) await verMenu.click();
    const omitir = page.getByRole('button', { name: 'Ahora no' });
    await omitir.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {});
    if (await omitir.isVisible().catch(() => false)) await omitir.click();
    const agregar = page.getByRole('button', { name: `Agregar ${productName}` });
    const hayPedido = page.getByRole('button', { name: /^Ver carrito/ })
      .or(page.getByRole('complementary', { name: 'Tu pedido' }).getByRole('link', { name: /pagar|continuar con el pedido/i }));
    await expect(async () => {
      await agregar.click();
      await expect(hayPedido.first()).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 60_000 });

    await page.goto(`http://${slug}.${rootDomain}/checkout`);
    await page.getByRole('button', { name: 'A domicilio' }).click();
    await page.getByPlaceholder('¿Cómo te llamas?').fill('Cliente AUD');
    await page.getByPlaceholder('5xxx xxxx').fill('55557777');
    await page.getByRole('button', { name: /^Zona 10/ }).click();
    await page.getByPlaceholder('Calle, zona, referencia').fill('6a avenida 10-20, zona 10');
    await page.getByRole('button', { name: 'Exacto' }).click();
    await page.getByRole('button', { name: 'Confirmar pedido' }).click();
    await expect(page.getByText('¡Pedido enviado!')).toBeVisible({ timeout: 60_000 });

    const { data } = await db.from('orders').select('delivery_fee, subtotal, total')
      .eq('restaurant_id', restaurantId).eq('order_type', 'DELIVERY').single();
    expect(Number(data?.delivery_fee)).toBe(15);
    expect(Number(data?.total)).toBe(Number(data?.subtotal) + 15);
  });
});
