/* ============================================================
   ENCARGOS Y GALERÍA · tipos e invariantes puros (servidor y navegador)
   ------------------------------------------------------------
   Fechas disponibles según anticipación mínima, ventana máxima,
   fechas bloqueadas y cupo diario; etiquetas de precio flexible
   (FIJO, DESDE, COTIZAR) y enlaces limpios de WhatsApp.
   ============================================================ */

export type TipoPrecioTrabajo = 'FIJO' | 'DESDE' | 'COTIZAR';
export type OrigenEncargo = 'TRABAJO' | 'IDEA' | 'CATALOGO';
export type EstadoEncargo = 'POR_COTIZAR' | 'COTIZADO' | 'CONFIRMADO' | 'ENTREGADO' | 'DESCARTADO';
export type TipoEntregaEncargo = 'PICKUP' | 'DELIVERY';

export interface AjustesEncargos {
  activo: boolean;
  soloEncargo: boolean;
  anticipacionHoras: number;
  maxDiasAdelante: number;
  cupoDiario: number | null;
  fechasBloqueadas: string[];
  condicionHabitual: string;
}

export const AJUSTES_ENCARGOS_DEFAULT: AjustesEncargos = {
  activo: false,
  soloEncargo: false,
  anticipacionHoras: 48,
  maxDiasAdelante: 90,
  cupoDiario: null,
  fechasBloqueadas: [],
  condicionHabitual: 'Se aparta la fecha con 50 % de anticipo.',
};

export interface TrabajoGaleria {
  id: string;
  titulo: string;
  ocasion: string;
  descripcion: string | null;
  porciones: string | null;
  anticipacionHoras: number | null;
  imagenUrl: string;
  tipoPrecio: TipoPrecioTrabajo;
  precio: number | null;
  visible: boolean;
  orden: number;
  createdAt: string;
}

export interface DatosEncargosCarta {
  activo: boolean;
  soloEncargo: boolean;
  anticipacionHoras: number;
  maxDiasAdelante: number;
  cupoDiario: number | null;
  fechasBloqueadas: string[];
  /** Cantidad de encargos CONFIRMADO/ENTREGADO por día YYYY-MM-DD (sin datos personales). */
  ocupacionPorFecha: Record<string, number>;
  trabajos: TrabajoGaleria[];
}

export interface DiaEncargoDisponible {
  fecha: string; // YYYY-MM-DD
  etiquetaCorta: string; // "Vie 5 dic"
  etiquetaLarga: string; // "viernes 5 de diciembre"
  estado: 'disponible' | 'pocos' | 'lleno' | 'bloqueado';
  restantes: number | null;
}

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Convierte un instante a YYYY-MM-DD en la zona horaria del restaurante. */
export function fechaEnZona(ms: number, timezone = 'America/Guatemala'): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(ms));
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

export function formatearFechaEncargo(ymd: string): { corta: string; larga: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return { corta: ymd, larga: ymd };
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  const dow = dt.getUTCDay();
  const dia = dt.getUTCDate();
  const mes = dt.getUTCMonth();
  return {
    corta: `${DIAS_CORTOS[dow]} ${dia} ${MESES_CORTOS[mes]}`,
    larga: `${DIAS_LARGOS[dow]} ${dia} de ${MESES_LARGOS[mes]}`,
  };
}

function sumarDiasYmd(ymd: string, dias: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dias, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Calcula los días seleccionables desde `ahora + anticipacionHoras` hasta `maxDiasAdelante`. */
export function calcularDiasEncargo(opts: {
  ahoraMs?: number;
  timezone?: string;
  anticipacionHoras: number;
  maxDiasAdelante: number;
  cupoDiario: number | null;
  fechasBloqueadas: string[];
  ocupacionPorFecha: Record<string, number>;
}): DiaEncargoDisponible[] {
  const ahora = opts.ahoraMs ?? Date.now();
  const tz = opts.timezone || 'America/Guatemala';
  const horas = Math.max(2, opts.anticipacionHoras || 48);
  const maxDias = Math.min(365, Math.max(7, opts.maxDiasAdelante || 90));
  const bloqueadas = new Set(opts.fechasBloqueadas ?? []);

  const hoyYmd = fechaEnZona(ahora, tz);
  const minYmd = fechaEnZona(ahora + horas * 3600_000, tz);
  const maxYmd = sumarDiasYmd(hoyYmd, maxDias);

  const out: DiaEncargoDisponible[] = [];
  let cursor = minYmd;
  let guard = 0;
  while (cursor <= maxYmd && guard < 370) {
    guard++;
    const fmt = formatearFechaEncargo(cursor);
    if (bloqueadas.has(cursor)) {
      out.push({ fecha: cursor, etiquetaCorta: fmt.corta, etiquetaLarga: fmt.larga, estado: 'bloqueado', restantes: 0 });
    } else if (opts.cupoDiario != null && opts.cupoDiario > 0) {
      const usados = opts.ocupacionPorFecha[cursor] ?? 0;
      const restantes = Math.max(0, opts.cupoDiario - usados);
      const estado = restantes === 0 ? 'lleno' : restantes === 1 ? 'pocos' : 'disponible';
      out.push({ fecha: cursor, etiquetaCorta: fmt.corta, etiquetaLarga: fmt.larga, estado, restantes });
    } else {
      out.push({ fecha: cursor, etiquetaCorta: fmt.corta, etiquetaLarga: fmt.larga, estado: 'disponible', restantes: null });
    }
    cursor = sumarDiasYmd(cursor, 1);
  }
  return out;
}

export function etiquetaAnticipacion(horas: number): string {
  if (horas >= 24 && horas % 24 === 0) {
    const dias = horas / 24;
    return dias === 1 ? '24 h de anticipación' : `${dias} días de anticipación`;
  }
  return `${horas} h de anticipación`;
}

export function limpiarTelefonoWa(tel: string | null | undefined, codigoPais = '502'): string | null {
  if (!tel) return null;
  const digitos = tel.replace(/\D/g, '');
  if (digitos.length < 8) return null;
  if (digitos.length === 8) return `${codigoPais}${digitos}`;
  return digitos;
}

export function armarWhatsappPropuesta(opts: {
  telefonoCliente: string;
  nombreCliente: string;
  nombreRestaurante: string;
  folio: number;
  titulo: string;
  fechaLarga: string;
  precioTexto: string;
  nota: string | null;
  enlaceSeguimiento: string;
}): string | null {
  const num = limpiarTelefonoWa(opts.telefonoCliente);
  if (!num) return null;
  const lineas = [
    `Hola ${opts.nombreCliente}, te escribimos de *${opts.nombreRestaurante}* por tu encargo *#E-${String(opts.folio).padStart(3, '0')}* (${opts.titulo} para el ${opts.fechaLarga}).`,
    `Precio: *${opts.precioTexto}*`,
    ...(opts.nota?.trim() ? [opts.nota.trim()] : []),
    `Revisa los detalles y confirma tu encargo aquí: ${opts.enlaceSeguimiento}`,
  ];
  return `https://wa.me/${num}?text=${encodeURIComponent(lineas.join('\n\n'))}`;
}
