/** Normaliza un teléfono a dígitos para wa.me; agrega 502 (GT) si vienen 8 dígitos pelones. */
export function waDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  return digits.length === 8 ? `502${digits}` : digits;
}
