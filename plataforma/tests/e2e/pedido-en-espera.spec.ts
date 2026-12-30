/* Un pedido confirmado sin señal: la carta dice que aún no se envía, lo manda
   sola al volver la señal y no lo repite (prueba de fuego 2026-12-29). */
import { test, expect as esperar, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

try {
  for (const linea of readFileSync(join(__dirname, '..', '..', '.env.local'), 'utf8').split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(linea.trim());
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
} catch { /* usa las variables del sistema */ }

// Antes de decidir consulta al servidor si el pedido ya entró: con carga pasa de 5 s.
const expect = esperar.configure({ timeout: 20_000 });
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const raiz = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();
const sufijo = Math.random().toString(36).slice(2, 8);
const slug = `pw-espera-${sufijo}`;
let local = '';
const platillo: Record<string, string> = {};

test.beforeAll(async () => {
  const r = await db.from('restaurants').insert({ name: `Espera ${sufijo}`, slug, status: 'active', plan_actual: 'PREMIUM', modules: { orders: true }, onboarding_done: true }).select('id').single();
  if (r.error) throw r.error;
  local = r.data.id as string;
  const tema = await db.from('restaurant_themes').insert({ restaurant_id: local, brand_name: `Espera ${sufijo}`, config: { orderTypes: ['pickup'] } });
  if (tema.error) throw tema.error;
  const c = await db.from('categories').insert({ restaurant_id: local, name: 'De prueba', sort_order: 0, is_active: true }).select('id').single();
  if (c.error) throw c.error;
  for (const [name, price] of [['Sopa', 40], ['Limonada', 15]] as const) {
    const p = await db.from('products').insert({ restaurant_id: local, category_id: c.data.id, name, price, is_active: true }).select('id').single();
    if (p.error) throw p.error;
    platillo[name] = p.data.id as string;
  }
});
test.afterAll(async () => { if (local) await db.from('restaurants').delete().eq('id', local); });
test.afterEach(async () => {
  await db.from('restaurants').update({ orders_paused: false }).eq('id', local);
  await db.from('orders').delete().eq('restaurant_id', local);
});

const aviso = (page: Page) => page.locator('[data-pedido-en-espera]:visible');
async function pedidos() {
  const r = await db.from('orders').select('id, order_items(name_snapshot, quantity)').eq('restaurant_id', local);
  if (r.error) throw r.error;
  return r.data;
}

/** Abre la carta con un pedido de una sopa guardado hace esos minutos. Se
    escribe desde un archivo del mismo sitio: con la carta ya abierta, ella
    misma lo mandaba antes de recargar. */
async function volverConPedido(page: Page, minutos: number, clientId: string = crypto.randomUUID(), bolsaVacia = false) {
  await page.goto(`http://${slug}.${raiz}/robots.txt`);
  await page.evaluate(({ local, sopa, minutos, clientId, bolsaVacia }) => {
    const linea = { productId: sopa, name: 'Sopa', price: 40, quantity: 1 };
    localStorage.setItem(`cart-${local}`, JSON.stringify(bolsaVacia ? [] : [{ ...linea, lineId: sopa, image_url: null }]));
    localStorage.setItem(`order-queue-${local}`, JSON.stringify([{
      clientId, queuedAt: new Date(Date.now() - minutos * 60_000).toISOString(), total: 40,
      payload: { restaurantId: local, items: [linea], rewardLines: [], customer: { name: 'Ana', phone: '55512345', type: 'PICKUP', notes: '' }, deliveryFee: 0, paymentMethod: 'CASH', tipAccepted: false, clientId },
      snapshot: { itemsSnapshot: [{ name: 'Sopa', opts: '', qty: 1, sub: 40 }], feeSnapshot: 0, tipSnapshot: 0, totalSnapshot: 40, discountSnapshot: 0, paymentSnapshot: 'CASH', cashAmountSnapshot: 0, orderTypeSnapshot: 'PICKUP' },
    }]));
  }, { local, sopa: platillo.Sopa, minutos, clientId, bolsaVacia });
  await page.goto(`http://${slug}.${raiz}/?vista=carta`);
}

test.describe('en el teléfono', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('se confirma sin señal, la carta lo dice y sale solo una vez', async ({ page, context }) => {
    await page.goto(`http://${slug}.${raiz}/?vista=carta`);
    await page.getByRole('button', { name: /^Agregar Sopa/ }).first().click();
    await page.getByRole('button', { name: /^Ver carrito/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /pagar|pedido|continuar/i }).last().click();
    await page.getByLabel(/nombre/i).first().fill('Ana');
    await page.getByLabel(/tel[eé]fono/i).first().fill('55512345');
    await context.setOffline(true);
    await page.getByRole('button', { name: /^Confirmar/ }).click();
    await expect(page.getByRole('heading', { name: 'Aún no se envía' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

    await expect(aviso(page)).toContainText('Tu pedido aún no se envía');
    await expect(page.getByRole('button', { name: /^Ver carrito/ })).toHaveCount(0);
    await aviso(page).getByRole('button', { name: 'Ver' }).click();
    await expect(page.getByRole('heading', { name: 'Aún no se envía' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

    // Lo que agrega mientras espera es otra cosa: la bolsa vuelve a verse.
    await page.getByRole('button', { name: /^Agregar Limonada/ }).first().click();
    await expect(page.getByRole('button', { name: /^Ver carrito/ })).toBeVisible();

    await context.setOffline(false);
    await expect(aviso(page)).toContainText('Pedido enviado', { timeout: 20_000 });
    await expect(page.getByRole('button', { name: /^Ver carrito · 1 .*Q15/ })).toBeVisible();
    const hechos = await pedidos();
    expect(hechos).toHaveLength(1);
    expect(hechos[0].order_items).toEqual([{ name_snapshot: 'Sopa', quantity: 1 }]);
    expect(await page.evaluate((k) => localStorage.getItem(k), `order-queue-${local}`)).toBeNull();
  });

  test('pasada media hora pregunta: «No» no lo manda y «Enviar» sí', async ({ page }) => {
    await volverConPedido(page, 45);
    await expect(aviso(page)).toContainText('¿Todavía lo quieres?');
    expect(await pedidos()).toHaveLength(0);
    await aviso(page).getByRole('button', { name: 'No' }).click();
    await expect(aviso(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Ver carrito/ })).toBeVisible();
    expect(await pedidos()).toHaveLength(0);

    await volverConPedido(page, 45);
    await aviso(page).getByRole('button', { name: 'Enviar' }).click();
    await expect(aviso(page)).toContainText('Pedido enviado');
    expect(await pedidos()).toHaveLength(1);
  });

  test('si había entrado y solo se perdió la respuesta, no pregunta ni repite', async ({ page }) => {
    const clientId = crypto.randomUUID();
    await volverConPedido(page, 0, clientId);
    await expect(aviso(page)).toContainText('Pedido enviado');
    await volverConPedido(page, 45, clientId);
    await expect(aviso(page)).toContainText('Pedido enviado');
    expect(await pedidos()).toHaveLength(1);
  });

  test('si el local está en pausa dice por qué no salió y no insiste', async ({ page }) => {
    await db.from('restaurants').update({ orders_paused: true }).eq('id', local);
    await volverConPedido(page, 2);
    await expect(aviso(page)).toContainText('Tu pedido no se envió');
    await aviso(page).getByRole('button', { name: 'Revisar' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate((k) => localStorage.getItem(k), `order-queue-${local}`)).toBeNull();
    expect(await pedidos()).toHaveLength(0);
  });
});

test.describe('en la PC', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('va en «Tu pedido», en lugar del botón de pagar', async ({ page }) => {
    await volverConPedido(page, 45);
    const lateral = page.getByRole('complementary', { name: 'Tu pedido' });
    await expect(lateral.locator('[data-pedido-en-espera="tarde"]')).toBeVisible();
    await expect(lateral.getByRole('button', { name: 'Editar bolsa' })).toHaveCount(0);
    await lateral.getByRole('button', { name: 'Enviar' }).click();
    await expect(lateral).toContainText('Pedido enviado');
    await expect(lateral).not.toContainText('Todavía vacío');
  });

  test('se ve también si ya vació la bolsa', async ({ page }) => {
    await volverConPedido(page, 45, undefined, true);
    const lateral = page.getByRole('complementary', { name: 'Tu pedido' });
    await expect(lateral).toContainText('¿Todavía lo quieres?');
    await lateral.getByRole('button', { name: 'No' }).click();
    await expect(lateral).toContainText('Todavía vacío');
    expect(await pedidos()).toHaveLength(0);
  });
});
