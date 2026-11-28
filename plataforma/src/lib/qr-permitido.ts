/* /api/qr solo firma enlaces de Leogin (auditoría 28-nov, SEC-02). */

const SIEMPRE = ['distleogin.com', 'leogin.online'];

/** ¿Es un enlace de Leogin? El dominio raíz configurado y sus subdominios. */
export function qrPermitido(url: string): boolean {
  let host: string;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return false; }
  const raices = [
    ...SIEMPRE,
    ...(process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? '').split(',').map((d) => d.trim().toLowerCase().split(':')[0]).filter(Boolean),
  ];
  return raices.some((r) => host === r || host.endsWith(`.${r}`));
}
