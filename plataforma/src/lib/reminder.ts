/** El teléfono, o null si no hay: un pedido del mostrador o de una mesa no lo
 *  pide y se guarda «00000000», que no es de nadie. */
export function telefonoReal(phone: string | null | undefined): string | null {
  return phone && /[1-9]/.test(phone) ? phone : null;
}

/** Normaliza un teléfono a dígitos para wa.me; agrega 502 (GT) si vienen 8 dígitos pelones. */
export function waDigits(phone: string | null | undefined): string | null {
  if (!phone || !telefonoReal(phone)) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  return digits.length === 8 ? `502${digits}` : digits;
}
