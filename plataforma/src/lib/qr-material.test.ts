import { describe, expect, it } from 'vitest';
import { direccionLegible, esDireccionDePrueba, nombreDeArchivo, pidenEnLinea } from './qr-material';

describe('pedir en línea', () => {
  it('pide el módulo y para llevar o a domicilio: comer en local no basta', () => {
    expect(pidenEnLinea({ pedidos: false, orderTypes: ['pickup', 'delivery'] })).toBe(false);
    expect(pidenEnLinea({ pedidos: true, orderTypes: ['dine_in'] })).toBe(false);
    expect(pidenEnLinea({ pedidos: true, orderTypes: ['pickup'] })).toBe(true);
    expect(pidenEnLinea({ pedidos: true, orderTypes: ['dine_in', 'delivery'] })).toBe(true);
  });
});

describe('destino y archivo', () => {
  it('reconoce una dirección de prueba', () => {
    expect(esDireccionDePrueba('http://localhost:3000/m/rincon502')).toBe(true);
    expect(esDireccionDePrueba('http://rincon502.localhost:3000')).toBe(true);
    expect(esDireccionDePrueba('https://distleogin.com/m/rincon502')).toBe(false);
  });

  it('la dirección se lee sin protocolo', () => {
    expect(direccionLegible('https://distleogin.com/m/rincon502/')).toBe('distleogin.com/m/rincon502');
  });

  it('el nombre del archivo va sin acentos', () => {
    expect(nombreDeArchivo('Rincón 502')).toBe('rincon-502');
  });
});
