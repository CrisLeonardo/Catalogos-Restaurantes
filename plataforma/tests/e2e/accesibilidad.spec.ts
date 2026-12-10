/**
 * Accesibilidad con axe (auditoría QA/UX 28-nov, A11Y-01 y §5.7): la portada,
 * /planes, la carta, el checkout y Pedidos del panel no deben tener
 * violaciones «serious» ni «critical» de WCAG 2.x A/AA.
 *
 * Crea su propio restaurante de prueba (service role, como pedidos.spec.ts)
 * y lo borra al terminar. Cada violación se lista con la regla y el primer
 * selector, para que el fallo diga qué arreglar.
 */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function loadEnvLocal() {
  try {
    const raw = readFileSync(join(__dirname, '..', '..', '.env.local'), 'utf8');
    for (const line of raw.split('\n')) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq === -1) continue;
      const k = t.slice(0, eq).trim();
      if (!(k in process.env)) process.env[k] = t.slice(eq + 1).trim();
    }
  } catch { /* usa variables del sistema */ }
}
loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();
const admin: SupabaseClient = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
void anonKey;

const SUFFIX = Math.random().toString(36).slice(2, 8);
const PASSWORD = 'PlaywrightAxe12345!';
const raiz = (path = '/') => `http://${rootDomain}${path}`;
const carta = (slug: string, path = '/') => `http://${slug}.${rootDomain}${path}`;

let rid = '';
let slug = '';
let ownerId = '';
let ownerEmail = '';
let productName = '';

async function revisar(page: Page, donde: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const graves = r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}, ${v.nodes.length}×): ${v.nodes[0]?.target.join(' ')}`);
  expect(graves, `Violaciones graves en ${donde}`).toEqual([]);
}

test.describe('Accesibilidad (axe)', () => {
  test.beforeAll(async () => {
    slug = `pw-axe-${SUFFIX}`;
    const { data: r, error } = await admin.from('restaurants')
      .insert({ name: `Axe ${SUFFIX}`, slug, status: 'active', plan_actual: 'ESTANDAR', modules: { orders: true },
        reparto_confirmado_en: new Date().toISOString() })
      .select('id').single();
    if (error || !r) throw new Error(`crear restaurante: ${error?.message}`);
    rid = r.id as string;
    await admin.from('restaurant_themes').insert({ restaurant_id: rid, brand_name: `Axe ${SUFFIX}`,
      config: { orderTypes: ['dine_in', 'pickup', 'delivery'] } });
    const { data: cat } = await admin.from('categories')
      .insert({ restaurant_id: rid, name: 'Platos fuertes', sort_order: 0, is_active: true }).select('id').single();
    productName = `Pepián de prueba ${SUFFIX}`;
    await admin.from('products').insert({ restaurant_id: rid, category_id: cat!.id, name: productName, price: 45, is_active: true });
    ownerEmail = `owner-axe-${SUFFIX}@test.local`;
    const { data: u, error: uErr } = await admin.auth.admin.createUser({ email: ownerEmail, password: PASSWORD, email_confirm: true });
    if (uErr || !u.user) throw new Error(`crear dueño: ${uErr?.message}`);
    ownerId = u.user.id;
    await admin.from('profiles').upsert({ id: ownerId, restaurant_id: rid, role: 'RESTAURANT_OWNER', full_name: 'Dueño Axe' });
    await admin.from('restaurant_members').upsert({ user_id: ownerId, restaurant_id: rid, role: 'OWNER', status: 'active' },
      { onConflict: 'user_id,restaurant_id' });
  });

  test.afterAll(async () => {
    try { await admin.from('restaurants').delete().eq('id', rid); } catch { /* ya no existe */ }
    try { await admin.auth.admin.deleteUser(ownerId); } catch { /* ya no existe */ }
  });

  test.beforeEach(async ({ page }) => {
    // Sin el tour de bienvenida encima del panel.
    await page.addInitScript(() => {
      try { localStorage.setItem('leogin_tour_completed', 'true'); } catch { /* sin almacenamiento */ }
    });
    // Con `next start` el motor de animaciones hidrata al instante y deja con
    // `opacity: 0` las secciones bajo el pliegue hasta hacer scroll, lo que
    // hace que axe reporte falsos fallos de contraste. En modo reducido todo
    // queda en su estado final visible para auditar el contraste real.
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('portada, /planes, /descargas y /terminos', async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto(raiz('/'));
    await revisar(page, 'la portada');
    await page.goto(raiz('/planes'));
    await revisar(page, '/planes');
    await page.goto(raiz('/descargas'));
    await revisar(page, '/descargas');
    await page.goto(raiz('/terminos'));
    await revisar(page, '/terminos');
  });

  test('carta y checkout', async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto(carta(slug));
    const verMenu = page.getByRole('button', { name: 'Ver el menú' });
    if (await verMenu.isVisible().catch(() => false)) await verMenu.click();
    const ahoraNo = page.getByRole('button', { name: 'Ahora no' });
    await ahoraNo.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {});
    if (await ahoraNo.isVisible().catch(() => false)) await ahoraNo.click();
    await revisar(page, 'la carta');

    const agregar = page.getByRole('button', { name: `Agregar ${productName}` });
    const hayPedido = page.getByRole('button', { name: /^Ver carrito/ })
      .or(page.getByRole('complementary', { name: 'Tu pedido' }).getByRole('link', { name: /pagar|continuar con el pedido/i }));
    await expect(async () => {
      await agregar.click();
      await expect(hayPedido.first()).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 60_000 });
    await page.goto(carta(slug, '/checkout'));
    await expect(page.getByRole('button', { name: 'Para llevar' })).toBeVisible({ timeout: 60_000 });
    await revisar(page, 'el checkout');
  });

  test('Pedidos del panel', async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto(raiz(`/panel/${slug}/login`));
    await page.getByLabel('Correo o usuario').fill(ownerEmail);
    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 120_000 });
    // El dueño cae en Mi cuenta o en el panel; el panel quita `?welcome=1`
    // él solo y eso puede abortar un `goto` en ese instante: se reintenta.
    await page.waitForLoadState('load');
    await expect(async () => {
      await page.goto(raiz(`/panel/${slug}/pedidos`));
      await expect(page).toHaveURL(/\/pedidos/, { timeout: 5_000 });
    }).toPass({ timeout: 120_000 });
    await page.waitForLoadState('networkidle').catch(() => {});
    await revisar(page, 'Pedidos del panel');
  });
});
