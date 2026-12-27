import { describe, expect, it } from 'vitest';
import { codigoDePersona, mensajeDeAcceso, personaDelCodigo, primerNombre, trabajaEnAparato } from './personal-acceso';
import { permisosDePuesto } from './permisos-trabajo';
import { esPinObvio, isValidPin, newPin } from './staff-pin-crypto';

const CARLOS = { id: '6909289b-900e-4985-af40-dfa60cde50b2' };
const LUCIA = { id: '15fe3b20-262e-4404-80ae-4ea58d40ae0a' };

describe('el PIN lo crea el sistema', () => {
  it('siempre sale válido y nunca de los que se prueban primero', () => {
    for (let i = 0; i < 3000; i++) {
      const pin = newPin();
      expect(isValidPin(pin)).toBe(true);
      expect(esPinObvio(pin)).toBe(false);
    }
  });

  it('reconoce los obvios y deja los demás', () => {
    for (const pin of ['0000', '7777', '1234', '6789', '4321', '9876']) expect(esPinObvio(pin)).toBe(true);
    for (const pin of ['1235', '0071', '8901', '4827']) expect(esPinObvio(pin)).toBe(false);
  });
});

describe('el enlace que ya sabe quién es', () => {
  it('encuentra a su dueño', () => {
    expect(personaDelCodigo([LUCIA, CARLOS], codigoDePersona(CARLOS.id))).toBe(CARLOS);
  });

  it('no encuentra a quien ya no está, ni con basura', () => {
    expect(personaDelCodigo([LUCIA], codigoDePersona(CARLOS.id))).toBeNull();
    for (const malo of [null, undefined, '', '6909', '%', 'zzzzzzzzzz', CARLOS.id]) {
      expect(personaDelCodigo([LUCIA, CARLOS], malo)).toBeNull();
    }
  });

  it('ante dos iguales no adivina', () => {
    const otro = { id: `${CARLOS.id.slice(0, -1)}0` };
    expect(personaDelCodigo([CARLOS, otro], codigoDePersona(CARLOS.id))).toBeNull();
  });
});

describe('el mensaje', () => {
  it('lleva el enlace y el PIN', () => {
    const m = mensajeDeAcceso({ nombre: 'Carlos Méndez', local: 'Rincón 502', pin: '4827', enlace: 'https://ejemplo.test/entrar' });
    expect(m).toContain('Hola, Carlos.');
    expect(m).toContain('https://ejemplo.test/entrar');
    expect(m).toContain('4827');
  });

  it('si el PIN solo vale en el local, no promete el teléfono', () => {
    const m = mensajeDeAcceso({ nombre: null, local: 'Rincón 502', pin: '4827', enlace: null });
    expect(m).toContain('En la tablet del local');
    expect(m).not.toContain('enlace');
    expect(m.startsWith('Hola. ')).toBe(true);
  });

  it('el primer nombre, aunque falte', () => {
    expect(primerNombre('  Ana  Lucía Pérez')).toBe('Ana');
    expect(primerNombre(null)).toBe('');
  });
});

describe('quién sale primero en cada aparato', () => {
  const con = (puesto: 'mesero' | 'cocina' | 'caja' | 'encargado' | 'reparto') => ({ puesto, permisos: permisosDePuesto(puesto) });

  it('en Cocina, los de cocina y el encargado', () => {
    expect(trabajaEnAparato('cocina', con('cocina'))).toBe(true);
    expect(trabajaEnAparato('cocina', con('encargado'))).toBe(true);
    expect(trabajaEnAparato('cocina', con('mesero'))).toBe(false);
    expect(trabajaEnAparato('cocina', con('reparto'))).toBe(false);
  });

  it('el mesero no sale primero en Caja aunque pueda cobrar', () => {
    expect(trabajaEnAparato('caja', con('mesero'))).toBe(false);
    expect(trabajaEnAparato('caja', con('caja'))).toBe(true);
  });

  it('a medida, manda lo que puede hacer', () => {
    expect(trabajaEnAparato('caja', { puesto: null, permisos: ['caja.cobrar', 'reparto'] })).toBe(true);
    expect(trabajaEnAparato('mesero', { puesto: null, permisos: ['caja.cobrar', 'reparto'] })).toBe(false);
  });

  it('sin uso, o sin lista de permisos, sale todo el mundo', () => {
    expect(trabajaEnAparato(null, con('reparto'))).toBe(true);
    expect(trabajaEnAparato('cocina', { puesto: null, permisos: null })).toBe(true);
  });
});
