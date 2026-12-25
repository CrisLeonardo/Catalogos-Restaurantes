import { defineConfig, devices } from '@playwright/test';

/**
 * Fase 0 de PLAN_CORRECCION_PREVENTA.md: pruebas E2E reales con Playwright.
 * En local reutiliza `npm run dev` si ya está corriendo; en CI levanta el build
 * de producción (`npm run start`) que acaba de compilarse con el Supabase local
 * para evitar la compilación en frío de cada pantalla y ejecuta archivos en
 * paralelo con 2 workers.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: {
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: process.env.CI ? 'npm run start' : 'npm run dev',
    // E2E_ORIGIN: otro puerto, si Windows tiene reservado el 3000.
    url: process.env.E2E_ORIGIN ?? 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
