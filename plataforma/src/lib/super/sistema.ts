import { haceTiempo } from '@/lib/dates';

/* ============================================================
   ¿ESTÁ CORRIENDO LEOGIN? — las tareas que nadie ve
   ------------------------------------------------------------
   Puro, sin red. Una tarea que se detiene no hace ruido: los cobros no
   salen, los avisos no llegan y nadie se entera. Aquí cada una dice cuándo
   corrió y si se pasó de su hora (mig. 225 y 227).
   ============================================================ */

export type TareaCruda = { nombre: string; horario: string; activa: boolean; corrio_en: string | null; bien: boolean | null; mensaje: string | null };
export type EstadoDeLinea = 'bien' | 'mal' | 'espera';
export type LineaDeSistema = { clave: string; nombre: string; estado: EstadoDeLinea; detalle: string };

export type RevisionCruda = { encendida: boolean; ultima: { pedida_en: string; terminada_en: string | null; bien: boolean | null } | null };

const MIN = 60_000;

/** Cada cuántos minutos corre un horario de cron de los que usa Leogin. */
export function cadaCuanto(horario: string): number {
  const [min, hora] = horario.trim().split(/\s+/);
  if (min === '*') return 1;
  if (min.startsWith('*/')) return Number(min.slice(2)) || 60;
  return hora === '*' ? 60 : 1440;
}

/** Cuánto se le espera antes de decir que se detuvo. */
const margen = (cada: number) => (cada >= 1440 ? 26 * 60 : Math.max(cada * 2.5, 15));

const GRUPOS: { clave: string; nombre: string; es: (n: string) => boolean }[] = [
  { clave: 'cobros', nombre: 'Cobros del mes', es: (n) => n === 'leogin-billing-daily' },
  { clave: 'pruebas', nombre: 'Fin de las pruebas gratis', es: (n) => n === 'leogin-cerrar-pruebas-voluntarias' },
  { clave: 'pedidos', nombre: 'Pedidos que nadie terminó', es: (n) => n.startsWith('leogin-archive-abandoned') },
  { clave: 'vitrinas', nombre: 'Vitrinas que ya pasaron', es: (n) => n === 'leogin-vitrina-archivo' },
  { clave: 'limpieza', nombre: 'Limpieza de datos viejos', es: () => true },
];
/** La revisión tiene su propia línea: que el reloj la pida no dice que haya corrido. */
const LA_REVISION = 'leogin-revision-de-cada-hora';

export function lineasDeTareas(tareas: TareaCruda[], ahora: number): LineaDeSistema[] {
  const quedan = tareas.filter((t) => t.nombre !== LA_REVISION);
  return GRUPOS.flatMap(({ clave, nombre, es }): LineaDeSistema[] => {
    const suyas = quedan.filter((t) => es(t.nombre));
    for (const t of suyas) quedan.splice(quedan.indexOf(t), 1);
    if (!suyas.length) return [];
    const atrasada = (t: TareaCruda) => !!t.corrio_en && ahora - Date.parse(t.corrio_en) > margen(cadaCuanto(t.horario)) * MIN;
    const mala = suyas.find((t) => !t.activa) ?? suyas.find((t) => t.bien === false) ?? suyas.find(atrasada);
    if (mala) {
      const detalle = !mala.activa ? 'Está apagada' : mala.bien === false ? `Falló ${haceTiempo(mala.corrio_en!, ahora)}${mala.mensaje ? `: ${mala.mensaje}` : ''}` : `Se detuvo. Corrió por última vez ${haceTiempo(mala.corrio_en!, ahora)}`;
      return [{ clave, nombre, estado: 'mal', detalle }];
    }
    const corridas = suyas.map((t) => t.corrio_en).filter((c): c is string => !!c).sort();
    if (!corridas.length) return [{ clave, nombre, estado: 'espera', detalle: 'Todavía no le toca' }];
    return [{ clave, nombre, estado: 'bien', detalle: `Corrió ${haceTiempo(corridas.at(-1)!, ahora)}` }];
  });
}

export function lineaDeRevision({ encendida, ultima }: RevisionCruda, ahora: number): LineaDeSistema {
  const base = { clave: 'revision', nombre: 'Revisión de cada hora' };
  if (!encendida) return { ...base, estado: 'mal', detalle: 'Está apagada: no te avisa de nada ni manda los correos de cobro' };
  if (!ultima) return { ...base, estado: 'espera', detalle: 'Encendida. Corre en menos de una hora' };
  const hace = haceTiempo(ultima.pedida_en, ahora);
  const pasaron = ahora - Date.parse(ultima.pedida_en);
  if (pasaron > margen(60) * MIN) return { ...base, estado: 'mal', detalle: `Se detuvo. Corrió por última vez ${hace}` };
  if (ultima.terminada_en) return ultima.bien ? { ...base, estado: 'bien', detalle: `Corrió ${hace}` } : { ...base, estado: 'mal', detalle: `Corrió ${hace} y algo falló` };
  // Pedida y sin respuesta: la petición espera un minuto como mucho.
  return pasaron > 5 * MIN ? { ...base, estado: 'mal', detalle: `Se pidió ${hace} y Leogin no contestó` } : { ...base, estado: 'espera', detalle: 'Corriendo ahora' };
}

export function lineaDeCorreos({ conectado, enviados, sinSalir }: { conectado: boolean; enviados: number; sinSalir: number }): LineaDeSistema {
  const base = { clave: 'correos', nombre: 'Correos' };
  if (!conectado) return { ...base, estado: 'mal', detalle: 'Sin conectar: no sale ningún correo' };
  if (sinSalir) return { ...base, estado: 'mal', detalle: `${sinSalir === 1 ? '1 no salió' : `${sinSalir} no salieron`}. Se intenta otra vez cada hora` };
  return { ...base, estado: 'bien', detalle: enviados === 0 ? 'Ninguno en 24 horas' : enviados === 1 ? '1 enviado en 24 horas' : `${enviados} enviados en 24 horas` };
}
