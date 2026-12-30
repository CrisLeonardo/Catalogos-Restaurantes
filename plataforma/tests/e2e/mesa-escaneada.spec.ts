import { test, expect } from '@playwright/test';
const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000').split(',')[0].trim();

test.use({ viewport: { width: 390, height: 844 } });
test('la hora del escaneo sobrevive y cerrar una ficha no recarga', async ({ page }) => {
  let cargas = 0; page.on('load', () => { cargas++; });
  await page.goto(`http://demo.${rootDomain}/?caso=mesas&vista=carta`);
  const marca = () => page.evaluate(() => ({ t: history.state?.mesaLeidaEn, na: history.state?.__NA }));
  await expect.poll(async () => (await marca()).t).toBeTruthy();
  const a = await marca(); expect(a.na).toBe(true);
  await page.reload(); await page.waitForTimeout(1500);
  expect((await marca()).t).toBe(a.t);
  await page.getByRole('button', { name: /^Agregar Malteada/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await marca()).t).toBe(a.t);
  await page.goBack(); await expect(page.getByRole('dialog')).toBeHidden();
  await page.waitForTimeout(1500); expect(cargas).toBe(2);
  await page.evaluate(() => { localStorage.clear(); history.replaceState({ ...history.state, mesaLeidaEn: Date.now() - 3 * 3600e3 }, ''); });
  await page.reload(); await page.waitForTimeout(1500);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('qr-mesa')))).toEqual([]);
});
