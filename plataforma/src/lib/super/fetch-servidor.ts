import { CABECERA_SOPORTE, esEscritura, esRastro, respuestaSoloMirar } from './solo-mirar';

/* El `fetch` de los clientes de Supabase del servidor: igual que siempre,
   salvo que no deja escribir a quien entró a un panel solo a mirar, ni
   apuntar el aparato de Leogin entre los del local. */

async function modoDeSoporte(): Promise<'ver' | 'cambios' | null> {
  try {
    const { headers } = await import('next/headers');
    const [modo, quien] = ((await headers()).get(CABECERA_SOPORTE) ?? '').split('~');
    if (!quien) return null;
    // La cookie pudo quedarse de otra persona en este navegador.
    const { getStaffUser } = await import('@/lib/supabase/server');
    if ((await getStaffUser()).data.user?.id !== quien) return null;
    return modo === 'cambios' ? 'cambios' : 'ver';
  } catch {
    return null; // Fuera de una petición (tareas, pruebas) no hay a quién mirar.
  }
}

export async function fetchDelServidor(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = input instanceof Request ? input.url : String(input);
  const metodo = init?.method ?? (input instanceof Request ? input.method : 'GET');
  if (esEscritura(url, metodo)) {
    const modo = await modoDeSoporte();
    if (modo === 'ver' || (modo === 'cambios' && esRastro(url, metodo))) return respuestaSoloMirar();
  }
  return fetch(input, init);
}
