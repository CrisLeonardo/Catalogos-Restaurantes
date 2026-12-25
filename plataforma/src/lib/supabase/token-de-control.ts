/* El pase corto de Leogin Control para el navegador (dura lo que el token de
   Supabase, una hora como mucho). La sesión entera se queda en su cookie, que
   ningún código de la página puede leer: ver lib/super/control-host.ts. */

let guardado: { token: string; vence: number } | null = null;
let pidiendo: Promise<string | null> | null = null;

async function pedir(): Promise<string | null> {
  try {
    const r = await fetch('/api/super/token', { cache: 'no-store' });
    if (!r.ok) return null;
    guardado = (await r.json()) as { token: string; vence: number };
    return guardado.token;
  } catch {
    return null;
  } finally {
    pidiendo = null;
  }
}

export async function tokenDeControl(): Promise<string | null> {
  if (guardado && guardado.vence - Date.now() > 60_000) return guardado.token;
  return (pidiendo ??= pedir());
}
