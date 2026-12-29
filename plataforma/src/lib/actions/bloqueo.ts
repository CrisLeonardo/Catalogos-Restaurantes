'use server';

/* Bloqueo de pantalla: desbloquear y encenderlo.
   Lo que recuerda el servidor está en lib/auth/bloqueo.ts. */

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { ownerCtx } from '@/lib/auth/personal';
import { abrirPantalla, bloqueoDe, cerrarPantalla, guardarMinutos } from '@/lib/auth/bloqueo';
import { pinDeDesbloqueo } from '@/lib/db/pin-de-desbloqueo';
import { listStaffForPin, type PinStaffMember } from '@/lib/actions/staff-pin';
import { MINUTOS_DE_BLOQUEO } from '@/lib/bloqueo-opciones';
import {
  esPinObvio, hashPin, isValidPin, newPinSalt, verifyPin,
  PIN_LOCK_AFTER_ATTEMPTS, PIN_LOCK_MS,
} from '@/lib/staff-pin-crypto';

const UUID_RE = /^[0-9a-f-]{36}$/i;

async function yo() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export type DatosDelBloqueo = {
  nombre: string;
  /** Sin PIN no hay con qué desbloquear: toca volver a entrar. */
  tienePin: boolean;
  /** «Soy otra persona»: a quién se le puede dar el aparato con su PIN. */
  gente: PinStaffMember[];
};

export async function datosDelBloqueo(restaurantId: string | null): Promise<DatosDelBloqueo | null> {
  const { user } = await yo();
  if (!user) return null;
  const db = createServiceClient();
  const [{ data: perfil }, pin, gente] = await Promise.all([
    db.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    pinDeDesbloqueo(db, user.id),
    restaurantId && UUID_RE.test(restaurantId) ? listStaffForPin(restaurantId) : Promise.resolve([]),
  ]);
  return {
    nombre: (perfil?.full_name as string | null) ?? '',
    tienePin: !!pin,
    gente: gente.filter((m) => m.id !== user.id),
  };
}

export async function desbloquear(pin: string): Promise<{ ok: true } | { error: string; sinSesion?: boolean }> {
  const { user } = await yo();
  if (!user) return { error: 'Tu sesión se cerró. Vuelve a entrar.', sinSesion: true };
  if (!isValidPin(pin)) return { error: 'PIN incorrecto.' };
  const ip = clientIp(await headers());
  if (!(await rateLimit(`desbloqueo-ip:${ip}`, 30, 5 * 60_000)) ||
      !(await rateLimit(`desbloqueo:${user.id}`, 10, 5 * 60_000))) {
    return { error: 'Demasiados intentos. Espera unos minutos.' };
  }

  const db = createServiceClient();
  const fila = await pinDeDesbloqueo(db, user.id);
  if (!fila) return { error: 'No tienes PIN. Entra otra vez con tu cuenta.' };
  if (fila.locked_until && new Date(fila.locked_until) > new Date()) {
    return { error: 'Demasiados intentos fallidos. Espera unos minutos.' };
  }

  if (!(await verifyPin(pin, fila.pin_salt, fila.pin_hash))) {
    const intentos = fila.failed_attempts + 1;
    const frenado = intentos >= PIN_LOCK_AFTER_ATTEMPTS;
    await db.from(fila.tabla).update({
      failed_attempts: frenado ? 0 : intentos,
      locked_until: frenado ? new Date(Date.now() + PIN_LOCK_MS).toISOString() : null,
    }).eq(fila.columna, user.id);
    return { error: frenado ? 'Demasiados intentos fallidos. Espera unos minutos.' : 'PIN incorrecto.' };
  }

  await db.from(fila.tabla).update({ failed_attempts: 0, locked_until: null }).eq(fila.columna, user.id);
  await abrirPantalla(user.id);
  return { ok: true };
}

export type GuardarBloqueo = { ok: true } | { error: string } | { faltaPin: true };

/** Ajustes › Bloqueo de pantalla. Vale solo para el aparato desde donde se guarda. */
export async function guardarBloqueo(datos: { restaurantId: string; minutos: number; pin?: string }): Promise<GuardarBloqueo> {
  const minutos = MINUTOS_DE_BLOQUEO.find((m) => m === datos.minutos);
  if (minutos === undefined) return { error: 'Elige uno de los tiempos.' };
  const { user } = await yo();
  if (!user) return { error: 'Tu sesión se cerró. Vuelve a entrar.' };
  // Con la pantalla bloqueada no se puede apagar el bloqueo.
  if ((await bloqueoDe(user.id)).bloqueada) return { error: 'Desbloquea la pantalla primero.' };
  const ctx = await ownerCtx(datos.restaurantId);
  if (!ctx) return { error: 'No autorizado.' };

  const actual = await pinDeDesbloqueo(ctx.db, user.id);
  if (datos.pin !== undefined) {
    if (actual?.tabla === 'staff_pins') return { error: 'Tu PIN es el mismo con el que entras: se cambia en Personal.' };
    if (!isValidPin(datos.pin)) return { error: 'El PIN son 4 números.' };
    if (esPinObvio(datos.pin)) return { error: 'Ese PIN se adivina fácil. Elige otro.' };
    const salt = newPinSalt();
    const { error } = await ctx.db.from('pins_de_bloqueo').upsert({
      user_id: user.id,
      pin_hash: await hashPin(datos.pin, salt),
      pin_salt: salt,
      failed_attempts: 0,
      locked_until: null,
      updated_at: new Date().toISOString(),
    });
    if (error) return { error: 'No se pudo guardar el PIN. Inténtalo de nuevo.' };
  } else if (minutos && !actual) {
    return { faltaPin: true };
  }

  await guardarMinutos(minutos);
  if (minutos) await abrirPantalla(user.id, minutos);
  else await cerrarPantalla();
  return { ok: true };
}
