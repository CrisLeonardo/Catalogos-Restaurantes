'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { abiertoA, conOrigen, horarioDelDia, textoParaAcompanar, type DatosAtrae, type Edicion, type Pieza, type PlatilloAtrae } from '@/lib/atrae-clientes';
import { avisoDe, comoPedir, datosDeAviso, entregaDe, platilloDelAviso, platosEnLinea, type DatosAviso } from '@/lib/avisos-atrae';
import { deCartaPara, esDeCarta, seOfreceDeCarta } from '@/lib/carta-atrae';
import { comboDe, esCombo, faltaEnCombo, renglonesDelCombo, seArmaCombo, type ComboDelCartel } from '@/lib/combo-atrae';
import { esConDato } from '@/lib/dato-atrae';
import { ACOMPANAN, EN_LINEA_ATRAE, esEnLinea, PARA_IMPRIMIR, seOfreceEnLinea, textoEnLinea, type DatosEnLinea } from '@/lib/en-linea-atrae';
import type { EnLineaId } from '@/lib/formato-ids';
import {
  acompanantes, armarDatosFormato, enlaceDelPlatillo, enOrdenPara, esAviso, faltaEnFormato, formatoDePieza, formatoPorId, DE_PLATILLO, frasesListas, paraElMenu, paraLaMitad, seOfrece,
  textoDeFormato,
  type DatosFormato, type FormatoAtrae, type FormatoId, type RespuestasFormato,
} from '@/lib/formatos-atrae';
import { momentoDe, tipoDePlatillo } from '@/lib/frases-atrae';
import type { FotosFormato, Imagen } from '@/lib/documents/formatos-art';

const NADA: RespuestasFormato = {};
const medidaDe = (im: Imagen): [number, number] => (im instanceof HTMLImageElement ? [im.naturalWidth, im.naturalHeight] : [im.width, im.height]);
/** Cuántas fotos de otros platillos enseña cada uno. «Mitad y mitad» lleva la suya: una que se le parezca. */
const VARIAS: Partial<Record<FormatoId, number>> = { loteria: 2, cual: 3 };

export interface Cartel {
  /** El formato con que sale; null = el diseño clásico. */
  id: FormatoId | null;
  /** Los que esta pieza puede usar, con los que mejor le van delante. Vacío = solo el clásico. */
  formatos: readonly FormatoAtrae[];
  datosDe: (id: FormatoId) => DatosFormato;
  /** Las del formato elegido; null mientras cargan. */
  fotos: FotosFormato | null;
  /** Las de cualquier otro, para la tira. */
  fotosDe: (id: FormatoId) => FotosFormato | null;
  /** Los otros platillos que salen en el formato elegido. */
  otros: PlatilloAtrae[];
  /** Solo en «El combo»: qué trae, su precio y si ya está en la carta. */
  combo: ComboDelCartel | null;
  /** Las frases listas del formato elegido, para escoger una. */
  frases: string[];
  /** Qué falta contestar para poder compartirlo; null = nada. */
  falta: string | null;
  /** El texto que acompaña, con el enlace que abre ESE platillo. */
  texto: string;
  /** De qué platillo es la foto; null = es de su teléfono, no se sabe o el cartel no lleva. */
  deQuien: string | null;
}

/* Todo lo que una pieza necesita para salir en uno de los formatos: cuál
   toca, con qué datos y sus fotos ya cargadas y con buena luz. Lo usan la
   pieza abierta, «Tu semana», los mosaicos, la tarjeta «Hoy toca» y el cartel
   que se imprime. Un aviso sin foto propia toma la de un platillo de los que
   más se piden. */
export function useCartel({ pieza, atrae, edicion, respuestas = NADA, foto, hoy, ofertaPuesta = false, chico = false, tira = false, impreso = false }: {
  pieza: Pieza | null; atrae: DatosAtrae; edicion: Edicion | undefined; respuestas?: RespuestasFormato; foto: string | null; hoy: Date | null;
  /** La oferta de «La hora del antojo» ya está en la carta: su texto lleva el enlace. */
  ofertaPuesta?: boolean;
  /** Solo se ve en miniatura: pide las fotos más livianas. */
  chico?: boolean;
  /** Se enseñan todos los formatos: pide también las fotos que solo salen en otros. */
  tira?: boolean;
  /** Va a papel, con su código: solo los que le dejan lugar. */
  impreso?: boolean;
}): Cartel {
  const platillo = pieza?.tipo === 'platillo' ? atrae.platillos.find((p) => p.id === pieza.ref) : undefined;
  // Lo que dice el aviso; null si es un platillo o ya no hay qué prometer (hoy no abre, no hay premios).
  const aviso = useMemo(() => (pieza && hoy ? conTitulo(datosDeAviso(pieza, atrae, hoy), edicion?.titulo) : null), [atrae, edicion?.titulo, hoy, pieza]);
  const prestado = pieza && aviso ? platilloDelAviso(pieza.tipo, atrae) : null;
  const src = !pieza || (!platillo && !aviso) ? null : foto ?? prestado?.foto ?? null;
  const elegidos = edicion?.otros;
  const conFoto = useMemo(() => (platillo ? acompanantes(atrae.platillos, platillo.id, elegidos ?? [], 3) : []), [atrae.platillos, elegidos, platillo]);
  const mitad = useMemo(() => (platillo ? acompanantes(paraLaMitad(atrae.platillos, platillo.id), platillo.id, elegidos ?? [], 1) : []), [atrae.platillos, elegidos, platillo]);
  const delMenu = useMemo(() => (platillo ? acompanantes(paraElMenu(atrae.platillos, platillo.id), platillo.id, elegidos ?? [], 2, false) : []), [atrae.platillos, elegidos, platillo]);

  const ancho = chico ? 640 : 1080;
  const principal = useFoto(src, ancho, edicion?.luz !== false);
  // «Pide en línea»: los que se le van a ver bien, con su foto y con cuántas tiene.
  const conCarta = pieza?.tipo === 'sin-llamar' && !!aviso && !!atrae.estilo, deSuTelefono = !!src?.startsWith('blob:');
  const suFoto = conCarta && !deSuTelefono ? atrae.platillos.find((p) => p.id === edicion?.fotoDe) ?? prestado : null;
  const vanCon = useMemo(() => (conCarta ? platosEnLinea(atrae, suFoto) : []), [atrae, conCarta, suFoto]);
  const [anchoFoto, altoFoto] = principal ? medidaDe(principal) : [0, 0];
  // Una foto que llenó lo que se pidió es de sobra: solo cuenta su forma.
  const deSobra = anchoFoto >= ancho ? Math.max(1, 1080 / anchoFoto) : 1, anchoReal = anchoFoto * deSobra, altoReal = altoFoto * deSobra;
  const ofrecidos = useMemo(() => (!conCarta ? [] : EN_LINEA_ATRAE.filter((x) => (!impreso || PARA_IMPRIMIR.includes(x.id)) && seOfreceEnLinea(x.id, {
    enLinea: atrae.enLinea, domicilio: atrae.domicilio, conFoto: vanCon.length + 1, foto: anchoReal ? [anchoReal, altoReal] : null,
  }))), [altoReal, anchoReal, atrae.domicilio, atrae.enLinea, conCarta, impreso, vanCon.length]);
  // Los que nacen de su carta: un platillo, un premio o la primera vez.
  const conNombre = !deSuTelefono && !!(edicion?.fotoDe ? atrae.platillos.some((p) => p.id === edicion.fotoDe) : platillo ?? prestado);
  const conEjemplo = aviso?.id === 'premio' && !!aviso.ejemplo, cuantoTrae = platillo?.trae?.length ?? 0, de = pieza?.tipo;
  const deCarta = useMemo(() => (!atrae.estilo || !de || (de !== 'platillo' && !aviso) ? [] : deCartaPara(de).filter((x) => (src || x.sinFoto) && seOfreceDeCarta(x.id, {
    trae: cuantoTrae, conNombre, conEjemplo, foto: anchoReal ? [anchoReal, altoReal] : null,
  }))), [altoReal, anchoReal, atrae.estilo, aviso, conEjemplo, conNombre, cuantoTrae, de, src]);
  const puede = (f: FormatoId) => (esDeCarta(f) ? deCarta : ofrecidos).some((x) => x.id === f) || (de === 'platillo' && !esDeCarta(f));

  const conQue = !!platillo || !!aviso;
  const toca = pieza && hoy && conQue ? formatoDePieza(pieza, !!src, edicion, hoy, puede) : null;
  const cuantas = tira ? 3 : (toca && VARIAS[toca]) || 0;
  // Las de los otros van livianas mientras solo salgan en la tira: son cuatro más en la memoria del teléfono.
  const deVarias = toca && VARIAS[toca] ? ancho : 640;
  const primera = useFoto(cuantas > 0 ? conFoto[0]?.foto ?? null : null, deVarias);
  const segunda = useFoto(cuantas > 1 ? conFoto[1]?.foto ?? null : null, deVarias);
  const tercera = useFoto(cuantas > 2 ? conFoto[2]?.foto ?? null : null, deVarias);
  const laMitad = useFoto(tira || toca === 'mitades' ? mitad[0]?.foto ?? null : null, toca === 'mitades' ? ancho : 640);
  // Van chicas, entre las palabras.
  const enMenu = tira || toca === 'yaesta';
  const tambien = useFoto(enMenu ? delMenu[0]?.foto ?? null : null, 640);
  const yTambien = useFoto(enMenu ? delMenu[1]?.foto ?? null : null, 640);
  const seCombina = !!platillo && (esCombo(platillo) || (!!atrae.creaCombos && seArmaCombo(atrae.platillos, platillo)));
  const { con, precioCombo } = respuestas;
  const combo = useMemo(() => (platillo && seCombina ? comboDe(atrae.platillos, platillo, { con, precioCombo }) : null), [atrae.platillos, con, platillo, precioCombo, seCombina]);
  const deCombo = combo && (tira || toca === 'suma') ? combo.juntas : [], anchoCombo = toca === 'suma' ? ancho : 640;
  const juntaUna = useFoto(deCombo[0] ?? null, anchoCombo);
  const juntaDos = useFoto(deCombo[1] ?? null, anchoCombo);
  const cuantasJuntas = deCombo.length;
  // «En camino» lleva otro platillo, para que la tira no sea ocho veces el mismo; si el dueño escogió la foto, la suya.
  const otroEnCamino = conCarta && !deSuTelefono && !edicion?.fotoDe && !edicion?.encuadre && !!vanCon[0] && tipoDePlatillo(vanCon[0].nombre, vanCon[0].categoria) !== 'bebida';
  const cuantasVan = !conCarta ? 0 : tira ? vanCon.length : esEnLinea(toca) ? (toca === 'camino' ? Number(otroEnCamino) : ACOMPANAN[toca] ?? 0) : 0;
  const lasQueVan = useFotos(vanCon.slice(0, cuantasVan).map((p, i) => ({ src: p.foto!, ancho: toca === 'camino' && i === 0 ? ancho : chico ? 384 : 640 })), edicion?.luz !== false);
  // La campana y la mesa puesta no llevan foto: salen aunque no haya o no haya cargado.
  const sinFoto = principal === null && !!hoy && deCarta.some((x) => x.sinFoto);
  const logo = useLogo(src || sinFoto ? atrae.logoDe ?? null : null);
  const encuadre = edicion?.encuadre;
  // Cada formato espera solo sus fotos: el primero que se ve no se atrasa por las de los demás.
  const sola = useMemo<FotosFormato | null>(() => ((principal || sinFoto) && logo !== undefined ? { plato: principal ?? enBlanco(), otros: [], logo, encuadre } : null), [encuadre, logo, principal, sinFoto]);
  const partida = useMemo<FotosFormato | null>(() => (sola && laMitad !== undefined ? { ...sola, otros: [laMitad] } : null), [laMitad, sola]);
  const delDia = useMemo<FotosFormato | null>(
    () => (sola && tambien !== undefined && yTambien !== undefined ? { ...sola, otros: [tambien, yTambien] } : null),
    [sola, tambien, yTambien],
  );
  const varias = useMemo<FotosFormato | null>(
    () => (sola && primera !== undefined && segunda !== undefined && tercera !== undefined ? { ...sola, otros: [primera, segunda, tercera] } : null),
    [primera, segunda, sola, tercera],
  );
  const sumadas = useMemo<FotosFormato | null>(
    () => (!cuantasJuntas ? sola : sola && juntaUna !== undefined && juntaDos !== undefined ? { ...sola, otros: [juntaUna, juntaDos].slice(0, cuantasJuntas) } : null),
    [cuantasJuntas, juntaDos, juntaUna, sola],
  );
  const deSuCarta = useMemo(() => {
    const out: Partial<Record<EnLineaId, FotosFormato>> = {};
    if (!sola || !conCarta) return out;
    for (const { id: f } of EN_LINEA_ATRAE) {
      const volteada = f === 'camino' && otroEnCamino, n = volteada ? 1 : Math.min(vanCon.length, ACOMPANAN[f] ?? 0), otras = lasQueVan.slice(0, n);
      if (otras.length < n || otras.includes(undefined)) continue;
      out[f] = { ...sola, ...(volteada && otras[0] ? { plato: otras[0], otros: [] } : { otros: otras as (Imagen | null)[] }) };
    }
    return out;
  }, [conCarta, lasQueVan, otroEnCamino, sola, vanCon.length]);
  const fotosDe = (f: FormatoId) => (esEnLinea(f) ? deSuCarta[f] ?? null : f === 'mitades' ? partida : f === 'yaesta' ? delDia : f === 'suma' ? sumadas : VARIAS[f] ? varias : sola);

  // Sin foto que se pueda dibujar (no cargó o es de otro sitio), sale el clásico.
  const hayFoto = !!src && principal !== null;
  const id = pieza && hoy && conQue ? formatoDePieza(pieza, hayFoto, edicion, hoy, puede) : null;
  // De qué es la foto, para sus colores: el platillo, el premio o el que se prestó.
  const deQuien = platillo ?? (edicion?.fotoDe ? atrae.platillos.find((p) => p.id === edicion.fotoDe) : undefined) ?? prestado;
  const tipo = tipoDePlatillo(deQuien?.nombre ?? (pieza?.tipo === 'premio' ? pieza.nombre : ''), deQuien?.categoria);
  // Solo los que le quedan a ese platillo y se pueden armar con su carta; el que ya eligió se queda.
  const suyo = aviso && de ? avisoDe(de) : null;
  const yaEsCombo = esCombo(platillo);
  const formatos = useMemo(() => {
    if (de === 'premio' || de === 'bienvenida') return deCarta.filter((x) => hayFoto || x.sinFoto);
    if (!hayFoto) return [];
    if (suyo) return [...ofrecidos, formatoPorId(suyo)];
    if (!platillo) return [];
    const van = enOrdenPara(tipo, DE_PLATILLO.filter((f) => (
      f.id === id || (esDeCarta(f.id) && !deCarta.some((x) => x.id === f.id) ? false : seOfrece(f.id, tipo) && (f.pide === 'rival' ? mitad.length >= 1 : f.pide === 'cuatro' ? conFoto.length >= 3 : f.pide === 'menu' ? delMenu.length >= 2 : f.pide === 'combo' ? seCombina : true))
    )), hoy);
    // Un combo de la carta se enseña primero como lo que es.
    return yaEsCombo ? [...van.filter((f) => f.id === 'suma'), ...van.filter((f) => f.id !== 'suma')] : van;
  }, [conFoto.length, de, deCarta, delMenu.length, hayFoto, hoy, id, mitad.length, ofrecidos, platillo, seCombina, suyo, tipo, yaEsCombo]);

  const nombre = edicion?.titulo?.trim() || pieza?.nombre || '';
  const precio = platillo?.precioTexto ?? '';
  const otrosDe = (f: FormatoId) => (f === 'yaesta' ? delMenu : f === 'mitades' ? mitad : conFoto.slice(0, VARIAS[f] ?? 0));
  // Las estrellas se dibujan solo si la reseña es, letra por letra, una que dejaron con cinco.
  const estrellas = !!atrae.resenas?.some((r) => r.texto === respuestas.resena);
  /** Lo que se ve en el teléfono de esos carteles: sus platillos, sus precios y sus secciones. */
  const cartaDe = (f: EnLineaId): DatosEnLinea => {
    const volteada = f === 'camino' && otroEnCamino;
    const van = volteada ? [vanCon[0]] : [suFoto, ...vanCon.slice(0, ACOMPANAN[f] ?? 0)];
    return {
      carta: atrae.estilo!, color: edicion?.enLinea?.color ?? 0, enLinea: atrae.enLinea,
      entrega: !atrae.enLinea ? '' : atrae.domicilio ? 'A domicilio' : 'Para llevar',
      titulo: van.every((p) => p?.lugar != null) ? 'Lo más pedido' : 'Nuestra carta',
      secciones: [...new Set(atrae.platillos.map((p) => p.categoria).filter((x): x is string => !!x))].slice(0, 4),
      platos: van.map((p) => ({ nombre: p?.nombre ?? '', precio: p?.precioTexto ?? '', linea: p?.linea?.trim() ?? '' })),
    };
  };
  const abre = (h: number) => !hoy || abiertoA(atrae.horario, hoy, h);
  const datosDe = (f: FormatoId) => {
    const carta = esEnLinea(f) && atrae.estilo ? cartaDe(f) : undefined;
    return armarDatosFormato({
      id: f,
      ref: platillo?.id,
      tipo,
      restaurante: atrae.restaurantName,
      pie: comoPedir(atrae),
      // «Mucho gusto» presenta al platillo de la foto; los demás, a lo que se anuncia.
      plato: carta ? carta.platos[0] : { nombre: f === 'gusto' ? deQuien?.nombre ?? '' : nombre, precio },
      carta,
      deCarta: (esDeCarta(f) || esConDato(f)) && atrae.estilo ? { carta: atrae.estilo, color: edicion?.enLinea?.color ?? 0, descripcion: platillo?.descripcion ?? '', trae: platillo?.trae ?? [] } : undefined,
      abre,
      otros: otrosDe(f).map((p) => ({ nombre: p.nombre, precio: p.precioTexto })),
      respuestas,
      frase: carta ? edicion?.enLinea?.frase : edicion?.frases?.[f],
      linea: platillo?.linea,
      estrellas,
      fecha: hoy,
      entrega: entregaDe(atrae),
      enLinea: atrae.enLinea,
      aviso: esAviso(f) || esDeCarta(f) ? aviso ?? undefined : undefined,
      // El nombre que le puso al cartel vale también aquí, si el platillo es una de las partes.
      combo: f === 'suma' && combo
        ? { partes: renglonesDelCombo(yaEsCombo ? combo.partes : combo.partes.map((p, i) => (i ? p : { nombre }))), precio: combo.precio, separado: combo.separado, deLaPrimera: combo.deLaPrimera } : undefined,
      horario: hoy ? horarioDelDia(atrae.horario, hoy) : null,
      tono: edicion?.tonos?.[f],
      marca: atrae.acento,
      sinPrecio: edicion?.verPrecio === false,
    });
  };
  const otros = id ? otrosDe(id) : [];
  const frases = id
    ? frasesListas(id, { tipo, momento: momentoDe(hoy), linea: platillo?.linea?.trim(), uno: respuestas.quedan === 1, nombre: pieza?.nombre ?? '', hoy, fecha: respuestas.fecha, enLinea: atrae.enLinea, conCarta: !!atrae.estilo, abre }) : [];
  const enSuma = id === 'suma' ? combo : null;
  const falta = enSuma ? faltaEnCombo(enSuma) : id ? faltaEnFormato(id, respuestas, otros.length, precio) : null;
  // El enlace abre lo que se anuncia: el platillo o, en «El combo», el combo.
  const seAnuncia = enSuma ? enSuma.enCarta : platillo;
  const texto = id && platillo ? textoDeFormato(id, datosDe(id), !seAnuncia || (id === 'hora' && !ofertaPuesta) ? '' : enlaceDelPlatillo(atrae.enlace, seAnuncia, atrae.platillos))
    : id && esEnLinea(id) ? textoEnLinea(datosDe(id).frase, conOrigen(atrae.enlace, 'estado'))
    : id && pieza ? textoParaAcompanar(pieza, atrae) : '';

  return { id, formatos, datosDe, fotos: id ? fotosDe(id) : sola, fotosDe, otros, combo: enSuma, frases, falta, texto, deQuien: id === 'camino' && otroEnCamino ? vanCon[0].id : (conCarta ? suFoto : deQuien)?.id ?? null };
}

/** El premio con el nombre que le puso el dueño. */
function conTitulo(a: DatosAviso | null, titulo: string | undefined): DatosAviso | null {
  const t = titulo?.trim();
  return a?.id === 'premio' && t ? { ...a, nombre: t } : a;
}

/** Para los que no llevan foto. */
let hoja: HTMLCanvasElement | null = null;
export function enBlanco(): HTMLCanvasElement {
  if (!hoja) { hoja = document.createElement('canvas'); hoja.width = hoja.height = 1; }
  return hoja;
}

interface FotoLista { cruda: Imagen | null; clara: Imagen | null }

async function traerFoto(src: string, ancho: number): Promise<FotoLista> {
  try {
    const cruda: Imagen | null = src.startsWith('blob:')
      ? await (await import('@/lib/documents/foto-lienzo')).fotoALienzo(src)
      : await (await import('@/lib/documents/estado-art')).cargarFoto(src, ancho);
    const { corregirLuz } = await import('@/lib/documents/foto-luz');
    return { cruda, clara: cruda && corregirLuz(cruda) };
  } catch {
    return { cruda: null, clara: null };
  }
}

/** Varias a la vez, en su orden; las que faltan van llegando. */
function useFotos(pedidas: readonly { src: string; ancho: number }[], luz: boolean): (Imagen | null | undefined)[] {
  const [listas, setListas] = useState<ReadonlyMap<string, FotoLista>>(() => new Map());
  const firma = JSON.stringify(pedidas.map((p) => [p.src, p.ancho]));
  const tengo = useRef(listas);
  useEffect(() => { tengo.current = listas; }, [listas]);
  useEffect(() => {
    let vivo = true;
    const claves = (JSON.parse(firma) as [string, number][]).map((p) => [JSON.stringify(p), ...p] as const);
    // Las que ya no salen se sueltan: son memoria del teléfono.
    setListas((m) => (m.size ? new Map([...m].filter(([k]) => claves.some(([q]) => q === k))) : m));
    for (const [k, src, ancho] of claves) if (!tengo.current.has(k)) void traerFoto(src, ancho).then((f) => { if (vivo) setListas((m) => new Map(m).set(k, f)); });
    return () => { vivo = false; };
  }, [firma]);
  return useMemo(() => (JSON.parse(firma) as [string, number][]).map((p) => {
    const f = listas.get(JSON.stringify(p));
    return f && (luz ? f.clara : f.cruda);
  }), [firma, listas, luz]);
}

/** Una foto lista para el lienzo, con su luz corregida: undefined = cargando, null = no hay o no se puede usar. */
function useFoto(src: string | null, ancho: number, luz = true): Imagen | null | undefined {
  const [lista, setLista] = useState<(FotoLista & { src: string; ancho: number }) | null>(null);
  useEffect(() => {
    if (!src) return;
    let vivo = true;
    void traerFoto(src, ancho).then((f) => { if (vivo) setLista({ src, ancho, ...f }); });
    return () => { vivo = false; };
  }, [ancho, src]);
  if (!src) return null;
  return lista?.src === src && lista.ancho === ancho ? (luz ? lista.clara : lista.cruda) : undefined;
}

/* El logo es el mismo para la semana, la tira y la pieza: se pide una vez. */
const logos = new Map<string, Promise<HTMLImageElement | null>>();
export function pedirLogo(restaurantId: string): Promise<HTMLImageElement | null> {
  let p = logos.get(restaurantId);
  if (!p) {
    p = import('@/lib/documents/qr-art').then((art) => art.cargarLogo(restaurantId)).catch(() => null);
    logos.set(restaurantId, p);
    // Si no llegó, la próxima pantalla lo vuelve a intentar.
    void p.then((img) => { if (!img) logos.delete(restaurantId); });
  }
  return p;
}

const sinCambios = () => () => {};

/** undefined = cargando, null = no tiene. */
export function useLogo(de: string | null): HTMLImageElement | null | undefined {
  const enNavegador = useSyncExternalStore(sinCambios, () => true, () => false);
  const [lista, setLista] = useState<{ de: string; img: HTMLImageElement | null } | null>(null);
  useEffect(() => {
    if (!de) return;
    let vivo = true;
    void pedirLogo(de).then((img) => { if (vivo) setLista({ de, img }); });
    return () => { vivo = false; };
  }, [de]);
  // En el servidor no hay lienzo donde pintar: se responde al llegar al navegador.
  if (!de) return enNavegador ? null : undefined;
  return lista?.de === de ? lista.img : undefined;
}
