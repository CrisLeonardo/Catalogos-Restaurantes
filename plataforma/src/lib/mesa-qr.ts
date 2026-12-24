/* El QR de una mesa, leído desde la carta (dueño, 2026-12-24).
   ------------------------------------------------------------
   Solo se saca el número: no se abre la dirección que diga el código.
   Vale el QR impreso de ESTE local en cualquiera de sus formas
   (`/m/<slug>/<mesa>`, `/m/<uuid>/<mesa>` y los viejos con `?mesa=`). */

export function mesaDeQr(texto: string, local: { restaurantId: string; slug?: string | null }): number | null {
  let url: URL;
  try {
    url = new URL(texto.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const slug = local.slug?.toLowerCase() ?? null;
  const propios = [local.restaurantId.toLowerCase(), slug];
  const numero = (s: string) => (/^\d{1,3}$/.test(s) && Number(s) > 0 ? Number(s) : null);

  const conMesa = url.pathname.match(/^\/m\/([^/]+)\/(\d+)\/?$/);
  if (conMesa) return propios.includes(conMesa[1].toLowerCase()) ? numero(conMesa[2]) : null;

  const mesa = url.searchParams.get('mesa');
  if (!mesa) return null;
  const ruta = url.pathname.match(/^\/m\/([^/]+)\/?$/)?.[1]?.toLowerCase();
  const esPropio = ruta ? propios.includes(ruta) : slug !== null && url.hostname.split('.')[0].toLowerCase() === slug;
  return esPropio ? numero(mesa) : null;
}
