/* ============================================================
   FORMATO DE DINERO — una sola forma de escribir un monto.
   ------------------------------------------------------------
   Nació para los cobros de la plataforma (mig. 028). La auditoría
   2026-10-02 (T-01) encontró el mismo monto escrito de tres
   maneras: `Q2,650.00` en Hoy, `Q2794.10` en Finanzas (un
   `Q${n.toFixed(2)}` sin separador de miles) y `Q1146,00` aquí
   mismo, porque esta función usaba el locale `'es'` — español
   genérico: coma decimal y sin agrupar los números de 4 cifras.
   Lo veían la Suscripción del dueño y todo el Super Admin.

   Ahora es `es-GT` (punto decimal, coma de miles), y las pantallas
   que tenían su propia copia la usan. Las que pintan con la moneda
   que configuró el restaurante (pedidos, cuenta de la mesa, Tomar
   pedidos) usan `fmtCurrency` con su `PanelCurrency` — antes eran
   cuatro copias de la misma función (REN-06).
   ============================================================ */

const LOCALE = 'es-GT';

const SYMBOLS: Record<string, string> = {
  GTQ: 'Q',
  MXN: '$',
  USD: '$',
  EUR: '€',
};

/** Símbolo de la moneda (Q, $, …); si no se conoce, el código + espacio. */
export function currencySymbol(currency = 'GTQ'): string {
  return SYMBOLS[currency] ?? `${currency} `;
}

/** "Q1,250.00" — monto con el símbolo de la moneda. `decimals = 0` para
 *  precios redondos de planes ("Q349"). */
export function fmtMoney(n: number, currency = 'GTQ', decimals = 2): string {
  const sym = currencySymbol(currency);
  const num = Number.isFinite(n) ? n : 0;
  // El signo va antes del símbolo: «−Q5.00», no «Q-5.00».
  return `${num < 0 ? '−' : ''}${sym}${Math.abs(num).toLocaleString(LOCALE, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/**
 * El monto que alguien escribió a mano; NaN si no se entiende. En Guatemala
 * el punto es decimal y la coma separa los miles («Q1,250»), pero también se
 * usa de decimal («45,50»): tres cifras tras la coma son miles, una o dos son
 * centavos. Con `replace(',', '.')` suelto, «Q1,250» se guardaba como Q1.25
 * (auditoría 2026-12-29).
 */
export function leerMonto(escrito: unknown): number {
  if (typeof escrito === 'number') return escrito;
  const t = String(escrito ?? '').replace(/\s/g, '')
    .replace(/^(-?)(?:Q|GTQ)\.?/i, '$1').replace(/(?:Q|GTQ|quetzal(?:es)?)$/i, '');
  if (!t) return NaN;
  if (/^-?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d{1,2})?$/.test(t)) return Number(t.replace(/,/g, ''));
  // «1.250,50», como en España: el punto agrupa solo si la coma lleva los centavos.
  if (/^-?[1-9]\d{0,2}(?:\.\d{3})+,\d{1,2}$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(t.replace(',', '.'));
}

/** Cómo escribe los importes un restaurante (Ajustes › Pedidos y cobro):
 *  símbolo, delante o detrás, y los separadores de su país. */
export interface PanelCurrency {
  symbol: string;
  position: 'prefix' | 'suffix';
  locale: string;
}

/** Monto con la moneda REAL del restaurante (no "Q" fijo). Si el locale
 *  guardado no es válido, cae a es-GT. `decimals = 0` para el pin del
 *  plano, donde no caben los centavos («Q412»). */
export function fmtCurrency(n: number, c: PanelCurrency, decimals = 2): string {
  const num0 = Number.isFinite(n) ? n : 0;
  const opts = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  let num: string;
  try {
    num = Math.abs(num0).toLocaleString(c.locale, opts);
  } catch {
    num = Math.abs(num0).toLocaleString(LOCALE, opts);
  }
  const signo = num0 < 0 ? '−' : '';
  return c.position === 'suffix' ? `${signo}${num}${c.symbol}` : `${signo}${c.symbol}${num}`;
}
