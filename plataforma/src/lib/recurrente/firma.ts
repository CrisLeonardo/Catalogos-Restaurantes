import crypto from 'node:crypto';

/* ============================================================
   FIRMA DE LOS AVISOS DE RECURRENTE (Svix)
   ------------------------------------------------------------
   El aviso llega a una dirección pública: la firma es lo único que lo
   distingue de cualquiera que la descubra. HMAC-SHA256 sobre
   «id.fecha.cuerpo» con el cuerpo CRUDO, comparado en tiempo constante.
   ============================================================ */

/** Un aviso más viejo o más adelantado que esto se rechaza (repetición). */
const TOLERANCIA_SEGUNDOS = 5 * 60;

export function firmaValida(
  cuerpo: string,
  cabeceras: { get(nombre: string): string | null },
  secreto: string,
  ahora: number = Date.now(),
): boolean {
  const id = cabeceras.get('svix-id');
  const fecha = cabeceras.get('svix-timestamp');
  const firmas = cabeceras.get('svix-signature');
  if (!id || !fecha || !firmas || !/^\d{1,12}$/.test(fecha)) return false;
  if (Math.abs(ahora / 1000 - Number(fecha)) > TOLERANCIA_SEGUNDOS) return false;

  const llave = Buffer.from(secreto.trim().replace(/^whsec_/, ''), 'base64');
  if (llave.length === 0) return false;
  const esperada = crypto.createHmac('sha256', llave).update(`${id}.${fecha}.${cuerpo}`).digest();

  // Pueden venir varias («v1,… v1,…») mientras se cambia el secreto.
  return firmas.split(' ').some((parte) => {
    const [version, valor] = parte.split(',');
    if (version !== 'v1' || !valor) return false;
    const recibida = Buffer.from(valor, 'base64');
    return recibida.length === esperada.length && crypto.timingSafeEqual(recibida, esperada);
  });
}
