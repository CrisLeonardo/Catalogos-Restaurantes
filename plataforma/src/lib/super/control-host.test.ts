import { describe, expect, it } from 'vitest';
import { cookieDeControl, esHostDeControl, hostDeLaPeticion, hostSeguro, rutaDeControl } from './control-host';

const RAICES = 'distleogin.com,leogin.online';

describe('esHostDeControl', () => {
  it('reconoce la dirección propia, con puerto o sin él', () => {
    expect(esHostDeControl('control.distleogin.com', RAICES)).toBe(true);
    expect(esHostDeControl('CONTROL.distleogin.com:443', RAICES)).toBe(true);
    expect(esHostDeControl('control.localhost:8682', 'localhost:3000')).toBe(true);
    expect(esHostDeControl('control.localhost:3000', undefined)).toBe(true);
  });

  it('no confunde un restaurante ni un dominio ajeno', () => {
    for (const host of [
      'distleogin.com', 'www.distleogin.com', 'mi-control.distleogin.com', 'control-admin.distleogin.com',
      'x.control.distleogin.com', 'control.distleogin.com.malo.com', 'control.malo.com', '', null, undefined,
    ]) expect(esHostDeControl(host, RAICES)).toBe(false);
  });
});

describe('hostDeLaPeticion', () => {
  it('prefiere la dirección que escribió el navegador a la interna', () => {
    expect(hostDeLaPeticion(new Headers({ host: 'localhost:10000', 'x-forwarded-host': 'control.distleogin.com, interno' }))).toBe('control.distleogin.com');
    expect(hostDeLaPeticion(new Headers({ host: 'control.distleogin.com' }))).toBe('control.distleogin.com');
    expect(hostDeLaPeticion(new Headers())).toBeNull();
  });
});

describe('cookieDeControl', () => {
  it('en producción ata la cookie a la dirección', () => {
    expect(cookieDeControl('sesion', hostSeguro('control.distleogin.com'))).toBe('__Host-control-sesion');
  });
  it('en local va sin prefijo: el navegador lo exige con https', () => {
    expect(cookieDeControl('sesion', hostSeguro('control.localhost:3000'))).toBe('control-sesion');
  });
});

describe('rutaDeControl', () => {
  it('abre en el control', () => {
    expect(rutaDeControl('/')).toEqual({ ir: '/super' });
    expect(rutaDeControl('/admin')).toEqual({ ir: '/super' });
    expect(rutaDeControl('/login')).toEqual({ ir: '/admin/login' });
  });
  it('atiende el control, los paneles y la puerta', () => {
    for (const r of [
      '/super', '/super/cobros', '/panel/rincon502', '/panel/rincon502/menu', '/admin/login', '/admin/dos-pasos',
      '/admin/auth/google/callback', '/admin/logout-operator', '/api/push/super', '/preview/abc', '/manifest.webmanifest',
      '/offline.html', '/robots.txt', '/img/640/foto',
    ]) expect(rutaDeControl(r), r).toBe('servir');
  });
  it('no sirve la web, las cartas ni Mi cuenta', () => {
    for (const r of ['/planes', '/registro', '/mi-cuenta', '/m/rincon502', '/admin/menu', '/admin/recuperar', '/superior', '/checkout']) {
      expect(rutaDeControl(r), r).toBe('fuera');
    }
  });
});
