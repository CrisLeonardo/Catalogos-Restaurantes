/* El latido de la sesión va por una ruta y no por una Server Action
   (auditoría 12-dic, P0-3): ver app/api/sesion/latido/route.ts. */
export function enviarLatido(tipo?: 'operador' | 'cocina'): void {
  if (typeof fetch === 'undefined') return;
  // Sin red no hay nada que marcar: el siguiente toque lo intenta otra vez.
  void fetch(`/api/sesion/latido${tipo ? `?tipo=${tipo}` : ''}`, {
    method: 'POST', credentials: 'same-origin', keepalive: true, cache: 'no-store',
  }).catch(() => {});
}
