import { cache } from 'react';
import { createServiceClient } from '@/lib/supabase/service';
import type { MemberRole } from '@/lib/membership-roles';
import type { Organization, Profile, Restaurant, RestaurantTheme } from '@/types';

export type RestaurantRow = Restaurant & {
  restaurant_themes: RestaurantTheme[];
};

export type RestaurantUser = {
  id: string;
  email: string | null;
  /** Última vez que abrió sesión (Supabase Auth), para el resumen de soporte. */
  lastSignInAt?: string | null;
  role: Profile['role'];
  full_name: string | null;
  /**
   * ¿Aparece aquí por su MEMBRESÍA (migración 113) y no por
   * `profiles.restaurant_id`? Es el caso de todo dueño del modelo nuevo.
   *
   * Importa para una cosa: a esta persona se le puede reponer la contraseña
   * —que es el rescate— pero NO se le quita el acceso desde aquí. Su cuenta
   * puede ser la de un dueño con tres restaurantes, y borrar el usuario de
   * Auth desde la ficha de uno lo dejaría fuera de los tres.
   */
  viaMembership: boolean;
  /**
   * Su papel EN ESTE LOCAL, en el vocabulario de las membresías
   * (migración 113). `null` = solo cuelga de `profiles.restaurant_id`, el
   * camino viejo, y por tanto no hay fila que cambiarle ni quitarle.
   */
  memberRole: MemberRole | null;
  /** Su puesto aquí (177), para enseñar el papel exacto. */
  memberPuesto: string | null;
};

// PostgREST trata el embed restaurant_themes como UNO-A-UNO (restaurant_id es
// PK y FK a la vez), así que lo devuelve como objeto (o null), NO como array.
// Normalizamos a array para que `row.restaurant_themes[0]` funcione siempre.
function normalizeThemes(row: Record<string, unknown>): RestaurantRow {
  const rt = row.restaurant_themes;
  row.restaurant_themes = rt ? (Array.isArray(rt) ? rt : [rt]) : [];
  return row as unknown as RestaurantRow;
}

export const getRestaurantFullById = cache(
  async (id: string): Promise<RestaurantRow | null> => {
    const db = createServiceClient();
    const { data } = await db
      .from('restaurants')
      .select('*, restaurant_themes(*)')
      .eq('id', id)
      .single();
    return data ? normalizeThemes(data as Record<string, unknown>) : null;
  },
);

/**
 * Usuarios (logins) asociados a un restaurante: dueño y staff.
 * El email vive en auth.users, así que se resuelve con la Admin API
 * (service_role). El nº de usuarios por restaurante es pequeño.
 *
 * Se miran DOS sitios, y esto no es una optimización sino un arreglo:
 *
 *  · `profiles.restaurant_id` — el staff, y los dueños de antes del modelo
 *    de membresías;
 *  · `restaurant_members` (migración 113) — **todo dueño del modelo nuevo**.
 *    Desde que `signup.ts` crea el perfil con `restaurant_id: null` y el
 *    alta de restaurante no lo toca a propósito, mirar solo la primera
 *    columna dejaba esta pantalla SIN el dueño: quien más falta hace aquí,
 *    porque esta es la última salida cuando olvida su contraseña, no tiene
 *    Google y el envío de correo no está configurado. Comprobado contra la
 *    base: los restaurantes creados desde Mi cuenta salían sin dueño.
 */
export const getRestaurantUsers = cache(
  async (restaurantId: string): Promise<RestaurantUser[]> => {
    const db = createServiceClient();
    const [{ data: profiles }, { data: members }] = await Promise.all([
      db.from('profiles').select('id, role, full_name').eq('restaurant_id', restaurantId),
      db.from('restaurant_members').select('user_id, role, puesto').eq('restaurant_id', restaurantId).eq('status', 'active'),
    ]);

    // Su papel aquí según la membresía. Es lo que decide qué se le puede
    // cambiar y qué se le puede quitar: sin fila, no hay nada que tocar.
    const rolDeMembresia = new Map<string, MemberRole>(
      (members ?? []).map((m) => [m.user_id as string, m.role as MemberRole]),
    );

    const puestoDe = new Map<string, string | null>(
      (members ?? []).map((m) => [m.user_id as string, (m.puesto as string | null) ?? null]),
    );

    const porPerfil = new Set((profiles ?? []).map((p) => p.id as string));
    // Solo los que NO salían ya por su perfil: quien está en los dos sitios
    // se cuenta una vez, y como lo que es (no "por membresía").
    const soloMembresia = (members ?? [])
      .map((m) => m.user_id as string)
      .filter((id) => !porPerfil.has(id));

    if (!porPerfil.size && !soloMembresia.length) return [];

    const { data: extra } = soloMembresia.length
      ? await db.from('profiles').select('id, role, full_name').in('id', soloMembresia)
      : { data: [] as { id: unknown; role: unknown; full_name: unknown }[] };

    const filas = [
      ...(profiles ?? []).map((p) => ({ p, viaMembership: false })),
      ...(extra ?? []).map((p) => ({ p, viaMembership: true })),
    ];

    const users = await Promise.all(
      filas.map(async ({ p, viaMembership }) => {
        const { data } = await db.auth.admin.getUserById(p.id as string);
        return {
          id: p.id as string,
          email: data.user?.email ?? null,
          lastSignInAt: data.user?.last_sign_in_at ?? null,
          role: p.role as Profile['role'],
          full_name: (p.full_name as string | null) ?? null,
          viaMembership,
          memberRole: rolDeMembresia.get(p.id as string) ?? null,
          memberPuesto: puestoDe.get(p.id as string) ?? null,
        };
      }),
    );

    // Dueños primero, luego staff; cada grupo por email.
    return users.sort((a, b) => {
      if (a.role !== b.role) return a.role === 'RESTAURANT_OWNER' ? -1 : 1;
      return (a.email ?? '').localeCompare(b.email ?? '');
    });
  },
);

/* ── Grupos / organizaciones (Fase E) ──────────────────────── */

export type OrgGroupOwner = { id: string; email: string | null; full_name: string | null };

export const getOrganizationDetail = cache(
  async (orgId: string): Promise<{
    org: Organization | null;
    branches: Restaurant[];
    available: Restaurant[];   // restaurantes sin grupo (asignables)
    owners: OrgGroupOwner[];
  }> => {
    const db = createServiceClient();
    const { data: org } = await db.from('organizations').select('*').eq('id', orgId).single();
    if (!org) return { org: null, branches: [], available: [], owners: [] };

    const [{ data: branches }, { data: available }, { data: ownerProfiles }] = await Promise.all([
      db.from('restaurants').select('*').eq('organization_id', orgId).order('name'),
      db.from('restaurants').select('*').is('organization_id', null).order('name'),
      db.from('profiles').select('id, full_name').eq('organization_id', orgId),
    ]);

    /* Los dueños del grupo salían SOLO de `profiles.organization_id`, y esa
       columna es la marca del grupo, no el acceso: quien administra los
       locales por membresía —un socio, el gerente al que invitaron— no
       aparecía aquí aunque entrara a los cinco. Se juntan las dos vías, igual
       que hace `getRestaurantUsers` con las personas de un local. */
    const idsSucursales = (branches ?? []).map((b) => b.id as string);
    const { data: dueñosPorMembresia } = idsSucursales.length
      ? await db
          .from('restaurant_members')
          .select('user_id')
          .in('restaurant_id', idsSucursales)
          .eq('role', 'OWNER')
          .eq('status', 'active')
      : { data: [] as { user_id: unknown }[] };

    const ids = new Set<string>((ownerProfiles ?? []).map((p) => p.id as string));
    for (const m of dueñosPorMembresia ?? []) ids.add(m.user_id as string);

    const nombrePorId = new Map<string, string | null>(
      (ownerProfiles ?? []).map((p) => [p.id as string, (p.full_name as string | null) ?? null]),
    );
    const faltanNombre = [...ids].filter((id) => !nombrePorId.has(id));
    if (faltanNombre.length) {
      const { data: extra } = await db.from('profiles').select('id, full_name').in('id', faltanNombre);
      for (const p of extra ?? []) nombrePorId.set(p.id as string, (p.full_name as string | null) ?? null);
    }

    const owners = await Promise.all(
      [...ids].map(async (id) => {
        const { data } = await db.auth.admin.getUserById(id);
        return { id, email: data.user?.email ?? null, full_name: nombrePorId.get(id) ?? null };
      }),
    );

    return {
      org: org as Organization,
      branches: (branches ?? []) as Restaurant[],
      available: (available ?? []) as Restaurant[],
      owners,
    };
  },
);

/* ── Serie diaria global de la plataforma (30 días) ─────────── */

/* ── Visitas por restaurante (Super Admin) ─────────────────── */

/* ── Métricas a fondo de UN restaurante (Super Admin) ──────── */
