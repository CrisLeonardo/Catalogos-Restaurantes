import 'server-only';
import { cookies, headers } from 'next/headers';
import {
  COOKIE_ANCHO, COOKIE_ANCHO_SERVICIO, COOKIE_BARRA, COOKIE_PUNTERO, COOKIE_SALON_METRICA, COOKIE_SALON_VISTA, COOKIE_SERVICIO_VISTA,
  anchoPorAgente, cookieKiosk, numeroDeCookie, punteroPorAgente, teclaModPorAgente, type PreferenciasAparato,
} from '@/lib/preferencias-aparato';

/** Lee las preferencias del aparato para pintar la pantalla ya en su forma. */
export async function preferenciasDelAparato(): Promise<PreferenciasAparato> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  const medido = numeroDeCookie(c.get(COOKIE_ANCHO)?.value);
  const agente = h.get('user-agent');
  const puntero = c.get(COOKIE_PUNTERO)?.value;
  const valor = (n: string) => {
    const v = c.get(n)?.value;
    return v ? decodeURIComponent(v) : null;
  };
  return {
    ancho: medido ?? anchoPorAgente(agente, h.get('sec-ch-ua-mobile')),
    anchoServicio: c.get(COOKIE_ANCHO_SERVICIO)?.value ?? null,
    salonVista: valor(COOKIE_SALON_VISTA),
    salonMetrica: valor(COOKIE_SALON_METRICA),
    servicioVista: valor(COOKIE_SERVICIO_VISTA),
    kiosk: {
      cocina: c.get(cookieKiosk('cocina'))?.value === '1',
      mesero: c.get(cookieKiosk('mesero'))?.value === '1',
      caja: c.get(cookieKiosk('caja'))?.value === '1',
    },
    barraPlegada: c.get(COOKIE_BARRA)?.value === '1',
    punteroFino: puntero ? puntero === 'fino' : punteroPorAgente(agente, h.get('sec-ch-ua-mobile')),
    teclaMod: teclaModPorAgente(agente),
  };
}
