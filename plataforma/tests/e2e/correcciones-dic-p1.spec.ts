/**
 * Correcciones de diciembre 2026, P1 (docs/planes/PLAN_CORRECCIONES_DIC_2026-12-22.md).
 * Solo lee páginas públicas: la demo no escribe en la base.
 */
import { test, expect, type Page } from '@playwright/test';

const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();
const origin = `http://${rootDomain}`;
const demo = `http://demo.${rootDomain}`;
/** Opcional: carpeta donde dejar capturas para revisarlas a ojo. */
const fotos = process.env.CAPTURAS_DIR;
const foto = async (page: Page, nombre: string) => {
  if (fotos) { await page.waitForTimeout(500); await page.screenshot({ path: `${fotos}/${nombre}.png` }); }
};

/** Insiste: el primer toque puede llegar antes de que la carta responda. */
const irAPedidos = (page: Page) => expect(async () => {
  await page.getByRole('button', { name: /^Pedidos/ }).filter({ visible: true }).first().click({ timeout: 2_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeVisible({ timeout: 1_000 });
}).toPass({ timeout: 20_000 });
const enCurso = (page: Page) => page.getByRole('button', { name: /#128/ });

async function abrirCarta(page: Page, destino: string) {
  await page.goto(destino);
  await expect(page.getByRole('button', { name: /^Agregar Malteada/ }).first()).toBeAttached({ timeout: 30_000 });
}

/** Agrega una malteada comprobando que sin sabor no se puede (D12-07). */
async function agregarMalteada(page: Page) {
  const ficha = page.getByRole('dialog');
  await expect(async () => {
    await page.getByRole('button', { name: /^Agregar Malteada/ }).first().click({ timeout: 3_000 });
    await expect(ficha.getByText('Fresa', { exact: true })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await ficha.getByRole('button', { name: /^Elige sabor/i }).click();
  await expect(ficha.getByText('Fresa', { exact: true })).toBeVisible();
  await foto(page, 'malteada-sin-sabor');
  await ficha.getByText('Fresa', { exact: true }).click();
  await ficha.getByRole('button', { name: /^Agregar.*28/ }).click();
  await expect(ficha).toBeHidden();
}

test.describe('Correcciones dic-2026 · P1', () => {
  test.setTimeout(60_000);
  test.use({ actionTimeout: 8_000 });
  test.use({ viewport: { width: 390, height: 844 } });

  for (const [caso, elegir, lugar, pago, total] of [
    ['', null, 'A domicilio', 'Efectivo al recibir', 43],
    ['', 'Para llevar', 'Para llevar', 'Efectivo al recoger', 28],
    ['?caso=mesas&vista=carta', null, 'Mesa 4', 'Al pedir la cuenta', 28],
  ] as const) {
    test(`D12-04, 05 y 07 · pedido «${lugar}» de la carta a la cocina y a Pedidos`, async ({ page }) => {
      await abrirCarta(page, `${demo}/${caso}`);
      await expect(enCurso(page)).toHaveCount(0);
      if (elegir) {
        const modos = page.getByRole('dialog', { name: 'Modalidad de pedido' });
        await expect(async () => {
          await page.getByRole('button', { name: /Cambiar/ }).first().click({ timeout: 2_000 });
          await expect(modos).toBeVisible({ timeout: 1_000 });
        }).toPass({ timeout: 20_000 });
        await modos.getByRole('button', { name: new RegExp(elegir) }).click();
      }
      await expect(page.getByRole('button', { name: new RegExp(`${lugar}.*Cambiar`) })).toBeVisible();

      await agregarMalteada(page);
      await page.getByRole('button', { name: /^Ver carrito/ }).filter({ visible: true }).first().click();
      const hoja = page.getByRole('dialog');
      await expect(hoja.getByText(/Fresa/).first()).toBeVisible();
      await foto(page, `carrito-${lugar}`);
      await hoja.getByRole('button', { name: /pedido|cocina|Pedir/i }).last().click();
      // D12-15: entrega y pago de ejemplo; solo el nombre se puede escribir.
      const prueba = page.getByRole('dialog', { name: 'Tu pedido de prueba' });
      await expect(prueba.getByText('Ejemplo', { exact: true })).toBeVisible();
      await expect(prueba.getByText(pago)).toBeVisible();
      await expect(prueba.getByText('Envío a Zona 10')).toHaveCount(total === 43 ? 1 : 0);
      await expect(prueba.locator('input, select, textarea')).toHaveCount(1);
      await foto(page, `entrega-${lugar}`);
      await page.getByRole('button', { name: 'Enviar a la cocina' }).click();

      const cocina = page.getByRole('dialog', { name: '¡Así le llegó a la cocina!' });
      await expect(cocina.getByText(lugar, { exact: true })).toBeVisible();
      await expect(cocina.getByText(/1×\s*Malteada/)).toBeVisible();
      await expect(cocina.getByText('Fresa', { exact: true })).toBeVisible();
      await expect(cocina.getByText(`Q${total}.00`, { exact: true })).toBeVisible();
      await foto(page, `cocina-${lugar}`);
      await cocina.getByRole('button', { name: 'Aceptar' }).click();
      await cocina.getByRole('button', { name: 'Seguir viendo la carta' }).click();

      await expect(enCurso(page)).toContainText('En cocina');
      await foto(page, `barra-${lugar}`);
      await irAPedidos(page);
      const pedido = page.getByRole('article', { name: 'Pedido #128' });
      await expect(pedido.getByText(new RegExp(`1 platillo · Q\\s?${total}`))).toBeVisible();
      await pedido.getByRole('button', { name: /Ver detalle/ }).click();
      await expect(pedido.getByText(/Malteada/)).toBeVisible();
      await expect(pedido.getByText('Fresa')).toBeVisible();
      await pedido.getByRole('button', { name: /Simular avance/ }).click();
      await expect(pedido.getByRole('heading', { level: 2 })).toContainText(/listo/i);
      await foto(page, `pedidos-${lugar}`);
    });
  }

  test('D12-04 · la primera visita no trae un pedido en curso', async ({ page }) => {
    await abrirCarta(page, demo);
    await irAPedidos(page);
    await expect(page.getByRole('button', { name: 'Pedir de nuevo' })).toHaveCount(2);
    await expect(page.getByRole('article', { name: /^Pedido/ })).toHaveCount(0);
    await foto(page, 'pedidos-primera-visita');
  });

  test('D12-06 · las categorías quedan completas debajo del aviso', async ({ page }) => {
    await abrirCarta(page, demo);
    for (const width of [360, 390, 430, 500]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => window.scrollTo({ top: 1400, behavior: 'instant' }));
      const medir = () => page.evaluate(() => {
        const barra = [...document.querySelectorAll<HTMLElement>('.m-nav-movil')].find((e) => getComputedStyle(e).position === 'sticky')!;
        const chip = [...barra.querySelectorAll('button')].find((b) => b.getBoundingClientRect().left >= 0)!.getBoundingClientRect();
        const tocado = document.elementFromPoint(chip.left + chip.width / 2, chip.top + 2);
        const aviso = document.querySelector('aside[aria-label="Demo de Leogin"]')?.getBoundingClientRect().bottom ?? 0;
        return { hueco: Math.round(barra.getBoundingClientRect().top - aviso), tocable: !!tocado && barra.contains(tocado) };
      });
      await expect.poll(medir, { message: `con aviso a ${width} px` }).toEqual({ hueco: 0, tocable: true });
      if (width === 500) await foto(page, 'categorias-500');
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(() => page.evaluate(() => ['.m-pc-rail', '.m-pedido-lateral'].map((sel) => Math.round(
      document.querySelector(sel)!.getBoundingClientRect().top - document.querySelector('aside[aria-label="Demo de Leogin"]')!.getBoundingClientRect().bottom,
    )))).toEqual([24, 24]);
    await foto(page, 'pc-riel');
    await page.setViewportSize({ width: 390, height: 800 });
    // Una carta real no monta el aviso: al quitarlo, la barra vuelve arriba.
    await page.evaluate(() => {
      document.querySelector('aside[aria-label="Demo de Leogin"]')!.remove();
      document.documentElement.style.removeProperty('--m-aviso');
    });
    await expect.poll(() => page.evaluate(() => Math.round(
      [...document.querySelectorAll<HTMLElement>('.m-nav-movil')].find((e) => getComputedStyle(e).position === 'sticky')!.getBoundingClientRect().top,
    ))).toBe(0);
  });

  test('D12-08 · el registro recuerda la prueba en los planes de pago', async ({ page }) => {
    for (const [plan, nombre] of [['EN_LINEA', 'Emprendedor'], ['ESTANDAR', 'Estándar'], ['PREMIUM', 'Premium'], ['BASICO', 'Gratis']]) {
      await page.goto(`${origin}/registro?plan=${plan}&caso=mesas`);
      const aviso = page.locator('.alta-plan-elegido');
      await expect(aviso).toContainText(`Plan elegido: ${nombre}`);
      if (plan === 'BASICO') await expect(aviso).not.toContainText('días gratis');
      else {
        // Con la prueba apagada en la plataforma no se promete.
        const hayPrueba = await page.getByText(/\d+ días gratis · sin tarjeta/).count() > 0;
        if (hayPrueba) await expect(aviso).toContainText(/\d+ días gratis, sin tarjeta; después Q\d+/);
        else await expect(aviso).not.toContainText('días gratis');
      }
      if (plan === 'ESTANDAR') await foto(page, 'registro');
    }
    const ayuda = page.getByRole('link', { name: 'Escríbenos por WhatsApp' });
    await expect(ayuda).toHaveAttribute('href', /wa\.me\/\d+\?text=.*registro/);
    await ayuda.scrollIntoViewIfNeeded();
    await foto(page, 'registro-pie');
  });

  test('D12-09, 10 y 11 · FEL, textos legales y sin «popular»', async ({ page }) => {
    const respuestas: string[] = [];
    for (const ruta of ['/', '/planes']) {
      await page.goto(origin + ruta);
      const pregunta = page.locator('details', { hasText: '¿Leogin emite factura electrónica (FEL)?' });
      await expect(pregunta).toHaveCount(1);
      respuestas.push((await pregunta.locator('summary ~ *').first().textContent())!.trim());
      const texto = await page.evaluate(() => document.body.textContent!);
      expect(texto.replace(/<[^>]+>/g, ''), ruta).not.toMatch(/\bpopular\b/i);
      expect(texto).toContain('Más completo');
    }
    expect(respuestas[0]).toMatch(/^No\. Leogin lleva tus pedidos/);
    expect(respuestas[1]).toBe(respuestas[0]);

    await page.goto(`${origin}/terminos`);
    const terminos = (await page.locator('main').innerText());
    expect(terminos).not.toMatch(/Básico|TODO\(/);
    expect(terminos).toMatch(/período de gracia \(\d+ días desde el vencimiento/);
    await page.goto(`${origin}/privacidad`);
    expect(await page.locator('main').innerText()).not.toMatch(/factura|TODO\(/i);
  });
});
