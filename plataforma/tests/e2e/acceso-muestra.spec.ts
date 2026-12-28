/**
 * El acceso de una carta de muestra, de punta a punta: desde Ventas se crea,
 * con él se entra al panel, un cliente pide y el pedido aparece; al volverse
 * cliente, esa llave deja de servir. Crea sus datos y los borra.
 */
import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

try {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const match = line.trim().match(/^([A-Z_]+)=(.*)$/);
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].trim();
  }
} catch { /* CI exporta su entorno local. */ }
const api = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!api || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(api).hostname)) throw new Error('Esta prueba solo admite Supabase local.');
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const db = createClient(api, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const origin = process.env.E2E_ORIGIN ?? 'http://localhost:3000';
const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();

function totp(secret: string) {
  const bits = [...secret].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', key).update(counter).digest();
  return ((digest.readUInt32BE(digest[19] & 15) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}
function checked<T extends { data: unknown; error: { message: string } | null }>(result: T): T['data'] {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

test('de Ventas al panel de la demo: su acceso, el pedido en vivo y su fin', async ({ page, context, browser }) => {
  test.setTimeout(420_000);
  const suf = Date.now().toString(36);
  const email = `aud-demo-${suf}@local.test`;
  const dueno = `aud-dueno-${suf}@local.test`;
  const nombre = `AUD Demo ${suf}`;
  const slug = `aud-demo-${suf}`;
  const platillo = `Platillo de muestra ${suf}`;
  const { user } = checked(await db.auth.admin.createUser({ email, email_confirm: true }));
  if (!user) throw new Error('No se creó el superadmin de prueba.');
  let local: string | null = null;
  const otros: import('@playwright/test').BrowserContext[] = [];
  try {
    checked(await db.from('profiles').upsert({ id: user.id, role: 'SUPER_ADMIN', full_name: 'AUD demo' }));
    // Como las que se hicieron antes: sin marcar como muestra y sin ninguna cuenta.
    local = checked(await db.from('restaurants').insert({ name: nombre, slug, status: 'active', plan_actual: 'ESTANDAR', modules: { orders: true }, onboarding_done: true }).select('id').single())!.id as string;
    checked(await db.from('restaurant_themes').insert({ restaurant_id: local, brand_name: nombre, config: { orderTypes: ['dine_in', 'pickup'] } }));
    const categoria = checked(await db.from('categories').insert({ restaurant_id: local, name: 'De prueba', sort_order: 0, is_active: true }).select('id').single())!.id;
    checked(await db.from('products').insert({ restaurant_id: local, category_id: categoria, name: platillo, price: 42, is_active: true }));
    const prospecto = checked(await db.from('prospectos').insert({ nombre, lugar: 'Jutiapa', etapa: 'carta', muestra_id: local }).select('id').single())!.id as string;

    const link = checked(await db.auth.admin.generateLink({ type: 'magiclink', email }));
    if (!link.properties) throw new Error('No se generó el enlace de acceso.');
    const jar = new Map<string, string>();
    const session = createServerClient(api, anon, {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: async (cookies) => {
          for (const { name, value } of cookies) jar.set(name, value);
          await context.addCookies(cookies.map(({ name, value }) => ({ name, value, url: origin })));
        },
      },
    });
    checked(await session.auth.verifyOtp({ type: 'magiclink', token_hash: link.properties.hashed_token }));
    const factor = checked(await session.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AUD demo' }));
    if (!factor) throw new Error('No se inscribió la app autenticadora.');
    checked(await session.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }));

    await page.setViewportSize({ width: 390, height: 844 });
    const hoja = page.getByRole('dialog', { name: nombre });
    let entrar = '';
    let clave = '';
    await test.step('en su hoja se crea el acceso y queda a la vista', async () => {
      await page.goto(`${origin}/super/ventas?p=${prospecto}`);
      await expect(hoja.getByText('Todavía no tiene acceso a su panel.')).toBeVisible({ timeout: 90_000 });
      await hoja.getByRole('button', { name: 'Crear su acceso' }).click();
      await expect(hoja.getByText(`demo@${slug}`)).toBeVisible({ timeout: 60_000 });
      clave = checked(await db.from('accesos_de_muestra').select('clave').eq('restaurant_id', local!).single())!.clave as string;
      expect(clave).toMatch(/^[a-z]+-\d{4}$/);
      await expect(hoja.getByText(clave)).toBeVisible();
      expect(checked(await db.from('restaurants').select('es_muestra').eq('id', local!).single())).toEqual({ es_muestra: true });
      entrar = (await hoja.getByRole('link', { name: 'Entrar a su panel' }).getAttribute('href'))!;
    });

    const aparato = await browser.newContext({ viewport: { width: 390, height: 844 } });
    otros.push(aparato);
    const panel = await aparato.newPage();
    await test.step('«Entrar a su panel» llega con el usuario puesto: solo falta la contraseña', async () => {
      await panel.goto(entrar);
      await expect(panel.getByLabel('Correo o usuario')).toHaveValue('demo', { timeout: 90_000 });
      await panel.locator('input[name="password"]').fill(clave);
      await panel.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(panel).toHaveURL(new RegExp(`/panel/${slug}/pedidos`), { timeout: 90_000 });
    });

    await test.step('lo que pide el cliente aparece en su panel', async () => {
      const comensal = await browser.newContext({ viewport: { width: 390, height: 844 } });
      otros.push(comensal);
      const carta = await comensal.newPage();
      await carta.goto(`http://${slug}.${rootDomain}/`);
      const verMenu = carta.getByRole('button', { name: 'Ver el menú' });
      if (await verMenu.isVisible()) await verMenu.click();
      const agregar = carta.getByRole('button', { name: `Agregar ${platillo}` });
      await expect(async () => {
        await agregar.click();
        await expect(carta.getByRole('button', { name: /^Ver carrito/ }).first()).toBeVisible({ timeout: 3_000 });
      }).toPass({ timeout: 60_000 });
      await carta.goto(`http://${slug}.${rootDomain}/checkout`);
      await carta.getByRole('button', { name: 'Comer aquí' }).click();
      await carta.getByRole('button', { name: 'Escribe tu mesa para enviar' }).click();
      await carta.getByPlaceholder('Número de mesa').fill('3');
      await carta.getByRole('button', { name: 'Enviar a mi mesa' }).click();
      await expect(carta.getByText('¡Pedido enviado!')).toBeVisible({ timeout: 60_000 });
      await expect(async () => {
        await panel.reload();
        await expect(panel.getByText(/Mesa 3/).first()).toBeVisible({ timeout: 10_000 });
      }).toPass({ timeout: 90_000 });
    });

    await test.step('al hacerlo cliente, la contraseña de la demo deja de servir', async () => {
      checked(await db.from('prospectos').update({ etapa: 'visitado' }).eq('id', prospecto));
      await page.goto(`${origin}/super/ventas?p=${prospecto}`);
      await hoja.getByRole('button', { name: 'Empezar prueba' }).click({ timeout: 60_000 });
      const prueba = page.getByRole('dialog', { name: 'Empezar prueba' });
      await prueba.getByLabel('Correo del dueño').fill(dueno);
      await prueba.getByRole('button', { name: 'Empezar prueba' }).click();
      await expect(async () => {
        expect(checked(await db.from('accesos_de_muestra').select('restaurant_id').eq('restaurant_id', local!))).toHaveLength(0);
      }).toPass({ timeout: 60_000 });
      const publico = createClient(api, anon, { auth: { persistSession: false, autoRefreshToken: false } });
      const viejo = await publico.auth.signInWithPassword({ email: `u.${local!.replace(/-/g, '')}.demo@staff.leogin.internal`, password: clave });
      expect(viejo.error).not.toBeNull();
    });
  } finally {
    for (const c of otros) await c.close();
    checked(await db.from('prospectos').delete().eq('nombre', nombre));
    if (local) {
      const gente = checked(await db.from('restaurant_members').select('user_id').eq('restaurant_id', local)) ?? [];
      checked(await db.from('restaurants').delete().eq('id', local));
      for (const g of gente) await db.auth.admin.deleteUser(g.user_id as string);
    }
    checked(await db.auth.admin.deleteUser(user.id));
  }
});
