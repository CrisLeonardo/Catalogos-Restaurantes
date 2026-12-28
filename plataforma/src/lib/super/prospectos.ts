import { hoyEnGuatemala, sumarDias } from '@/lib/cobro-fechas';
import { fmtMoney } from '@/lib/money';
import { waDigits } from '@/lib/reminder';
import { sinTildes, type Cliente } from '@/lib/super/clientes';
import { entradaDeMuestra, usuarioCompleto } from '@/lib/super/muestra';

/* ============================================================
   DE PROSPECTO A CLIENTE — en qué va cada negocio y qué sigue
   ------------------------------------------------------------
   Puro: lo usan Ventas, Hoy y el buscador. La tabla es de la migración
   228; el Excel de antes se lee una vez con `leerProspectos`.
   ============================================================ */

export type EtapaDeVenta = 'contactar' | 'carta' | 'visitado' | 'cliente' | 'no';
export type ResultadoDeVisita = 'interesa' | 'ausente' | 'no';

export type Visita = { id: string; resultado: ResultadoDeVisita; nota: string | null; fecha: string };
export type Prospecto = {
  id: string;
  nombre: string;
  tipo: string | null;
  lugar: string | null;
  direccion: string | null;
  contacto: string | null;
  telefono: string | null;
  /** Solo dígitos para wa.me, o null si es fijo o no hay. */
  whatsapp: string | null;
  usa: string | null;
  etapa: EtapaDeVenta;
  sigue: string | null;
  /** YYYY-MM-DD */
  volverEl: string | null;
  notas: string | null;
  /** `vacia`: ya existe, pero todavía no tiene platillos que enseñar.
      `acceso`: con qué se entra a su panel; null si falta crearlo y ausente
      si no se pudo leer. */
  muestra: { id: string; url: string; vacia: boolean; acceso?: AccesoDeMuestra | null } | null;
  visitas: Visita[];
};

export type AccesoDeMuestra = { usuario: string; clave: string; entrar: string };

/** Las que se trabajan. «Cliente» ya vive en Clientes y «no» se guarda aparte. */
export const ETAPAS_DE_VENTA = [
  { etapa: 'contactar', titulo: 'Por contactar', corto: 'Contactar', fila: 'Sin contactar' },
  { etapa: 'carta', titulo: 'Carta lista', corto: 'Carta', fila: 'Carta lista' },
  { etapa: 'visitado', titulo: 'Visitados', corto: 'Visitados', fila: 'Ya lo visitaste' },
] as const satisfies { etapa: EtapaDeVenta; titulo: string; corto: string; fila: string }[];

export const enPalabrasLaEtapa = (e: EtapaDeVenta) =>
  ETAPAS_DE_VENTA.find((x) => x.etapa === e)?.fila ?? (e === 'cliente' ? 'Ya es cliente' : 'No por ahora');

export const RESULTADOS: Record<ResultadoDeVisita, string> = {
  interesa: 'Le interesa, vuelvo', ausente: 'No estaba quien decide', no: 'No por ahora',
};

/** En Guatemala los fijos empiezan con 2, 6 o 7: no tienen WhatsApp. */
export const esFijo = (telefono: string | null) => /^(?:\+?502)?[267]/.test((telefono ?? '').replace(/[^\d+]/g, ''));

/** Lo guardado, como lo usan las pantallas. */
export function armarProspecto(
  f: Record<string, unknown>, clientes: Map<string, Cliente>, urlDe: (slug: string) => string,
  /** Contraseña de cada carta de muestra. Sin ella (no se leyó) no se dice nada del acceso. */
  claves?: Map<string, string> | null,
): Prospecto {
  const t = (k: string) => (f[k] as string | null) || null;
  const local = f.muestra_id ? clientes.get(f.muestra_id as string) : undefined;
  const clave = local && claves?.get(local.id);
  const muestra = local ? {
    id: local.id, url: urlDe(local.slug), vacia: local.platillos === 0,
    ...(claves ? { acceso: clave ? { usuario: usuarioCompleto(local.slug), clave, entrar: entradaDeMuestra(local.slug) } : null } : {}),
  } : null;
  const guardada = f.etapa as EtapaDeVenta;
  const telefono = t('telefono');
  return {
    id: f.id as string, nombre: f.nombre as string, tipo: t('tipo'), lugar: t('lugar'), direccion: t('direccion'),
    contacto: t('contacto'), telefono, whatsapp: esFijo(telefono) ? null : waDigits(telefono), usa: t('usa'),
    // Una carta recién creada no está lista: pasa sola cuando ya tiene platillos.
    etapa: guardada === 'contactar' && muestra && !muestra.vacia ? 'carta' : guardada,
    sigue: t('sigue'), volverEl: t('volver_el'), notas: t('notas'), muestra,
    visitas: ((f.prospecto_visitas ?? []) as { id: string; resultado: ResultadoDeVisita; nota: string | null; creada_en: string }[])
      .map((v) => ({ id: v.id, resultado: v.resultado, nota: v.nota, fecha: v.creada_en }))
      .sort((a, b) => b.fecha.localeCompare(a.fecha)),
  };
}

/** «Pupusería en Jutiapa» */
export const queEs = (p: Pick<Prospecto, 'tipo' | 'lugar'>) => [p.tipo, p.lugar].filter(Boolean).join(' en ');

/** Cuántos van en cada paso, de «Por contactar» a «Pagan». */
export function caminoDeVenta(prospectos: Prospecto[], clientes: Cliente[]) {
  const cuantos = (e: EtapaDeVenta) => prospectos.filter((p) => p.etapa === e);
  const prueba = clientes.filter((c) => c.etapa === 'prueba');
  const pagan = clientes.filter((c) => c.etapa === 'paga');
  const conFecha = (l: Prospecto[]) => { const n = l.filter((p) => p.volverEl).length; return n ? `${n} con fecha` : l.length ? 'Sin fecha todavía' : ''; };
  const terminan = prueba.filter((c) => (c.pruebaDias ?? 99) <= 7).length;
  return [
    ...ETAPAS_DE_VENTA.map(({ etapa, titulo, corto }) => ({ etapa, titulo, corto, n: cuantos(etapa).length, detalle: conFecha(cuantos(etapa)), href: `/super/ventas?ver=${etapa}` })),
    { etapa: null, titulo: 'En prueba', corto: 'Prueba', n: prueba.length, detalle: terminan ? `${terminan} ${terminan === 1 ? 'termina' : 'terminan'} en 7 días` : prueba.length ? 'Ninguna por terminar' : '', href: '/super/restaurantes?ver=prueba' },
    { etapa: null, titulo: 'Pagan', corto: 'Pagan', n: pagan.length, detalle: `${fmtMoney(pagan.reduce((t, c) => t + c.mensualidad, 0), 'GTQ', 0)} al mes`, href: '/super/restaurantes?ver=paga' },
  ];
}
export type PasoDeVenta = ReturnType<typeof caminoDeVenta>[number];

/** Primero los que tienen fecha, del más viejo al más lejano; el resto, en su orden. */
export function repartir(lista: Prospecto[]): { conFecha: Prospecto[]; sinFecha: Prospecto[] } {
  return {
    conFecha: lista.filter((p) => p.volverEl).sort((a, b) => a.volverEl!.localeCompare(b.volverEl!)),
    sinFecha: lista.filter((p) => !p.volverEl),
  };
}

/** «Hoy», «Mañana», «Era el 20 dic» o «Lunes 28 dic». */
export function cuandoToca(fecha: string, hoy: string = hoyEnGuatemala()): string {
  if (fecha === hoy) return 'Hoy';
  if (fecha === sumarDias(hoy, 1)) return 'Mañana';
  const d = new Date(`${fecha}T12:00:00Z`);
  const dia = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('es-GT', { ...o, timeZone: 'UTC' });
  const corta = dia({ day: 'numeric', month: 'short' });
  if (fecha < hoy) return `Era el ${corta}`;
  const semana = dia({ weekday: 'long' });
  return `${semana[0].toUpperCase()}${semana.slice(1)} ${corta}`;
}

/** ¿Va en Hoy? Lo de hoy y lo atrasado urge; lo de los próximos siete días se avisa. */
export function visitaPorHacer(p: Pick<Prospecto, 'etapa' | 'volverEl'>, hoy: string = hoyEnGuatemala()): 'ahora' | 'semana' | null {
  if (!p.volverEl || p.etapa === 'no' || p.etapa === 'cliente') return null;
  if (p.volverEl <= hoy) return 'ahora';
  return p.volverEl <= sumarDias(hoy, 7) ? 'semana' : null;
}

export const clavesDe = (p: Prospecto) =>
  sinTildes([p.nombre, p.tipo, p.lugar, p.direccion, p.contacto, p.telefono, p.usa].filter(Boolean).join(' '));

/* ── El Excel ── */

export type FilaDeProspecto = {
  nombre: string; tipo: string | null; lugar: string | null; direccion: string | null; contacto: string | null;
  telefono: string | null; usa: string | null; etapa: EtapaDeVenta; sigue: string | null; volver_el: string | null;
  notas: string | null; orden: number;
  /** El subdominio de su carta de muestra, si trae enlace. */
  carta: string | null;
};

/** Cómo se puede llamar cada columna. La primera que coincida gana. */
export const COLUMNAS = {
  nombre: ['negocio', 'restaurante', 'nombre', 'local'],
  tipo: ['tipo', 'giro'],
  lugar: ['pueblo', 'municipio', 'lugar', 'zona'],
  direccion: ['direccion', 'donde queda'],
  contacto: ['contacto', 'dueno', 'encargado'],
  telefono: ['telefono / whatsapp', 'telefono', 'celular', 'whatsapp'],
  usa: ['que usa hoy', 'usa hoy', 'hoy usa'],
  estado: ['estado', 'etapa'],
  sigue: ['proximo paso', 'lo que sigue'],
  volver: ['fecha proximo paso', 'volver el'],
  carta: ['enlace carta demo', 'carta demo', 'carta de muestra'],
  objecion: ['objecion principal', 'objecion'],
  notas: ['notas', 'nota'],
} as const;
type Columna = keyof typeof COLUMNAS;

const texto = (v: unknown, tope: number): string | null => {
  const t = (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '')).replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, tope) : null;
};
const fecha = (v: unknown): string | null => {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const t = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};

function etapaDelExcel(estado: string | null, carta: string | null): EtapaDeVenta {
  const e = sinTildes(estado ?? '');
  if (/no interes|no por ahora|descart|no quiere/.test(e)) return 'no';
  if (/visitad|respondi|interesad|negociando/.test(e) && !/por visitar/.test(e)) return 'visitado';
  return carta || /carta lista/.test(e) ? 'carta' : 'contactar';
}

/** `https://pizza-sol.distleogin.com` → `pizza-sol`. */
export const slugDelEnlace = (enlace: string) => /^https?:\/\/([a-z0-9-]+)\./i.exec(enlace.trim())?.[1]?.toLowerCase() ?? null;

/** Busca la lista en las hojas del libro. null si ninguna trae una columna con el nombre del negocio. */
export function leerProspectos(hojas: unknown[][][]): FilaDeProspecto[] | null {
  for (const celdas of hojas) {
    const iTitulos = celdas.slice(0, 10).findIndex((f) => f.filter((c) => c !== '' && c != null).length > 1
      && f.some((c) => (COLUMNAS.nombre as readonly string[]).includes(sinTildes(String(c ?? '')).trim())));
    if (iTitulos === -1) continue;
    const titulos = Array.from(celdas[iTitulos], (c) => sinTildes(String(c ?? '')).trim());
    const donde = Object.fromEntries(Object.entries(COLUMNAS).map(([k, nombres]) => [
      k, (nombres as readonly string[]).map((x) => titulos.indexOf(x)).find((i) => i !== -1) ?? -1,
    ])) as Record<Columna, number>;
    const filas: FilaDeProspecto[] = [];
    const vistas = new Set<string>();
    for (const f of celdas.slice(iTitulos + 1)) {
      const de = (k: Columna) => (donde[k] === -1 ? null : f[donde[k]]);
      const nombre = texto(de('nombre'), 120);
      if (!nombre || nombre.length < 2) continue;
      const lugar = texto(de('lugar'), 120);
      const clave = `${nombre}|${lugar ?? ''}`.toLowerCase();
      if (vistas.has(clave)) continue;
      vistas.add(clave);
      const carta = slugDelEnlace(texto(de('carta'), 300) ?? '');
      const volver = fecha(de('volver'));
      const objecion = texto(de('objecion'), 500);
      filas.push({
        nombre, lugar, tipo: texto(de('tipo'), 80), direccion: texto(de('direccion'), 200), contacto: texto(de('contacto'), 80),
        telefono: texto(de('telefono'), 40), usa: texto(de('usa'), 200), etapa: etapaDelExcel(texto(de('estado'), 60), carta),
        // Sin fecha, el «próximo paso» del Excel es el mismo para todos y lo dice la etapa.
        sigue: volver ? texto(de('sigue'), 200) : null, volver_el: volver,
        notas: [objecion && `Objeción: ${objecion}`, texto(de('notas'), 3000)].filter(Boolean).join('\n') || null,
        orden: filas.length + 1, carta,
      });
    }
    return filas;
  }
  return null;
}
