/* ============================================================
   CÓMO ENTRA EL PERSONAL — reglas sin dependencias
   ------------------------------------------------------------
   Decisión del dueño (2026-12-27): el PIN lo crea el sistema y la persona
   entra desde cualquier teléfono. Se le manda un enlace que ya sabe quién
   es; solo marca su PIN. En los aparatos del local toca su nombre.
   Maqueta: docs/diseno/MAQUETA_COMO_ENTRA_CADA_QUIEN_2026-12-27.html
   ============================================================ */

import type { UsoAparato } from '@/lib/aparato';
import { puestoQueCoincide, type PuestoKey } from '@/lib/permisos-trabajo';

/** El parámetro del enlace que dice quién entra. */
export const PARAMETRO_PERSONA = 'yo';

const LARGO_CODIGO = 10;

/**
 * El trozo de su id que viaja en el enlace. No abre nada: solo ahorra
 * escribir el nombre, y el PIN se pide igual. Al ser azar, no se adivina.
 */
export function codigoDePersona(id: string): string {
  return id.replace(/-/g, '').slice(0, LARGO_CODIGO).toLowerCase();
}

/** A quién señala un código entre la gente con PIN del local, o null. */
export function personaDelCodigo<T extends { id: string }>(gente: readonly T[], codigo: string | null | undefined): T | null {
  const c = (codigo ?? '').trim().toLowerCase();
  if (!new RegExp(`^[0-9a-f]{${LARGO_CODIGO}}$`).test(c)) return null;
  const hallados = gente.filter((p) => codigoDePersona(p.id) === c);
  return hallados.length === 1 ? hallados[0] : null;
}

export const primerNombre = (nombre: string | null | undefined): string => (nombre ?? '').trim().split(/\s+/)[0] ?? '';

/** El mensaje listo para WhatsApp. Sin `enlace`, el PIN solo sirve en el local. */
export function mensajeDeAcceso(o: { nombre: string | null; local: string; pin: string; enlace: string | null }): string {
  const hola = primerNombre(o.nombre) ? `Hola, ${primerNombre(o.nombre)}.` : 'Hola.';
  const pasos = o.enlace
    ? `Así entras a ${o.local}:\n\n1. Abre este enlace: ${o.enlace}\n2. Marca tu PIN: ${o.pin}`
    : `Así entras a ${o.local}:\n\n1. En la tablet del local, toca tu nombre.\n2. Marca tu PIN: ${o.pin}`;
  return `${hola} ${pasos}\n\nEl PIN es solo tuyo.`;
}

/**
 * ¿Es de quienes trabajan en ESTE aparato? En la tablet de Cocina salen
 * primero los de cocina. El encargado sale en todas: abre, releva y firma.
 * Sin uso configurado, todos.
 */
export function trabajaEnAparato(uso: UsoAparato | null, p: { puesto: PuestoKey | null; permisos: readonly string[] | null }): boolean {
  if (!uso || !p.permisos) return true;
  const puesto = p.puesto ?? puestoQueCoincide(p.permisos);
  if (puesto) return puesto === 'encargado' || puesto === uso;
  return p.permisos.some((k) => k === uso || k.startsWith(`${uso}.`));
}

export const porNombre = (a: { full_name: string | null }, b: { full_name: string | null }): number =>
  (a.full_name ?? '').localeCompare(b.full_name ?? '', 'es', { sensitivity: 'base' });
