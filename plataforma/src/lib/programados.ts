/* ============================================================
   PEDIDOS PROGRAMADOS (migración 209)
   ------------------------------------------------------------
   Maqueta aprobada el 2026-11-30:
   docs/diseno/MAQUETA_PEDIDOS_GUARDADOS_Y_PROGRAMADOS_2026-11-30.html

   Aquí vive lo que se puede probar sin base ni pantalla:
   · qué horas se ofrecen (de 15 en 15, dentro del horario, hasta 7 días);
   · cuándo pasa un programado a cocina (su hora menos el tiempo estimado
     del local, mínimo 20 minutos);
   · si un pedido sigue «en espera» y cómo se dice su hora.

   Sin dependencias de servidor: lo usan el checkout, el panel y las
   acciones.
   ============================================================ */

import { isOpenNow, localDateKey, type HourExceptions, type WeeklyHours } from '@/lib/hours';

export const PASO_MIN = 15;
export const DIAS_PROGRAMABLES = 7;
export const ANTICIPO_MINIMO = 20;

const MIN = 60_000;

/** Minutos antes de su hora en que un programado pasa a cocina. */
export function anticipoDe(etaMin: number | null | undefined): number {
  const n = Math.round(Number(etaMin) || 0);
  return Math.max(ANTICIPO_MINIMO, n);
}

export interface HoraProgramable { iso: string; etiqueta: string }
export interface DiaProgramable { clave: string; etiqueta: string; horas: HoraProgramable[] }

function partes(fecha: Date, timezone: string) {
  const p = new Intl.DateTimeFormat('es-GT', {
    timeZone: timezone, weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(fecha);
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { dia: v('weekday').replace('.', ''), num: v('day'), hora: `${v('hour')}:${v('minute')}` };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** «Hoy», «Mañana» o «Mié 3». */
export function etiquetaDia(fecha: Date, ahora: Date, timezone: string): string {
  const clave = localDateKey(fecha, timezone);
  if (clave === localDateKey(ahora, timezone)) return 'Hoy';
  if (clave === localDateKey(new Date(ahora.getTime() + 24 * 60 * MIN), timezone)) return 'Mañana';
  const p = partes(fecha, timezone);
  return `${capital(p.dia)} ${p.num}`;
}

/** «1:00 p. m.» */
export function hora12(fecha: Date, timezone: string): string {
  return new Intl.DateTimeFormat('es-GT', { timeZone: timezone, hour: 'numeric', minute: '2-digit', hour12: true })
    .format(fecha).replace(/\s+/g, ' ').replace(/a\.?\s?m\.?/i, 'a. m.').replace(/p\.?\s?m\.?/i, 'p. m.');
}

/** «mañana 1:00 p. m.», «hoy 8:30 a. m.» o «mié 3 1:00 p. m.» (para frases). */
export function cuandoLargo(iso: string, ahora: Date, timezone: string): string {
  const fecha = new Date(iso);
  const dia = etiquetaDia(fecha, ahora, timezone);
  return `${dia.toLowerCase()} ${hora12(fecha, timezone)}`;
}

/** «Programado para hoy 7:00 p. m.» con un solo punto final («p. m.» ya lo trae). */
export function fraseProgramado(iso: string, ahora: Date, timezone: string): string {
  const frase = `Programado para ${cuandoLargo(iso, ahora, timezone)}`;
  return frase.endsWith('.') ? frase : `${frase}.`;
}

/**
 * Las horas que se pueden elegir, agrupadas por día. Una hora vale si el
 * local está abierto a esa hora Y cuando le toca empezar a prepararlo, y si
 * da tiempo de prepararlo desde ahora. Días sin ninguna hora no aparecen.
 */
export function franjasProgramables(input: {
  hours: WeeklyHours | null | undefined;
  exceptions?: HourExceptions | null;
  timezone: string;
  ahora: Date;
  anticipoMin: number;
  dias?: number;
}): DiaProgramable[] {
  const { hours, exceptions, timezone, ahora, anticipoMin } = input;
  const dias = input.dias ?? DIAS_PROGRAMABLES;
  const paso = PASO_MIN * MIN;
  const primero = Math.ceil((ahora.getTime() + anticipoMin * MIN) / paso) * paso;
  const limite = ahora.getTime() + dias * 24 * 60 * MIN;
  const porDia = new Map<string, DiaProgramable>();
  for (let t = primero; t <= limite; t += paso) {
    const fecha = new Date(t);
    if (!isOpenNow(hours, timezone, fecha, exceptions)) continue;
    if (!isOpenNow(hours, timezone, new Date(t - anticipoMin * MIN), exceptions)) continue;
    const clave = localDateKey(fecha, timezone);
    let dia = porDia.get(clave);
    if (!dia) {
      dia = { clave, etiqueta: etiquetaDia(fecha, ahora, timezone), horas: [] };
      porDia.set(clave, dia);
    }
    dia.horas.push({ iso: fecha.toISOString(), etiqueta: partes(fecha, timezone).hora });
  }
  return [...porDia.values()];
}

/** ¿Es `iso` una de las horas que se ofrecen ahora? (validación del servidor) */
export function esHoraProgramable(iso: string, franjas: DiaProgramable[]): boolean {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return franjas.some((d) => d.horas.some((h) => new Date(h.iso).getTime() === t));
}

/** Cuándo pasa a cocina: su hora menos el anticipo, nunca antes de ahora. */
export function prepararDesde(programadoPara: string, anticipoMin: number, ahora: Date): string {
  const t = new Date(programadoPara).getTime() - anticipoMin * MIN;
  return new Date(Math.max(t, ahora.getTime())).toISOString();
}

/** Lo mínimo de un pedido para saber si espera su hora. */
export interface ConProgramacion {
  status: string;
  programado_para?: string | null;
  preparar_desde?: string | null;
}

/** ¿Sigue esperando su hora? Ni cocina ni «Nuevos» lo muestran todavía. */
export function enEspera(o: ConProgramacion, ahora: Date): boolean {
  return o.status === 'NEW' && !!o.programado_para && !!o.preparar_desde && new Date(o.preparar_desde).getTime() > ahora.getTime();
}

/** «en 2 h 10 min», «en 25 min», «en 2 días». */
export function faltaPara(iso: string, ahora: Date): string {
  const min = Math.max(0, Math.round((new Date(iso).getTime() - ahora.getTime()) / MIN));
  if (min < 60) return `en ${min} min`;
  if (min < 24 * 60) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `en ${h} h ${m} min` : `en ${h} h`;
  }
  const d = Math.round(min / (24 * 60));
  return d === 1 ? 'en 1 día' : `en ${d} días`;
}

/** Opciones rápidas del mostrador: «En 30 min», «En 1 hora». Redondea al cuarto de hora siguiente. */
export function horaDesdeAhora(minutos: number, ahora: Date): string {
  const paso = PASO_MIN * MIN;
  return new Date(Math.ceil((ahora.getTime() + minutos * MIN) / paso) * paso).toISOString();
}

/** Validación del mostrador: dentro de 7 días y al menos 10 minutos adelante. */
export function horaDeMostradorValida(iso: string, ahora: Date): boolean {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return t >= ahora.getTime() + 10 * MIN && t <= ahora.getTime() + DIAS_PROGRAMABLES * 24 * 60 * MIN;
}
