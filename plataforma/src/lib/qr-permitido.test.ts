import { describe, expect, it } from 'vitest';
import { qrPermitido } from './qr-permitido';

/* Auditoría 28-nov, SEC-02: /api/qr solo firma enlaces de Leogin. */
describe('qrPermitido', () => {
  it('acepta los dominios de Leogin y sus subdominios', () => {
    expect(qrPermitido('https://distleogin.com/m/rincon502/4')).toBe(true);
    expect(qrPermitido('https://rincon502.distleogin.com/')).toBe(true);
    expect(qrPermitido('https://leogin.online/x')).toBe(true);
  });
  it('rechaza cualquier otro dominio, incluso parecido', () => {
    expect(qrPermitido('https://evil.example.com/login')).toBe(false);
    expect(qrPermitido('https://distleogin.com.evil.io/')).toBe(false);
    expect(qrPermitido('https://fakedistleogin.com/')).toBe(false);
    expect(qrPermitido('nada')).toBe(false);
  });
});
