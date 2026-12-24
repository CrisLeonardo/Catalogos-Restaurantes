import { Card } from '@/components/ui/card';
import { modoRecurrente, probarConexion } from '@/lib/recurrente/cliente';
import { createServiceClient } from '@/lib/supabase/service';

/* Super › Configuración › Soporte: ¿el cobro en línea quedó conectado? Las
   llaves viven en el servidor (Render) y no se escriben ni se enseñan aquí. */
async function estado(): Promise<{ texto: string; bien: boolean }> {
  const puesta = (process.env.RECURRENTE_SECRET_KEY ?? '').trim();
  if (!puesta) {
    return { bien: false, texto: 'Sin conectar. Los restaurantes pagan por transferencia a tu cuenta. Para activarlo, pon RECURRENTE_SECRET_KEY en Render.' };
  }
  if (!modoRecurrente()) {
    return { bien: false, texto: 'La llave que está en Render no sirve para cobrar. Usa la que empieza con sk_live_.' };
  }
  const { error } = await createServiceClient().from('pagos_en_linea').select('id').limit(1);
  if (error) return { bien: false, texto: 'Falta aplicar la migración 224 en la base. Mientras, el pago en línea no aparece.' };
  const conexion = await probarConexion();
  if (!conexion.ok) return { bien: false, texto: `No se pudo conectar. ${conexion.error}. Revisa la llave en Render.` };
  if (!process.env.RECURRENTE_WEBHOOK_SECRET) {
    return { bien: false, texto: 'Conectado, pero falta el aviso de pago: pon RECURRENTE_WEBHOOK_SECRET en Render. Mientras, un pago se confirma cuando el dueño vuelve a su suscripción.' };
  }
  return conexion.modo === 'vivo'
    ? { bien: true, texto: 'Conectado. Los restaurantes ya pueden pagar con tarjeta o transferencia.' }
    : { bien: true, texto: 'Conectado en modo de prueba: los pagos son simulados.' };
}

export default async function EstadoRecurrente() {
  const { texto, bien } = await estado();
  return (
    <Card style={{ padding: '20px 22px', maxWidth: 560, border: bien ? undefined : '1px solid var(--c-warn-line)' }}>
      <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--u-text)', margin: 0 }}>Cobro en línea con Recurrente</h3>
      <p style={{ fontSize: 13, color: 'var(--u-text-3)', margin: '4px 0 0', lineHeight: 1.5 }}>{texto}</p>
    </Card>
  );
}
