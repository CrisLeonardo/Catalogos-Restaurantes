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
if (!api || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(api).hostname)) throw new Error('Navegación E2E solo admite Supabase local.');
const db = createClient(api, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const origin = process.env.E2E_ORIGIN ?? 'http://localhost:3000';

/** Código de la app autenticadora de la cuenta efímera: no se omite MFA. */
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

test('el control de Leogin: navegar, buscar, entrar a mirar y anular un cobro', async ({ page, context }) => {
  test.setTimeout(420_000);
  const suf = Date.now().toString(36);
  const email = `aud-nav-${suf}@local.test`;
  const nombre = `AUD Control ${suf}`;
  const slug = `aud-control-${suf}`;
  const prospecto = `AUD Café ${suf}`;
  const { user } = checked(await db.auth.admin.createUser({ email, email_confirm: true }));
  if (!user) throw new Error('No se creó el superadmin de prueba.');
  let local: string | null = null;
  try {
    checked(await db.from('profiles').upsert({ id: user.id, role: 'SUPER_ADMIN', full_name: 'AUD navegación' }));
    local = checked(await db.from('restaurants').insert({ name: nombre, slug, status: 'active', plan_actual: 'PREMIUM', onboarding_done: true }).select('id').single())!.id as string;
    checked(await db.from('restaurant_themes').insert({ restaurant_id: local, brand_name: nombre, config: {} }));
    checked(await db.from('restaurant_billing').upsert({ restaurant_id: local, monthly_fee: 299, auto_price: false, active: true, currency: 'GTQ', billing_day: 1 }));
    const cobro = checked(await db.from('invoices').insert({ restaurant_id: local, concept: 'OTHER', description: 'AUD Cambio de diseño', amount: 125, currency: 'GTQ', status: 'PENDING', due_date: '2099-01-15' }).select('id').single())!.id as string;

    const link = checked(await db.auth.admin.generateLink({ type: 'magiclink', email }));
    if (!link.properties) throw new Error('No se generó el enlace de acceso.');
    const jar = new Map<string, string>();
    const session = createServerClient(api, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: async (cookies) => {
          for (const { name, value } of cookies) jar.set(name, value);
          await context.addCookies(cookies.map(({ name, value }) => ({ name, value, url: origin })));
        },
      },
    });
    checked(await session.auth.verifyOtp({ type: 'magiclink', token_hash: link.properties.hashed_token }));
    const factor = checked(await session.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AUD navegación' }));
    if (!factor) throw new Error('No se inscribió la app autenticadora.');
    checked(await session.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }));

    await test.step('los mismos cinco destinos en teléfono, tableta y PC', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${origin}/super`);
      const nav = page.getByRole('navigation', { name: 'Navegación de superadmin' });
      await expect(nav).toBeVisible({ timeout: 90_000 });
      await expect(nav.getByRole('link')).toHaveCount(5);
      await expect(nav.getByRole('link', { name: /^Hoy/ })).toHaveAttribute('aria-current', 'page');
      for (const destino of ['Ventas', 'Clientes', 'Cobros', 'Ajustes']) {
        const enlace = nav.getByRole('link', { name: destino, exact: true });
        await enlace.click();
        await expect(page.getByRole('heading', { level: 1, name: destino, exact: true })).toBeVisible({ timeout: 60_000 });
        await expect(enlace).toHaveAttribute('aria-current', 'page');
      }
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        for (const item of await nav.getByRole('link').all()) {
          const box = await item.boundingBox();
          if (width < 1081) expect(box!.height).toBeGreaterThanOrEqual(44);
          expect(box!.width).toBeGreaterThanOrEqual(44);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    });

    await test.step('las direcciones de antes llevan a su lugar nuevo', async () => {
      for (const [vieja, nueva] of [['/super/finanzas/comprobantes', '/super/cobros?ver=revisar'], ['/super/configuracion/soporte', '/super/ajustes/contacto'], ['/super/metricas', '/super']]) {
        const r = await context.request.get(origin + vieja, { maxRedirects: 0 });
        expect(r.headers().location, vieja).toBe(nueva);
      }
    });

    await test.step('cada parte de Ajustes abre, y lo que se cambia se puede descartar', async () => {
      await page.goto(`${origin}/super/ajustes`);
      const indice = page.getByRole('navigation', { name: 'Partes de Ajustes' });
      for (const parte of ['App y avisos', 'Bitácora', 'Reglas de cobro', 'Cómo te pagan', 'Portada de la web', 'Tu contacto', 'Estado del sistema', 'Llaves para conectar', 'Planes y precios']) {
        await indice.getByRole('link', { name: new RegExp(`^${parte}`) }).click();
        await expect(page.getByRole('heading', { level: 2, name: parte, exact: true })).toBeVisible({ timeout: 60_000 });
      }
      const mes = page.getByRole('textbox', { name: 'Estándar, al mes' });
      const antes = await mes.inputValue();
      await mes.fill('1');
      await expect(page.getByRole('button', { name: 'Guardar precios' })).toBeVisible();
      await page.getByRole('button', { name: 'Descartar' }).click();
      await expect(mes).toHaveValue(antes);
      await expect(page.getByRole('button', { name: 'Guardar precios' })).toBeHidden();
    });

    await test.step('un prospecto nuevo, su visita y cuándo toca volver', async () => {
      await page.goto(`${origin}/super/ventas`);
      await page.getByRole('button', { name: 'Prospecto', exact: true }).click();
      await page.getByLabel('Nombre', { exact: true }).fill(prospecto);
      await page.getByLabel('Pueblo o zona').fill('Jutiapa');
      await page.getByRole('button', { name: 'Guardar prospecto' }).click();
      await page.getByRole('button', { name: new RegExp(`^${prospecto}`) }).click();
      await page.getByRole('dialog', { name: prospecto }).getByRole('button', { name: 'Anotar visita' }).click();
      const hoja = page.getByRole('dialog', { name: 'Anotar visita' });
      await hoja.getByRole('button', { name: 'Mañana' }).click();
      await hoja.getByLabel('Lo que te dijo').fill('Usa cuaderno');
      await hoja.getByRole('button', { name: 'Guardar visita' }).click();
      await expect(hoja).toBeHidden({ timeout: 30_000 });
      await expect(page.getByRole('button', { name: `Empezar prueba: ${prospecto}` })).toBeVisible();
      // Desde Hoy se llega a su hoja.
      await page.goto(`${origin}/super`);
      await page.getByRole('link', { name: `Ver ${prospecto}` }).click();
      const suya = page.getByRole('dialog', { name: prospecto });
      await expect(suya.getByText('Usa cuaderno')).toBeVisible({ timeout: 60_000 });
      await suya.getByRole('button', { name: 'Cerrar' }).click();
      await expect(suya).toBeHidden();
    });

    await test.step('buscar un local lleva a su ficha', async () => {
      await page.keyboard.press('Control+k');
      const buscar = page.getByRole('dialog').getByRole('combobox');
      await buscar.fill(nombre);
      await expect(page.getByRole('option', { name: new RegExp(nombre) }).first()).toBeVisible({ timeout: 30_000 });
      await buscar.press('Enter');
      await expect(page.getByRole('heading', { level: 1, name: nombre, exact: true })).toBeVisible({ timeout: 60_000 });
    });

    await test.step('anular un cobro pide el motivo y no lo borra', async () => {
      await page.getByRole('navigation', { name: 'Partes de la ficha' }).getByRole('link', { name: 'Plan y cobro' }).click();
      const fila = page.getByRole('listitem').filter({ hasText: 'AUD Cambio de diseño' });
      await fila.getByRole('button', { name: 'Anular', exact: true }).click({ timeout: 60_000 });
      const pregunta = page.getByRole('dialog', { name: '¿Anular este cobro?' });
      await pregunta.getByLabel('Por qué').fill('Se cobró dos veces');
      await pregunta.getByRole('button', { name: 'Anular el cobro' }).click();
      await expect(pregunta).toBeHidden({ timeout: 30_000 });
      const fin = checked(await db.from('invoices').select('status').eq('id', cobro).single());
      expect(fin?.status).toBe('CANCELLED');
      await expect(page.getByText('1 cobro anulado')).toBeVisible();
    });

    await test.step('entrar al panel es solo mirar hasta que se pide cambiar', async () => {
      await page.getByRole('button', { name: 'Entrar a su panel' }).click();
      await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: 'Entrar', exact: true }).click();
      const franja = page.locator('.franja-soporte');
      await expect(franja).toContainText(`Viendo el panel de ${nombre}`, { timeout: 90_000 });
      await franja.getByRole('button', { name: 'Hacer cambios' }).click();
      await expect(franja).toContainText(`Haciendo cambios en ${nombre}`, { timeout: 60_000 });
      await franja.getByRole('button', { name: 'Salir' }).click();
      await expect(page.getByRole('heading', { level: 1, name: nombre, exact: true })).toBeVisible({ timeout: 60_000 });
      // Fuera del panel ya no hay pase: volver a entrar por la dirección pregunta de nuevo.
      await page.goto(`${origin}/panel/${slug}`);
      await expect(page.getByText(`¿Entrar al panel de ${nombre}?`)).toBeVisible({ timeout: 60_000 });
      const accesos = checked(await db.from('panel_access_log').select('id').eq('restaurant_id', local!));
      expect(accesos).toHaveLength(0);
    });

    await test.step('Leogin Control es otra puerta, con su propia sesión', async () => {
      const control = origin.replace('//localhost', '//control.localhost');
      await page.goto(`${control}/`);
      await expect(page.getByRole('heading', { name: 'Entra a tu control' })).toBeVisible({ timeout: 90_000 });
      // La del dominio público no vale aquí: se pone la suya, con su nombre.
      await context.addCookies([...jar].filter(([n]) => /auth-token(\.\d+)?$/.test(n))
        .map(([n, value]) => ({ name: n.replace(/^.*auth-token/, 'control-sesion'), value, url: control, httpOnly: true })));
      await page.goto(`${control}/`);
      await expect(page).toHaveURL(`${control}/super`);
      await expect(page.getByRole('navigation', { name: 'Navegación de superadmin' })).toBeVisible({ timeout: 60_000 });
      expect(await page.evaluate(() => document.cookie)).not.toContain('sesion=');
      const app = await page.evaluate(async () => (await fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href)).json());
      expect(app).toMatchObject({ name: 'Leogin Control', start_url: '/super' });
      await page.goto(`${control}/super/ajustes/seguridad`);
      await expect(page.getByRole('button', { name: 'Cerrar esa puerta' })).toBeVisible({ timeout: 60_000 });
    });
  } finally {
    checked(await db.from('prospectos').delete().eq('nombre', prospecto));
    if (local) checked(await db.from('restaurants').delete().eq('id', local));
    checked(await db.auth.admin.deleteUser(user.id));
  }
});
