import { describe, expect, it } from 'vitest';
import {
  anchoDelModulo, anchoEstimadoDelModulo, anchoPorAgente, numeroDeCookie, punteroPorAgente, teclaModPorAgente,
} from './preferencias-aparato';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ANDROID_TEL = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36';
const ANDROID_TAB = 'Mozilla/5.0 (Linux; Android 15; SM-X710) AppleWebKit/537.36 Chrome/131 Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Safari/605.1.15';

describe('anchoPorAgente', () => {
  it('estima teléfono, tableta o PC', () => {
    expect(anchoPorAgente(IPHONE, null)).toBe(390);
    expect(anchoPorAgente(ANDROID_TEL, null)).toBe(390);
    expect(anchoPorAgente(IPAD, null)).toBe(820);
    expect(anchoPorAgente(ANDROID_TAB, null)).toBe(820);
    expect(anchoPorAgente(WINDOWS, null)).toBe(1440);
    expect(anchoPorAgente(null, null)).toBe(1440);
  });
  it('la pista Sec-CH-UA-Mobile manda', () => {
    expect(anchoPorAgente(WINDOWS, '?1')).toBe(390);
  });
});

describe('anchoDelModulo', () => {
  it('estima sin la barra lateral por encima de 820 px (medido el 14-dic)', () => {
    expect(anchoEstimadoDelModulo(375)).toBe(375);
    expect(anchoEstimadoDelModulo(768)).toBe(768);
    expect(anchoEstimadoDelModulo(1024)).toBe(780);
    expect(anchoEstimadoDelModulo(1440)).toBe(1196);
  });
  it('usa la medida guardada solo si se tomó con la misma ventana', () => {
    expect(anchoDelModulo(1024, '1024x760')).toBe(760);
    // Guardada en el teléfono, abierta en la PC: se ignora (era el salto de 0,18).
    expect(anchoDelModulo(1024, '375x375')).toBe(780);
  });
  it('ignora cookies vacías o rotas', () => {
    expect(anchoDelModulo(1440, null)).toBe(1196);
    expect(anchoDelModulo(1440, 'basura')).toBe(1196);
    expect(anchoDelModulo(1440, '1440x0')).toBe(1196);
  });
});

describe('puntero y tecla', () => {
  it('ratón solo en PC', () => {
    expect(punteroPorAgente(WINDOWS, null)).toBe(true);
    expect(punteroPorAgente(IPAD, null)).toBe(false);
    expect(punteroPorAgente(IPHONE, null)).toBe(false);
  });
  it('⌘ en Apple, Ctrl en lo demás', () => {
    expect(teclaModPorAgente(MAC)).toBe('⌘');
    expect(teclaModPorAgente(IPAD)).toBe('⌘');
    expect(teclaModPorAgente(WINDOWS)).toBe('Ctrl');
    expect(teclaModPorAgente(null)).toBe('Ctrl');
  });
});

describe('numeroDeCookie', () => {
  it('acepta solo anchos razonables', () => {
    expect(numeroDeCookie('1024')).toBe(1024);
    expect(numeroDeCookie('0')).toBeNull();
    expect(numeroDeCookie('abc')).toBeNull();
    expect(numeroDeCookie(undefined)).toBeNull();
    expect(numeroDeCookie('99999')).toBeNull();
  });
});
