// Hash del PIN de operador (staff_pins). Mismo algoritmo/parámetros que el
// hub local (agente-impresion/src/staff-pin-cache.ts) debe replicar para
// poder validar el PIN sin conexión — ver PLAN_LOGIN_STAFF_PIN.md.
import crypto from 'node:crypto';
import { PIN_LENGTH } from '@/lib/staff-pin-constants';

// Reexportadas para que el servidor las siga importando de aquí; la
// definición vive en `staff-pin-constants.ts`, que sí puede entrar en un
// componente de cliente (este módulo arrastra `node:crypto` y no compila).
export { PIN_LENGTH, PIN_LOCK_AFTER_ATTEMPTS, PIN_LOCK_MS } from '@/lib/staff-pin-constants';

const SCRYPT_KEYLEN = 64;

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

/** ¿Es de los que se prueban primero? 0000, 1111, 1234, 9876… */
export function esPinObvio(pin: string): boolean {
  const d = [...pin].map(Number);
  return [0, 1, -1].some((paso) => d.every((n, i) => i === 0 || n - d[i - 1] === paso));
}

/** Un PIN al azar. Lo crea el sistema: nadie lo inventa ni repite el suyo. */
export function newPin(): string {
  for (;;) {
    const pin = String(crypto.randomInt(10 ** PIN_LENGTH)).padStart(PIN_LENGTH, '0');
    if (!esPinObvio(pin)) return pin;
  }
}

export function newPinSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function hashPin(pin: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(pin, salt, SCRYPT_KEYLEN, (err, derivedKey) => {
      if (err) reject(err); else resolve(derivedKey.toString('hex'));
    });
  });
}

export async function verifyPin(pin: string, salt: string, expectedHash: string): Promise<boolean> {
  const candidate = await hashPin(pin, salt);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
