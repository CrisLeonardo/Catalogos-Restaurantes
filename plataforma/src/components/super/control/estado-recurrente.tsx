import { modoRecurrente, probarConexion } from '@/lib/recurrente/cliente';
import { createServiceClient } from '@/lib/supabase/service';
import s from './control.module.css';

/** ¿El cobro en línea quedó conectado? Las llaves viven en el servidor: ni se escriben ni se enseñan aquí. */
async function estado(): Promise<{ texto: string; bien: boolean }> {
  if (!(process.env.RECURRENTE_SECRET_KEY ?? '').trim()) return { bien: false, texto: 'Sin conectar: solo te pueden pagar por transferencia. Para activarlo pon RECURRENTE_SECRET_KEY en Render.' };
  if (!modoRecurrente()) return { bien: false, texto: 'La llave que está en Render no sirve para cobrar. Usa la que empieza con sk_live_.' };
  const { error } = await createServiceClient().from('pagos_en_linea').select('id').limit(1);
  if (error) return { bien: false, texto: 'No se pudo leer la lista de pagos en línea. Recarga en un momento.' };
  const conexion = await probarConexion();
  if (!conexion.ok) return { bien: false, texto: `No se pudo conectar. ${conexion.error} Revisa la llave en Render.` };
  if (!process.env.RECURRENTE_WEBHOOK_SECRET) return { bien: false, texto: 'Conectado, pero falta RECURRENTE_WEBHOOK_SECRET en Render. Mientras, un pago se confirma cuando el dueño vuelve a su plan o en la revisión de cada hora.' };
  return conexion.modo === 'vivo'
    ? { bien: true, texto: 'Recurrente está conectado. Los pagos se confirman solos.' }
    : { bien: false, texto: 'Recurrente está en modo de prueba: los pagos son simulados.' };
}

export default async function EstadoDeRecurrente() {
  const { texto, bien } = await estado();
  return <small className={s.estado} data-tono={bien ? undefined : 'ojo'}>{texto}</small>;
}
