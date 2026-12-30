import { headers } from 'next/headers';
import { recuperacionAutomatica } from '@/lib/auth/recovery-email';
import RecuperarClient from './recuperar-client';

export const metadata = {
  title: 'Recuperar contraseña — Leogin',
  robots: { index: false, follow: false },
};

/**
 * "Olvidé mi contraseña". Fuera de (protected): quien llega aquí, por
 * definición, no puede iniciar sesión.
 *
 * Se atiende por WhatsApp y Leogin repone la contraseña a mano desde el
 * super admin: decisión del dueño (2026-12-29). La pantalla del enlace al
 * correo sigue escrita, pero solo vuelve con `RECUPERAR_POR_CORREO=1` y un
 * proveedor; conectar el correo para otros avisos no la enciende.
 */
export default async function RecuperarPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const estado = (await searchParams).estado;
  // Para el mensaje de WhatsApp: saber de qué restaurante escribe ahorra la
  // primera pregunta de la conversación.
  const slug = (await headers()).get('x-tenant-slug');

  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <RecuperarClient
        expirado={estado === 'vencido'}
        porCorreo={recuperacionAutomatica()}
        slug={slug}
      />
    </main>
  );
}
