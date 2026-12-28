'use server';

/* Ventas: los prospectos, sus visitas y el paso a cliente (migración 228).
   Nada de esto lo ve un restaurante. En la bitácora queda qué se hizo y con
   quién, sin copiar teléfonos ni notas. */

import { revalidatePath, updateTag } from 'next/cache';
import { currentSuperAdmin, NO_AUTORIZADO, superAdminConfirmado, type SuperAdminSession } from '@/lib/auth/super-admin-guard';
import { sendRecoveryEmail } from '@/lib/auth/recovery-email';
import { hoyEnGuatemala } from '@/lib/cobro-fechas';
import { hojasDeXlsx } from '@/lib/importar-carta-xlsx';
import { esPlanPublico } from '@/lib/plans';
import { asegurarAccesoDeMuestra, quitarAccesoDeMuestra } from '@/lib/super/acceso-muestra';
import { anotarAccesos } from '@/lib/super/excel-accesos';
import { entradaDeMuestra, panelDeMuestra, usuarioCompleto } from '@/lib/super/muestra';
import { logSuper } from '@/lib/super-admin-log';
import { darDeAlta } from '@/lib/super/alta';
import { leerProspectos, RESULTADOS, type ResultadoDeVisita } from '@/lib/super/prospectos';

type Resultado = { error: string; reauth?: true } | { aviso: string; id?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const NO_SE_PUDO = { error: 'No se pudo guardar. Inténtalo de nuevo.' };
const YA_NO_ESTA = { error: 'Ese prospecto ya no está en la lista.' };
const refrescar = () => revalidatePath('/super', 'layout');

/** Un dato del formulario, recortado; undefined si el formulario no lo trae. */
function dato(f: FormData, campo: string, tope: number): string | null | undefined {
  if (!f.has(campo)) return undefined;
  return String(f.get(campo) ?? '').trim().slice(0, tope) || null;
}

/** Uno nuevo, o los datos de uno que ya está. Solo cambia lo que trae el formulario. */
export async function guardarProspecto(_previo: unknown, f: FormData): Promise<Resultado> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  const id = String(f.get('id') ?? '');
  if (id && !UUID.test(id)) return YA_NO_ESTA;
  const nombre = dato(f, 'nombre', 120);
  if ((!id || nombre !== undefined) && (nombre ?? '').length < 2) return { error: 'Escribe el nombre del negocio.' };
  const volver = dato(f, 'volver_el', 10);
  if (volver && !FECHA.test(volver)) return { error: 'Esa fecha no es válida.' };
  const datos = Object.fromEntries(Object.entries({
    nombre, tipo: dato(f, 'tipo', 80), lugar: dato(f, 'lugar', 120), direccion: dato(f, 'direccion', 200), contacto: dato(f, 'contacto', 80),
    telefono: dato(f, 'telefono', 40), usa: dato(f, 'usa', 200), sigue: dato(f, 'sigue', 200), volver_el: volver, notas: dato(f, 'notas', 4000),
  }).filter(([, v]) => v !== undefined));

  const tabla = sesion.db.from('prospectos');
  const { data, error } = id
    ? await tabla.update({ ...datos, cambio_en: new Date().toISOString() }).eq('id', id).select('id, nombre').maybeSingle()
    : await tabla.insert(datos).select('id, nombre').single();
  if (error?.code === '23505') return { error: 'Ya tienes ese negocio en ese lugar.' };
  if (error) return NO_SE_PUDO;
  if (!data) return YA_NO_ESTA;
  await logSuper(sesion, { action: id ? 'prospecto.cambiar' : 'prospecto.crear', targetLabel: data.nombre as string, meta: { datos: Object.keys(datos) } });
  refrescar();
  return { aviso: id ? 'Guardado' : 'Prospecto guardado', id: data.id as string };
}

/** Lo que pasó en la visita. De ahí sale la etapa y cuándo toca volver. */
export async function anotarVisita(_previo: unknown, f: FormData): Promise<Resultado> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  const id = String(f.get('id') ?? '');
  const resultado = String(f.get('resultado') ?? '') as ResultadoDeVisita;
  const volver = dato(f, 'volver_el', 10) ?? null;
  if (!UUID.test(id)) return YA_NO_ESTA;
  if (!(resultado in RESULTADOS)) return { error: 'Elige cómo te fue.' };
  if (resultado !== 'no' && (!volver || !FECHA.test(volver) || volver < hoyEnGuatemala())) return { error: 'Elige qué día vuelves.' };
  const { data, error } = await sesion.db.rpc('leogin_prospecto_visita', {
    p_prospecto: id, p_resultado: resultado, p_volver: volver, p_nota: dato(f, 'nota', 2000) ?? null,
  });
  if (error) return error.code === 'P0002' ? YA_NO_ESTA : NO_SE_PUDO;
  await logSuper(sesion, { action: 'prospecto.visita', targetLabel: data as string, meta: { resultado } });
  refrescar();
  return { aviso: 'Visita guardada' };
}

/** «No por ahora» lo saca de la lista; «Retomar» lo devuelve a donde iba. */
export async function moverProspecto(id: string, a: 'no' | 'retomar'): Promise<Resultado> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  if (!UUID.test(id)) return YA_NO_ESTA;
  const { data: p } = await sesion.db.from('prospectos').select('nombre, muestra_id, prospecto_visitas(id)').eq('id', id).neq('etapa', 'cliente').maybeSingle();
  if (!p) return YA_NO_ESTA;
  const etapa = a === 'no' ? 'no' : (p.prospecto_visitas as unknown[]).length ? 'visitado' : p.muestra_id ? 'carta' : 'contactar';
  const { error } = await sesion.db.from('prospectos')
    .update({ etapa, cambio_en: new Date().toISOString(), ...(a === 'no' ? { volver_el: null, sigue: null } : {}) }).eq('id', id);
  if (error) return NO_SE_PUDO;
  await logSuper(sesion, { action: 'prospecto.cambiar', targetLabel: p.nombre as string, meta: { etapa } });
  refrescar();
  return { aviso: a === 'no' ? 'Quedó en «No por ahora»' : 'De vuelta en la lista' };
}

async function crearAcceso(sesion: SuperAdminSession, restaurantId: string) {
  const r = await asegurarAccesoDeMuestra(sesion.db, restaurantId);
  // Pudo quedar marcada como muestra: su carta se vuelve a pintar.
  if (!('error' in r) && r.nuevo) updateTag(`restaurant:${restaurantId}`);
  return r;
}
const notaDeAcceso = (restaurantId: string, nombre: string) =>
  ({ action: 'acceso.crear' as const, targetRestaurantId: restaurantId, targetLabel: `demo de ${nombre}`, meta: { muestra: true } });

export async function crearAccesoDeMuestra(restaurantId: string): Promise<Resultado> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  if (!UUID.test(restaurantId)) return YA_NO_ESTA;
  const r = await crearAcceso(paso.sesion, restaurantId);
  if ('error' in r) return r;
  if (r.nuevo) await logSuper(paso.sesion, notaDeAcceso(restaurantId, r.nombre));
  refrescar();
  return { aviso: 'Acceso creado' };
}

/** Las cartas de muestra que se hicieron antes de que tuvieran acceso, de una vez. */
export async function crearAccesosQueFaltan(): Promise<Resultado> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { db } = paso.sesion;
  const [prospectos, accesos] = await Promise.all([
    db.from('prospectos').select('muestra_id').not('muestra_id', 'is', null).in('etapa', ['contactar', 'carta', 'visitado']).limit(1000),
    db.from('accesos_de_muestra').select('restaurant_id').limit(1000),
  ]);
  if (prospectos.error || accesos.error) return NO_SE_PUDO;
  const hay = new Set(accesos.data.map((a) => a.restaurant_id as string));
  const faltan = [...new Set(prospectos.data.map((p) => p.muestra_id as string))].filter((id) => !hay.has(id));

  const fallos: string[] = [];
  let listos = 0;
  for (const id of faltan) {
    const r = await crearAcceso(paso.sesion, id);
    if ('error' in r) { fallos.push(r.error); continue; }
    listos += 1;
    if (r.nuevo) await logSuper(paso.sesion, notaDeAcceso(id, r.nombre));
  }
  refrescar();
  if (fallos.length) return { error: `${listos} listos. ${fallos.length} sin crear: ${fallos[0]}` };
  return { aviso: listos === 1 ? '1 acceso creado' : `${listos} accesos creados` };
}

/** Su carta de muestra: una que ya hiciste o una nueva, vacía, para ponerle su menú. */
export async function ponerCarta(_previo: unknown, f: FormData): Promise<Resultado> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const { db } = sesion;
  const id = String(f.get('id') ?? '');
  const elegida = String(f.get('carta') ?? '');
  const { data: p } = UUID.test(id) ? await db.from('prospectos').select('nombre, telefono').eq('id', id).neq('etapa', 'cliente').maybeSingle() : { data: null };
  if (!p) return YA_NO_ESTA;

  let muestra = elegida;
  if (elegida) {
    const { data: local } = UUID.test(elegida) ? await db.from('restaurants').select('id').eq('id', elegida).eq('es_muestra', true).maybeSingle() : { data: null };
    if (!local) return { error: 'Esa carta de muestra ya no existe.' };
  } else {
    const alta = await darDeAlta(db, { nombre: (p.nombre as string).slice(0, 80), correo: '', whatsapp: null, plan: 'ESTANDAR', muestra: true });
    if ('error' in alta) return alta;
    muestra = alta.id;
  }
  const { error } = await db.from('prospectos').update({ muestra_id: muestra, cambio_en: new Date().toISOString() }).eq('id', id);
  if (error) return NO_SE_PUDO;
  await logSuper(sesion, { action: 'prospecto.carta', targetRestaurantId: muestra, targetLabel: p.nombre as string, meta: { nueva: !elegida } });
  // Si no sale, su hoja ofrece «Crear su acceso»: la carta ya quedó puesta.
  const acceso = await crearAcceso(sesion, muestra);
  if (!('error' in acceso) && acceso.nuevo) await logSuper(sesion, notaDeAcceso(muestra, acceso.nombre));
  refrescar();
  return elegida ? { aviso: 'Listo, esa es su carta' } : { aviso: 'Carta creada. Falta ponerle su menú', id: muestra };
}

/**
 * Se vuelve cliente. Si tiene carta de muestra, esa misma pasa a ser la suya:
 * conserva su menú, su dirección y el QR que ya le enseñaste.
 */
export async function empezarPrueba(_previo: unknown, f: FormData): Promise<Resultado> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const { db } = sesion;
  const id = String(f.get('id') ?? '');
  const correo = String(f.get('email') ?? '').trim().toLowerCase();
  const plan = f.get('plan');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { error: 'Escribe el correo del dueño.' };
  if (!esPlanPublico(plan)) return { error: 'Elige un plan.' };
  const { data: p } = UUID.test(id) ? await db.from('prospectos').select('nombre, telefono, muestra_id').eq('id', id).neq('etapa', 'cliente').maybeSingle() : { data: null };
  if (!p) return YA_NO_ESTA;

  const telefono = (p.telefono as string | null) ?? '';
  const alta = await darDeAlta(db, {
    nombre: (p.nombre as string).slice(0, 80), correo, plan, desde: (p.muestra_id as string | null) ?? undefined,
    whatsapp: /^\+?[\d\s\-()]{7,20}$/.test(telefono) ? telefono : null,
  });
  if ('error' in alta) return alta;
  await db.from('prospectos').update({ etapa: 'cliente', cliente_id: alta.id, volver_el: null, sigue: null, cambio_en: new Date().toISOString() }).eq('id', id);
  // La llave con la que se le enseñó deja de servir: desde aquí entra el dueño con la suya.
  const sinLlave = await quitarAccesoDeMuestra(db, alta.id);
  const ojo = sinLlave ? '' : '. Ojo: su usuario «demo» sigue activo';
  await logSuper(sesion, {
    action: 'restaurante.crear', targetUserId: alta.dueno, targetRestaurantId: alta.id, targetLabel: p.nombre as string,
    meta: { slug: alta.slug, plan, muestra: false, prospecto: true },
  });
  updateTag(`restaurant:${alta.id}`);
  refrescar();
  if (!alta.duenoNuevo) return { aviso: `Ya es cliente. Entra con la cuenta que ya tenía${ojo}`, id: alta.id };
  const envio = await sendRecoveryEmail(correo, 'bienvenida');
  return { aviso: `${envio.ok ? `Ya es cliente. Su acceso va en camino a ${correo}` : 'Ya es cliente. Falta entregarle su acceso: no salió el correo'}${ojo}`, id: alta.id };
}

export async function borrarProspecto(id: string): Promise<Resultado> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  const { data, error } = UUID.test(id) ? await sesion.db.from('prospectos').delete().eq('id', id).select('nombre').maybeSingle() : { data: null, error: null };
  if (error) return { error: 'No se pudo borrar. Inténtalo de nuevo.' };
  if (!data) return YA_NO_ESTA;
  await logSuper(sesion, { action: 'prospecto.borrar', targetLabel: data.nombre as string });
  refrescar();
  return { aviso: 'Prospecto borrado' };
}

/** La lista del Excel. Los que ya están se dejan como están, así que se puede repetir. */
export async function importarProspectos(_previo: unknown, f: FormData): Promise<Resultado> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  const { db } = sesion;
  const archivo = f.get('archivo');
  if (!(archivo instanceof File) || !archivo.size) return { error: 'Elige tu archivo de Excel.' };
  if (!archivo.name.toLowerCase().endsWith('.xlsx')) return { error: 'Solo se leen archivos .xlsx. En Excel: Archivo › Guardar como › Libro de Excel.' };
  let filas;
  try { filas = leerProspectos(await hojasDeXlsx(await archivo.arrayBuffer())); } catch { return { error: 'No se pudo leer ese archivo. Revisa que sea un libro de Excel.' }; }
  if (!filas) return { error: 'No se encontró la lista. Falta una columna «Negocio» o «Nombre».' };
  if (!filas.length) return { error: 'La lista está vacía.' };

  const cartas = [...new Set(filas.flatMap((x) => x.carta ?? []))];
  const [ya, locales] = await Promise.all([
    db.from('prospectos').select('nombre, lugar').limit(1000),
    cartas.length ? db.from('restaurants').select('id, slug').in('slug', cartas) : { data: [], error: null },
  ]);
  if (ya.error || locales.error) return NO_SE_PUDO;
  const clave = (x: { nombre: string; lugar: string | null }) => `${x.nombre.trim()}|${(x.lugar ?? '').trim()}`.toLowerCase();
  const estan = new Set((ya.data as { nombre: string; lugar: string | null }[]).map(clave));
  const porSlug = new Map((locales.data ?? []).map((l) => [l.slug as string, l.id as string]));
  const nuevos = filas.filter((x) => !estan.has(clave(x))).map(({ carta, ...x }) => ({ ...x, muestra_id: (carta && porSlug.get(carta)) || null }));
  if (!nuevos.length) return { aviso: 'Ya estaban todos. No se cambió nada' };

  const { error } = await db.from('prospectos').insert(nuevos);
  if (error) return error.code === '23505' ? { error: 'Alguien agregó uno de estos mientras se leía el archivo. Inténtalo de nuevo.' } : NO_SE_PUDO;
  const repetidos = filas.length - nuevos.length;
  await logSuper(sesion, { action: 'prospecto.importar', targetLabel: nuevos.length === 1 ? '1 prospecto' : `${nuevos.length} prospectos`, meta: { nuevos: nuevos.length, repetidos } });
  refrescar();
  return { aviso: `${nuevos.length === 1 ? 'Entró 1 prospecto' : `Entraron ${nuevos.length} prospectos`}${repetidos ? `. ${repetidos} ya ${repetidos === 1 ? 'estaba' : 'estaban'}` : ''}` };
}

/** Tu propio Excel, con Panel, Usuario y Contraseña llenos. */
export async function excelConAccesos(_previo: unknown, f: FormData): Promise<{ error: string } | { ok: true; xlsx: string; archivo: string; resumen: string }> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  const { db } = sesion;
  const archivo = f.get('archivo');
  if (!(archivo instanceof File) || !archivo.size) return { error: 'Elige tu archivo de Excel.' };
  if (!archivo.name.toLowerCase().endsWith('.xlsx')) return { error: 'Solo se leen archivos .xlsx. En Excel: Archivo › Guardar como › Libro de Excel.' };

  const [accesos, prospectos] = await Promise.all([
    db.from('accesos_de_muestra').select('restaurant_id, clave, restaurants(slug)').limit(1000),
    db.from('prospectos').select('nombre, lugar, muestra_id').not('muestra_id', 'is', null).limit(1000),
  ]);
  if (accesos.error || prospectos.error) return NO_SE_PUDO;
  const deLocal = new Map(prospectos.data.map((p) => [p.muestra_id as string, p]));
  const lista = accesos.data.flatMap((a) => {
    const p = deLocal.get(a.restaurant_id as string);
    const slug = (a.restaurants as unknown as { slug: string } | null)?.slug;
    return p && slug ? [{
      nombre: p.nombre as string, lugar: p.lugar as string | null, slug, clave: a.clave as string,
      usuario: usuarioCompleto(slug), panel: panelDeMuestra(slug).replace(/^https?:\/\//, ''), entrar: entradaDeMuestra(slug),
    }] : [];
  });
  if (!lista.length) return { error: 'Todavía no hay accesos que anotar. Créalos primero en Ventas.' };

  let hecho;
  try { hecho = await anotarAccesos(await archivo.arrayBuffer(), lista); } catch (e) {
    console.error('[ventas] excel con accesos:', e instanceof Error ? e.message : e);
    return { error: 'No se pudo leer ese archivo. Revisa que sea un libro de Excel.' };
  }
  if (!hecho) return { error: 'No se encontró la lista. Falta una columna «Negocio» o «Nombre».' };
  if (!hecho.puestos) return { error: 'Ningún negocio de ese archivo tiene acceso. ¿Es tu lista de prospectos?' };
  return {
    ok: true,
    xlsx: hecho.xlsx,
    archivo: `${archivo.name.replace(/(-con-accesos)?\.xlsx$/i, '')}-con-accesos.xlsx`,
    resumen: [
      `Descargado: ${hecho.puestos === 1 ? '1 fila con su acceso' : `${hecho.puestos} filas con su acceso`}.`,
      hecho.sinFila.length && `No están en tu Excel: ${hecho.sinFila.join(', ')}.`,
    ].filter(Boolean).join(' '),
  };
}
