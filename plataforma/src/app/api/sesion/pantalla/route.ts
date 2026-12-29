import { NextResponse } from 'next/server';
import { cerrarPantalla, pantallaAbierta, renovarPantalla } from '@/lib/auth/bloqueo';

/* El bloqueo de pantalla (lib/auth/bloqueo.ts), visto desde el aparato.
   No consulta la base: la marca va firmada. */

/** ¿Sigue abierta y cuánto lleva sin usarse? Otra ventana pudo usarla. */
export async function GET() {
  const abierta = await pantallaAbierta();
  return NextResponse.json({ usuario: abierta?.userId ?? null, sinUsoMs: abierta?.sinUsoMs ?? 0 });
}

/** La siguen usando. */
export async function POST() {
  return NextResponse.json({ usuario: await renovarPantalla() });
}

/** Bloquear: recargar la página ya no la abre. */
export async function DELETE() {
  await cerrarPantalla();
  return new NextResponse(null, { status: 204 });
}
