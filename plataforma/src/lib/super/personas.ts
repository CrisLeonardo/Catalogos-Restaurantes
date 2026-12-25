/* Cómo se dice lo de una persona en el control. */

export const ROL_EN_PALABRAS: Record<string, string> = { OWNER: 'Dueño', MANAGER: 'Gerente', STAFF: 'Personal', WAITER: 'Mesero' };

export function comoEntra(providers: string[]): string {
  const google = providers.includes('google');
  const clave = providers.includes('email');
  if (google && clave) return 'Entra con Google o contraseña';
  if (google) return 'Entra con Google';
  return clave ? 'Entra con contraseña' : 'Sin forma de entrar';
}
