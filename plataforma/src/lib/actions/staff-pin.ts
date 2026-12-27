'use server';

/* ============================================================
   LOGIN DE STAFF POR PIN — ver PLAN_LOGIN_STAFF_PIN.md
   verifyStaffPin no crea una identidad paralela: dispara una sesión REAL
   de Supabase Auth (generateLink + verifyOtp), así todo el panel (RLS
   incluida) sigue funcionando sin cambios. El PIN es solo el gate.
   ============================================================ */

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { logActivity } from '@/lib/activity';
import { resolveStaffDestination } from '@/lib/auth/destination';
import { writeOperatorCookie } from '@/lib/auth/operator-session';
import { writeSessionActivity } from '@/lib/auth/session-activity';
import { logPanelAccess } from '@/lib/auth/access-log';
import { getPinAccess, readDeviceId, rememberDevice } from '@/lib/auth/trusted-device';
import { ownerCtx, assertStaffOfRestaurant } from '@/lib/auth/personal';
import { recordarPersona } from '@/lib/auth/mi-telefono';
import { getEsteAparato } from '@/lib/db/aparato';
import { esPuesto, fueraDelTecho, PUESTO_LABEL, puestoQueCoincide } from '@/lib/permisos-trabajo';
import { porNombre as ordenAlfabetico, trabajaEnAparato } from '@/lib/personal-acceso';
import {
  isValidPin, newPin, newPinSalt, hashPin, verifyPin,
  PIN_LOCK_AFTER_ATTEMPTS, PIN_LOCK_MS,
} from '@/lib/staff-pin-crypto';

const UUID_RE = /^[0-9a-f-]{36}$/i;

export type StaffPinState = { error: string } | { ok: true; pin: string } | null;

/**
 * Le crea un PIN nuevo a alguien del equipo, entre como entre. El número lo
 * pone el sistema y se devuelve UNA vez: se guarda cifrado.
 */
export async function setStaffPin(prevState: StaffPinState, formData: FormData): Promise<StaffPinState> {
  const ctx = await ownerCtx(formData.get('restaurantId') as string | null);
  if (!ctx) return { error: 'No autorizado.' };

  const userId = (formData.get('userId') as string)?.trim();
  // Un PIN abre una sesión de esa cuenta: sólo para cuentas de este local.
  if (!userId || !(await assertStaffOfRestaurant(ctx, userId, { credencial: true }))) {
    return {
      error: userId && await assertStaffOfRestaurant(ctx, userId)
        ? 'Esta persona también trabaja en otro restaurante, así que su PIN no se puede cambiar desde aquí.'
        : 'No autorizado.',
    };
  }

  // Quien ve el PIN puede entrar como esa persona: un encargado sólo se lo crea
  // a quien no hace más que él, el mismo techo que al editarla.
  if (ctx.as === 'MANAGER') {
    const { data: miembro } = await ctx.db.from('restaurant_members')
      .select('permissions').eq('user_id', userId).eq('restaurant_id', ctx.restaurantId).maybeSingle();
    if (fueraDelTecho(ctx.ownPermissions ?? [], (miembro?.permissions as string[] | null) ?? []).length) {
      return { error: 'Tiene tareas que tú no tienes, así que su PIN lo crea el dueño.' };
    }
  }

  const pin = newPin();
  const salt = newPinSalt();
  const hash = await hashPin(pin, salt);

  const { error } = await ctx.db.from('staff_pins').upsert({
    profile_id: userId,
    restaurant_id: ctx.restaurantId,
    pin_hash: hash,
    pin_salt: salt,
    failed_attempts: 0,
    locked_until: null,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: 'No se pudo crear el PIN. Inténtalo de nuevo.' };

  const { data: perfil } = await ctx.db.from('profiles').select('full_name').eq('id', userId).maybeSingle();
  await logActivity({
    restaurantId: ctx.restaurantId, actorId: ctx.userId, action: 'staff',
    entity: (perfil?.full_name as string | null) ?? undefined, meta: { pin_nuevo: true },
  });
  revalidatePath('/admin/personal');
  return { ok: true, pin };
}

/** El dueño quita el PIN de alguien (ej. deja el restaurante). */
export async function clearStaffPin(formData: FormData) {
  const ctx = await ownerCtx(formData.get('restaurantId') as string | null);
  if (!ctx) return;
  const userId = (formData.get('userId') as string)?.trim();
  if (!userId || !(await assertStaffOfRestaurant(ctx, userId))) return;
  // Sólo el PIN de este local: el de otra sucursal no es asunto de éste.
  await ctx.db.from('staff_pins').delete().eq('profile_id', userId).eq('restaurant_id', ctx.restaurantId);
  revalidatePath('/admin/personal');
}

export type PinStaffMember = {
  id: string;
  full_name: string | null;
  /** «Mesero», «Caja»… Sin conexión no se sabe. */
  puesto?: string | null;
  /** ¿Trabaja en lo que hace este aparato? Los demás salen a un toque. */
  aqui?: boolean;
};

/**
 * Grilla "¿Quién eres?" (pre-login): nombre, puesto e id de quienes tienen
 * PIN activo. A diferencia de listStaff() (para el dueño ya autenticado), esto
 * es público — nunca exponer email aquí.
 *
 * Y "público" era justo el problema: cualquiera que abriera el login del
 * restaurante veía los nombres de todo el personal sin iniciar sesión. Con el
 * candado de dispositivos encendido (migración 112) la lista solo se entrega
 * a los aparatos del local. El aparato se lee de su cookie aquí dentro, no de
 * un parámetro: una acción de servidor que se fía de lo que le pasa el
 * cliente no protege nada.
 */
export async function listStaffForPin(restaurantId: string): Promise<PinStaffMember[]> {
  if (!UUID_RE.test(restaurantId)) return [];

  /* La lista de nombres solo en los aparatos del local (auditoría 26-nov,
     hallazgo 6). Con el candado apagado el PIN también sirve fuera, pero
     ahí la persona escribe su nombre: nadie ve al personal sin entrar. */
  const access = await getPinAccess(restaurantId);
  if (!access.allowed || !access.trusted) return [];

  const db = createServiceClient();
  const [{ data }, { data: miembros }, { uso }] = await Promise.all([
    db.from('staff_pins').select('profile_id, profiles(full_name, permissions)').eq('restaurant_id', restaurantId),
    db.from('restaurant_members').select('user_id, puesto, permissions').eq('restaurant_id', restaurantId),
    getEsteAparato(restaurantId),
  ]);
  const miembroDe = new Map((miembros ?? []).map((m) => [m.user_id as string, m]));

  return (data ?? []).map((r) => {
    const perfil = r.profiles as unknown as { full_name: string | null; permissions: string[] | null } | null;
    const miembro = miembroDe.get(r.profile_id as string);
    const permisos = (miembro?.permissions as string[] | null | undefined) ?? perfil?.permissions ?? null;
    const puesto = esPuesto(miembro?.puesto) ? miembro.puesto : permisos ? puestoQueCoincide(permisos) : null;
    return {
      id: r.profile_id as string,
      full_name: perfil?.full_name ?? null,
      puesto: puesto ? PUESTO_LABEL[puesto] : null,
      aqui: trabajaEnAparato(uso, { puesto, permisos }),
    };
  }).sort(ordenAlfabetico);
}

/**
 * Cómo se entra con PIN desde ESTE aparato:
 *   · 'lista'     — aparato del local: la grilla de nombres;
 *   · 'nombre'    — otro aparato con el candado apagado: escribe tu nombre;
 *   · 'bloqueado' — otro aparato con el candado encendido: con correo.
 */
export async function modoDePin(restaurantId: string): Promise<'lista' | 'nombre' | 'bloqueado'> {
  if (!UUID_RE.test(restaurantId)) return 'bloqueado';
  const access = await getPinAccess(restaurantId);
  if (!access.allowed) return 'bloqueado';
  return access.trusted ? 'lista' : 'nombre';
}

const plegar = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim();

/** El perfil con PIN de este local que se llama así: nombre completo, o el primer nombre si es único. */
async function perfilPorNombre(restaurantId: string, nombre: string): Promise<string | 'varios' | null> {
  const buscado = plegar(nombre);
  if (buscado.length < 2) return null;
  const { data } = await createServiceClient()
    .from('staff_pins').select('profile_id, profiles(full_name)').eq('restaurant_id', restaurantId);
  const filas = (data ?? []).map((r) => ({
    id: r.profile_id as string,
    nombre: plegar(((r.profiles as unknown as { full_name: string | null } | null))?.full_name ?? ''),
  })).filter((r) => r.nombre);
  const exactos = filas.filter((r) => r.nombre === buscado);
  if (exactos.length === 1) return exactos[0].id;
  if (exactos.length > 1) return 'varios';
  const primeros = filas.filter((r) => r.nombre.split(' ')[0] === buscado);
  if (primeros.length === 1) return primeros[0].id;
  return primeros.length > 1 ? 'varios' : null;
}

/**
 * `url` = entra aquí con una navegación de DOCUMENTO desde el cliente
 * (`window.location.assign`), no con el `redirect()` del servidor: mismo
 * motivo que `enterRestaurant` (lib/actions/mi-cuenta.ts).
 */
export type PinVerifyState = { error: string } | { url: string } | null;

export async function verifyStaffPin(prevState: PinVerifyState, formData: FormData): Promise<PinVerifyState> {
  const restaurantId = (formData.get('restaurantId') as string)?.trim();
  let profileId = (formData.get('profileId') as string)?.trim() ?? '';
  /* Fuera de los aparatos del local no hay lista: llega el nombre escrito. */
  const nombre = ((formData.get('nombre') as string | null) ?? '').slice(0, 80);
  const porNombre = !profileId && nombre.trim().length > 0;
  const pin = (formData.get('pin') as string) ?? '';

  if (!UUID_RE.test(restaurantId) || (!porNombre && !UUID_RE.test(profileId))) return { error: 'Solicitud inválida.' };
  if (!isValidPin(pin)) return { error: 'PIN inválido.' };

  // Anti fuerza bruta: por IP y por restaurante+persona (mismo patrón que login()).
  // Va PRIMERO, incluso antes del candado de dispositivos: es lo que acota
  // cuánto trabajo puede provocar alguien sin identificarse. Comprobar el
  // aparato antes dejaría esa consulta fuera de todo límite.
  const ip = clientIp(await headers());
  if (!(await rateLimit(`pin:${ip}`, 20, 5 * 60_000)) ||
      (!porNombre && !(await rateLimit(`pin:${restaurantId}:${profileId}`, 8, 5 * 60_000)))) {
    return { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' };
  }

  // Candado de dispositivos (migración 112). Se comprueba TAMBIÉN aquí, no
  // solo al pintar la pantalla: esconder la grilla sin cerrar la acción deja
  // la puerta abierta a quien la llame directamente. Y antes de mirar el PIN,
  // para que un aparato no autorizado no gaste intentos del contador de la
  // persona — si no, cualquiera podría dejar a un cajero bloqueado desde
  // fuera sin siquiera poder entrar.
  const access = await getPinAccess(restaurantId);
  if (!access.allowed) {
    return { error: 'Este dispositivo no está autorizado para entrar con PIN. Entra con tu correo o pídele al dueño que lo autorice.' };
  }

  if (porNombre) {
    if (!(await rateLimit(`pin:${restaurantId}:nombre:${plegar(nombre)}`, 8, 5 * 60_000))) {
      return { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' };
    }
    const encontrado = await perfilPorNombre(restaurantId, nombre);
    if (encontrado === 'varios') return { error: 'Hay más de una persona con ese nombre. Escribe tu nombre y apellido.' };
    // Mismo mensaje para nombre desconocido y PIN incorrecto: no se confirma quién trabaja aquí.
    if (!encontrado) return { error: 'Nombre o PIN incorrecto.' };
    profileId = encontrado;
  }

  const db = createServiceClient();
  const { data: row } = await db
    .from('staff_pins')
    .select('pin_hash, pin_salt, failed_attempts, locked_until')
    .eq('profile_id', profileId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle();
  if (!row) return { error: porNombre ? 'Nombre o PIN incorrecto.' : 'PIN incorrecto.' };

  if (row.locked_until && new Date(row.locked_until as string) > new Date()) {
    return { error: 'Demasiados intentos fallidos. Espera unos minutos.' };
  }

  const ok = await verifyPin(pin, row.pin_salt as string, row.pin_hash as string);
  if (!ok) {
    const attempts = (row.failed_attempts as number) + 1;
    const locked = attempts >= PIN_LOCK_AFTER_ATTEMPTS;
    await db.from('staff_pins').update({
      failed_attempts: locked ? 0 : attempts,
      locked_until: locked ? new Date(Date.now() + PIN_LOCK_MS).toISOString() : null,
    }).eq('profile_id', profileId);
    /* Que el dueño lo vea en Personal › Actividad (auditoría 28-nov, SEC-07). */
    if (locked) {
      await logActivity({ restaurantId, actorId: profileId, action: 'pin_bloqueado', meta: { intentos: PIN_LOCK_AFTER_ATTEMPTS } });
    }
    return { error: locked ? 'Demasiados intentos fallidos. Espera unos minutos.' : porNombre ? 'Nombre o PIN incorrecto.' : 'PIN incorrecto.' };
  }

  await db.from('staff_pins').update({ failed_attempts: 0, locked_until: null }).eq('profile_id', profileId);

  // El PIN identifica al perfil; confirmar que sigue siendo staff de ESTE
  // restaurante antes de abrirle sesión (pudo haber sido removido/movido).
  const { data: profile } = await db
    .from('profiles')
    .select('id, role, restaurant_id, permissions, full_name')
    .eq('id', profileId)
    .single();
  if (!profile || profile.restaurant_id !== restaurantId ||
      !['RESTAURANT_STAFF', 'RESTAURANT_WAITER'].includes(profile.role as string)) {
    return { error: 'No autorizado.' };
  }

  const { data: userData } = await db.auth.admin.getUserById(profileId);
  const email = userData.user?.email;
  if (!email) return { error: 'No se pudo iniciar sesión. Contacta al dueño.' };

  const { data: linkData, error: linkErr } = await db.auth.admin.generateLink({ type: 'magiclink', email });
  if (linkErr || !linkData?.properties?.hashed_token) return { error: 'No se pudo iniciar sesión.' };

  const supabase = await createClient();
  const { error: otpErr } = await supabase.auth.verifyOtp({
    token_hash: linkData.properties.hashed_token,
    type: 'magiclink',
  });
  if (otpErr) return { error: 'No se pudo iniciar sesión.' };

  // El PIN ya quedó validado y el perfil confirmado como staff de ESTE
  // restaurante (arriba), así que este id es de fiar. Se escribe la cookie
  // directamente en vez de pasar por touchOperatorSession(), que la deriva de
  // auth.getUser() — la sesión acaba de crearse en este mismo request.
  await writeOperatorCookie(profile.id as string);

  /* Dos clases de aparato (2026-12-27):
     · del local — ya estaba en la lista, o quien entra marcó «Es la tablet o
       la PC del local»: enseña los nombres del equipo desde ahora. Con el
       candado encendido no se puede AÑADIR ninguno por aquí: getPinAccess ya
       cortó arriba a los desconocidos;
     · su teléfono — solo recuerda quién es, para pedirle nada más el PIN. No
       entra en la lista: ahí no se ve al resto del personal. */
  const deviceId = await readDeviceId();
  const loMarcoDelLocal = !access.trusted && formData.get('delLocal') === '1';
  if (deviceId && (access.trusted || loMarcoDelLocal)) {
    const aparato = loMarcoDelLocal ? ((formData.get('aparato') as string | null) ?? '').trim().slice(0, 60) || null : null;
    await rememberDevice({ restaurantId, deviceId, label: aparato });
    if (loMarcoDelLocal) {
      await logActivity({ restaurantId, actorId: profileId, action: 'dispositivo', entity: aparato ?? undefined, meta: { nuevo: true } });
    }
  } else {
    await recordarPersona(restaurantId, profileId);
  }
  // Al final: aquí se decide cuánto tarda en volver a pedir el PIN, y depende
  // de si este aparato quedó como del local.
  await writeSessionActivity(profileId);

  await logActivity({
    restaurantId,
    actorId: profileId,
    action: 'staff_pin_login',
    entity: (profile.full_name as string | null) ?? undefined,
  });

  const headersList = await headers();
  await logPanelAccess({
    profileId: profile.id as string,
    restaurantId,
    method: 'pin',
    headers: headersList,
  });

  const tenantSlug = headersList.get('x-tenant-slug');
  const destination = await resolveStaffDestination(
    supabase,
    profile as { role: string; permissions: string[] | null; restaurant_id: string | null },
    tenantSlug,
    '?welcome=1',
  );
  return { url: destination };
}

