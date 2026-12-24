'use client';

/* ============================================================
   EL PEDIDO ENTRE AMIGOS EN ESTE TELÉFONO (migración 223)
   ------------------------------------------------------------
   Vive dentro del carrito: mientras dura el grupo, el carrito de la carta es
   lo de esta persona en ese pedido (con su propio cajón, así que el carrito
   que ya tenía no se toca) y aquí se manda al servidor cada vez que cambia.

   · Se guarda la lista entera, no cada toque: repetir no duplica.
   · Si quien paga quita algo o cambia un precio, la lista vuelve corregida.
   · Se pregunta cómo va cada pocos segundos, solo con la carta a la vista.
   ============================================================ */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useCart } from '@/lib/cart-context';
import { useTenantPrefix } from '@/lib/tenant-client';
import { addLocalOrder, getVisitorId } from '@/lib/customer-local';
import { isKioskMode } from '@/lib/kiosk';
import { mandarTexto } from '@/lib/mandar-texto';
import {
  abrirGrupo, cancelarGrupo, darMasTiempo, enviarGrupo, guardarMiParte, quitarDelGrupo, verGrupo, type EnvioGrupo,
} from '@/lib/actions/pedido-grupo';
import {
  conArticulo, esCodigoGrupo, juntarNombres, lineasParaGrupo, limpiarPersona, mensajeInvitacion, type VistaGrupo,
} from '@/lib/pedido-grupo';
import type { CartItem } from '@/types';

interface Sesion {
  codigo: string;
  /** '' mientras no diga quién es. */
  persona: string;
  /** La última versión de su parte que conoce este teléfono; null = ninguna. */
  rev: number | null;
  desde: number;
}

export interface ParteViva {
  id: string;
  persona: string;
  esAnfitrion: boolean;
  items: CartItem[];
}

export interface GrupoValor {
  restaurantId: string;
  /** La carta ofrece «Pedir con más gente». */
  disponible: boolean;
  vista: VistaGrupo | null;
  esAnfitrion: boolean;
  esInvitado: boolean;
  /** «las 12:30», en la hora del restaurante. */
  hasta: string;
  zona: string;
  persona: string;
  /** Quien paga: lo suyo tal como está en el carrito y lo que puso cada quien. */
  partes: ParteViva[];
  /** Todos los renglones de `partes`, con claves que no chocan. */
  todo: CartItem[];
  guardado: 'listo' | 'guardando' | 'sin-red';
  /** Por qué quien está invitado ya no puede agregar; null = sí puede. */
  impedimento: string | null;
  aviso: string | null;
  cerrarAviso: () => void;
  abrir: (nombre: string, cierraAt: string) => Promise<string | null>;
  ponerPersona: (nombre: string) => void;
  mandarAlGrupo: () => ReturnType<typeof mandarTexto>;
  quitar: (parteId: string, lineId: string) => Promise<string | null>;
  masTiempo: () => Promise<string | null>;
  /** Quien lo abrió deja el grupo: lo suyo vuelve a su carrito. */
  cancelar: () => Promise<string | null>;
  /** Quien fue invitado se sale: lo suyo se quita del pedido. */
  salir: () => void;
  enviar: (pedido: Record<string, unknown>) => Promise<EnvioGrupo>;
  /** El pedido ya salió: la carta vuelve a ser la de siempre. */
  terminar: () => void;
  /** Con la lista a la vista se pregunta más seguido. */
  mirando: (si: boolean) => void;
}

const nada = async () => null;
const VACIO: GrupoValor = {
  restaurantId: '', disponible: false, vista: null, esAnfitrion: false, esInvitado: false, hasta: '', zona: 'America/Guatemala', persona: '',
  partes: [], todo: [], guardado: 'listo', impedimento: null, aviso: null, cerrarAviso: () => {}, abrir: nada, ponerPersona: () => {},
  mandarAlGrupo: async () => 'no', quitar: nada, masTiempo: nada, cancelar: nada, salir: () => {},
  enviar: async () => ({ error: 'No hay un pedido en grupo abierto.' }), terminar: () => {}, mirando: () => {},
};
const GrupoContext = createContext<GrupoValor>(VACIO);

/** Fuera de la carta (la página de pago, el panel) no hay grupo: todo vacío. */
export const useGrupo = () => useContext(GrupoContext);

/* ── Lo que recuerda el teléfono ─────────────────────────── */

const claveSesion = (restaurantId: string) => `grupo-${restaurantId}`;
const DURA_MS = 12 * 3_600_000;

function leerSesion(restaurantId: string): Sesion | null {
  try {
    const s = JSON.parse(localStorage.getItem(claveSesion(restaurantId)) ?? 'null') as Partial<Sesion> | null;
    if (!s || !esCodigoGrupo(s.codigo) || !(Date.now() - Number(s.desde) < DURA_MS)) return null;
    return { codigo: s.codigo, persona: typeof s.persona === 'string' ? s.persona : '', rev: typeof s.rev === 'number' ? s.rev : null, desde: Number(s.desde) };
  } catch {
    return null;
  }
}

function guardarSesion(restaurantId: string, s: Sesion | null) {
  try {
    if (s) localStorage.setItem(claveSesion(restaurantId), JSON.stringify(s));
    else localStorage.removeItem(claveSesion(restaurantId));
  } catch {}
}

/** Lo que se compara para saber si hay algo que guardar. */
const firma = (items: readonly { lineId: string; quantity: number; price: number }[]) =>
  items.map((i) => `${i.lineId}|${i.quantity}|${i.price}`).join('\n');

/** Lo que pusieron los demás, para notar si cambió justo al enviar. */
const firmaDeOtros = (v: VistaGrupo | null) =>
  new Map((v?.partes ?? []).filter((p) => !p.esAnfitrion).map((p) => [p.persona, firma(p.items)]));

const FINAL = new Set(['DELIVERED', 'SERVED', 'CANCEL']);

export function GrupoProvider({ children, restaurantId, restaurante, zona, disponible, activo }: {
  children: React.ReactNode;
  restaurantId: string;
  restaurante: string;
  zona: string;
  /** El restaurante lo tiene encendido y la base ya lo soporta. */
  disponible: boolean;
  /** false en la demo y las vistas previas: no hay grupos que abrir. */
  activo: boolean;
}) {
  const { items, almacen, usarAlmacen, ponerTodo, removeItem, actualizarPrecios } = useCart();
  const raiz = useTenantPrefix('/');
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [vista, setVista] = useState<VistaGrupo | null>(null);
  const [guardado, setGuardado] = useState<GrupoValor['guardado']>('listo');
  const [aviso, setAviso] = useState<string | null>(null);
  const [aLaVista, mirando] = useState(false);

  const sesionRef = useRef<Sesion | null>(null);
  const vistaRef = useRef<VistaGrupo | null>(null);
  const itemsRef = useRef<CartItem[]>([]);
  /** La firma de lo que el servidor tiene de esta persona; null = aún no se sabe. */
  const enServidor = useRef<string | null>(null);
  const guardando = useRef<Promise<boolean> | null>(null);
  const reintento = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enviando = useRef(false);

  useEffect(() => { itemsRef.current = items; }, [items]);

  const ponerSesion = useCallback((s: Sesion | null) => {
    sesionRef.current = s;
    guardarSesion(restaurantId, s);
    setSesion(s);
  }, [restaurantId]);
  const ponerVista = useCallback((v: VistaGrupo | null) => { vistaRef.current = v; setVista(v); }, []);

  /** Vuelve a la carta de siempre, con el carrito que tenía (o `llevar`). */
  const soltar = useCallback((llevar?: CartItem[]) => {
    const codigo = sesionRef.current?.codigo;
    if (reintento.current) clearTimeout(reintento.current);
    enServidor.current = null;
    ponerSesion(null);
    ponerVista(null);
    setGuardado('listo');
    usarAlmacen(null, llevar);
    if (codigo) { try { localStorage.removeItem(`cart-${restaurantId}-g-${codigo}`); } catch {} }
  }, [ponerSesion, ponerVista, restaurantId, usarAlmacen]);

  /** Deja el carrito como quedó en el servidor, sin pisar lo que se agregó
      mientras tanto: solo quita lo que ya no está y corrige precios. */
  const adoptar = useCallback((antes: readonly CartItem[], quedo: readonly { lineId: string; price: number }[]) => {
    const porLinea = new Map(quedo.map((i) => [i.lineId, i.price]));
    const fuera = new Set(antes.filter((i) => !i.rewardId && !porLinea.has(i.lineId)).map((i) => i.lineId));
    const precios = antes.flatMap((i) => {
      const p = porLinea.get(i.lineId);
      return p !== undefined && p !== i.price ? [{ lineId: i.lineId, price: p }] : [];
    });
    for (const id of fuera) removeItem(id);
    if (precios.length) actualizarPrecios(precios);
    const nuevo = new Map(precios.map((p) => [p.lineId, p.price]));
    itemsRef.current = itemsRef.current.filter((i) => !fuera.has(i.lineId))
      .map((i) => (nuevo.has(i.lineId) ? { ...i, price: nuevo.get(i.lineId)! } : i));
    if (fuera.size && !vistaRef.current?.soyAnfitrion) {
      const nombres = antes.filter((i) => fuera.has(i.lineId)).map((i) => i.name);
      setAviso(`${vistaRef.current?.anfitrion ?? 'Quien paga'} quitó ${juntarNombres(nombres)} del pedido.`);
    }
  }, [actualizarPrecios, removeItem]);

  const recibir = useCallback((v: VistaGrupo) => {
    const s = sesionRef.current;
    if (!s || s.codigo !== v.codigo) return;

    // Se perdió la respuesta al enviar, pero el pedido sí entró: es de quien
    // paga y sigue en «Pedidos».
    if (v.soyAnfitrion && v.pedido?.mio && !enviando.current) {
      const { token, orderNumber, total, createdAt } = v.pedido.mio;
      addLocalOrder(restaurantId, { token, orderNumber, total, createdAt });
      soltar();
      setAviso('Tu pedido ya se envió. Míralo en «Pedidos».');
      return;
    }

    ponerVista(v);
    const quieto = !guardando.current && (enServidor.current === null || firma(lineasParaGrupo(itemsRef.current)) === enServidor.current);
    if (v.mia && quieto && (s.rev === null || v.mia.rev > s.rev)) {
      const locales = itemsRef.current;
      if (s.rev === null && !locales.length) {
        itemsRef.current = v.mia.items;
        ponerTodo(v.mia.items);
      } else if (s.rev !== null) {
        adoptar(locales, v.mia.items);
      }
      enServidor.current = firma(v.mia.items);
      ponerSesion({ ...s, rev: v.mia.rev, persona: v.mia.persona });
    } else if (enServidor.current === null) {
      enServidor.current = firma(v.mia?.items ?? []);
      if (v.soyAnfitrion && s.persona !== v.anfitrion) ponerSesion({ ...s, persona: v.anfitrion });
    }
  }, [adoptar, ponerSesion, ponerTodo, ponerVista, restaurantId, soltar]);

  /** null = el pedido ya no existe; undefined = no hubo red. */
  const refrescar = useCallback(async (): Promise<VistaGrupo | null | undefined> => {
    const s = sesionRef.current;
    const visitorId = getVisitorId();
    if (!s || !visitorId) return null;
    let v: VistaGrupo | null;
    try {
      ({ vista: v } = await verGrupo({ restaurantId, codigo: s.codigo, visitorId }));
    } catch {
      return undefined;
    }
    if (sesionRef.current?.codigo !== s.codigo) return null;
    if (!v || v.estado === 'cancelado') {
      soltar();
      setAviso(v ? `${v.anfitrion} dejó de pedir en grupo.` : 'Ese pedido en grupo ya no está abierto.');
      return null;
    }
    recibir(v);
    return v;
  }, [recibir, restaurantId, soltar]);

  /* Al entrar: el enlace del grupo, o el que este teléfono ya tenía. El
     `?g=` se quita de la dirección (como `?mesa=`): recargar o guardar la
     página no vuelve a meter a nadie en un pedido viejo. */
  useEffect(() => {
    if (!activo || isKioskMode()) return;
    const params = new URLSearchParams(window.location.search);
    const g = params.get('g');
    if (g !== null) {
      params.delete('g');
      const qs = params.toString();
      window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? `?${qs}` : ''));
    }
    let s = leerSesion(restaurantId);
    if (esCodigoGrupo(g) && s?.codigo !== g) s = { codigo: g, persona: '', rev: null, desde: Date.now() };
    if (!s) return;
    if (!getVisitorId()) {
      setAviso('Para entrar al pedido, abre el enlace en una ventana normal, no de incógnito.');
      return;
    }
    ponerSesion(s);
    usarAlmacen(s.codigo);
    void refrescar();
    // Solo al montar: después manda lo que haga la persona.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Guardar lo de esta persona ── */
  const guardarOtraVez = useRef<() => void>(() => {});
  const guardar = useCallback((): Promise<boolean> => {
    if (guardando.current) return guardando.current;
    const tarea = (async () => {
      const s = sesionRef.current;
      const visitorId = getVisitorId();
      if (!s || !visitorId) return false;
      const locales = itemsRef.current;
      const lineas = lineasParaGrupo(locales);
      if (firma(lineas) === enServidor.current) { setGuardado('listo'); return true; }
      const r = await guardarMiParte({ restaurantId, codigo: s.codigo, visitorId, persona: s.persona, items: lineas, rev: s.rev ?? 0 })
        .catch(() => ({ error: 'red' } as Awaited<ReturnType<typeof guardarMiParte>>));
      if (sesionRef.current?.codigo !== s.codigo) return false;

      if (r.error && (!r.motivo || r.motivo === 'enviando')) {
        // La red, o el pedido saliendo en este instante: se vuelve a intentar.
        setGuardado('sin-red');
        if (reintento.current) clearTimeout(reintento.current);
        reintento.current = setTimeout(() => guardarOtraVez.current(), 4000);
        return false;
      }
      if (r.error) {
        // No entró (ya cerró, ya se envió…): la lista vuelve a lo que sí quedó.
        const v = await verGrupo({ restaurantId, codigo: s.codigo, visitorId }).catch(() => null);
        const quedo = v?.vista?.mia?.items ?? [];
        enServidor.current = firma(quedo);
        itemsRef.current = quedo;
        ponerTodo(quedo);
        if (v?.vista) ponerVista(v.vista);
        setAviso(`No se agregó: ${r.error.charAt(0).toLowerCase()}${r.error.slice(1)}`);
        setGuardado('listo');
        return false;
      }
      const quedo = r.items ?? [];
      adoptar(locales, quedo);
      enServidor.current = firma(quedo);
      ponerSesion({ ...s, rev: r.rev ?? s.rev, persona: r.persona ?? s.persona });
      setGuardado('listo');
      return true;
    })();
    guardando.current = tarea;
    return tarea.finally(() => { guardando.current = null; });
  }, [adoptar, ponerSesion, ponerTodo, ponerVista, restaurantId]);
  useEffect(() => { guardarOtraVez.current = () => { void guardar(); }; }, [guardar]);

  const codigo = sesion?.codigo ?? null;
  const persona = sesion?.persona ?? '';
  const listoParaGuardar = !!vista && !!persona && almacen === codigo && vista.estado !== 'enviado';
  useEffect(() => {
    if (!listoParaGuardar || enServidor.current === null) return;
    if (firma(lineasParaGrupo(items)) === enServidor.current) return;
    setGuardado('guardando');
    // Un respiro: quien toca «+» tres veces manda una sola lista.
    const t = setTimeout(async () => {
      // Si ya había una en camino, espera y manda lo que cambió después.
      if (guardando.current) await guardando.current.catch(() => {});
      void guardar();
    }, 450);
    return () => clearTimeout(t);
  }, [items, listoParaGuardar, guardar]);

  /* ── Preguntar cómo va ── */
  const quieta = !!vista?.pedido && FINAL.has(vista.pedido.estado);
  useEffect(() => {
    if (!codigo || quieta) return;
    const tic = () => { if (document.visibilityState === 'visible') void refrescar(); };
    const id = setInterval(tic, aLaVista ? 5_000 : 20_000);
    if (aLaVista) tic();
    document.addEventListener('visibilitychange', tic);
    window.addEventListener('online', tic);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tic);
      window.removeEventListener('online', tic);
    };
  }, [codigo, quieta, aLaVista, refrescar]);

  /* ── Lo que hace la persona ── */
  const abrir = useCallback(async (nombre: string, cierraAt: string): Promise<string | null> => {
    const visitorId = getVisitorId();
    if (!visitorId) return 'Tu navegador no deja guardar datos. Abre la carta en una ventana normal, no de incógnito.';
    const llevar = itemsRef.current;
    const r = await abrirGrupo({ restaurantId, visitorId, nombre, cierraAt, items: lineasParaGrupo(llevar) })
      .catch(() => ({ error: 'No hay conexión. Inténtalo de nuevo.', vista: undefined }));
    if (!r.vista) return r.error ?? 'No se pudo abrir el pedido.';
    enServidor.current = firma(r.vista.mia?.items ?? []);
    ponerSesion({ codigo: r.vista.codigo, persona: r.vista.anfitrion, rev: r.vista.mia?.rev ?? null, desde: Date.now() });
    ponerVista(r.vista);
    usarAlmacen(r.vista.codigo, llevar);
    return null;
  }, [ponerSesion, ponerVista, restaurantId, usarAlmacen]);

  const ponerPersona = useCallback((nombre: string) => {
    const s = sesionRef.current;
    const limpio = limpiarPersona(nombre);
    if (s && limpio) ponerSesion({ ...s, persona: limpio });
  }, [ponerSesion]);

  const mandarAlGrupo = useCallback(async () => {
    const v = vistaRef.current;
    if (!v) return 'no' as const;
    return mandarTexto(mensajeInvitacion(restaurante, conArticulo(v.cierraAt, zona), `${window.location.origin}${raiz}?g=${v.codigo}`));
  }, [raiz, restaurante, zona]);

  const conRef = useCallback(async (hacer: (ref: { restaurantId: string; codigo: string; visitorId: string }) => Promise<{ vista?: VistaGrupo; error?: string }>) => {
    const s = sesionRef.current;
    const visitorId = getVisitorId();
    if (!s || !visitorId) return 'Ese pedido en grupo ya no está abierto.';
    const r = await hacer({ restaurantId, codigo: s.codigo, visitorId }).catch(() => ({ error: 'No hay conexión. Inténtalo de nuevo.', vista: undefined }));
    if (r.vista) recibir(r.vista);
    return r.error ?? null;
  }, [recibir, restaurantId]);

  const quitar = useCallback(async (parteId: string, lineId: string) => {
    const mia = vistaRef.current?.partes.find((p) => p.id === parteId)?.esAnfitrion ?? parteId === 'yo';
    if (mia) { removeItem(lineId); return null; }
    return conRef((ref) => quitarDelGrupo({ ...ref, parteId, lineId }));
  }, [conRef, removeItem]);

  const masTiempo = useCallback(() => conRef(darMasTiempo), [conRef]);

  const cancelar = useCallback(async () => {
    const error = await conRef(cancelarGrupo);
    if (!error) soltar(itemsRef.current);
    return error;
  }, [conRef, soltar]);

  const salir = useCallback(() => {
    const s = sesionRef.current;
    const visitorId = getVisitorId();
    if (s?.rev && visitorId && vistaRef.current?.estado === 'abierto') {
      void guardarMiParte({ restaurantId, codigo: s.codigo, visitorId, persona: s.persona, items: [], rev: s.rev }).catch(() => {});
    }
    soltar();
  }, [restaurantId, soltar]);

  const enviar = useCallback(async (pedido: Record<string, unknown>): Promise<EnvioGrupo> => {
    const s = sesionRef.current;
    const visitorId = getVisitorId();
    if (!s || !visitorId) return { error: 'Ese pedido en grupo ya no está abierto.' };
    enviando.current = true;
    try {
      // Lo último que tocó quien paga tiene que ir en el pedido.
      if (guardando.current) await guardando.current.catch(() => {});
      if (firma(lineasParaGrupo(itemsRef.current)) !== enServidor.current && !(await guardar())) {
        return { error: 'No se pudo guardar lo tuyo. Revisa tu conexión e inténtalo de nuevo.' };
      }
      // Nadie envía algo que no ha visto: si justo ahora alguien agregó, se dice quién.
      const visto = firmaDeOtros(vistaRef.current);
      const fresca = await refrescar();
      if (fresca === undefined) return { error: 'No hay conexión. Tu pedido no se ha enviado; inténtalo de nuevo.' };
      if (fresca === null) return { error: 'Ese pedido en grupo ya no está abierto.' };
      if (!fresca.pedido) {
        const ahora = firmaDeOtros(fresca);
        const cambio = [...new Set([...visto.keys(), ...ahora.keys()])].filter((p) => visto.get(p) !== ahora.get(p));
        if (cambio.length) {
          return { cambio: true, error: `${juntarNombres(cambio)} acaba${cambio.length > 1 ? 'n' : ''} de cambiar lo suyo. Revisa la lista y envía otra vez.` };
        }
      }
      const r = await enviarGrupo({ restaurantId, codigo: s.codigo, visitorId, version: fresca.version, pedido });
      if (r.error) void refrescar();
      return r;
    } catch {
      return { error: 'No hay conexión. Toca «Enviar pedido» otra vez: si ya entró, no se repite.' };
    } finally {
      enviando.current = false;
    }
  }, [guardar, refrescar, restaurantId]);

  const terminar = useCallback(() => soltar(), [soltar]);
  const cerrarAviso = useCallback(() => setAviso(null), []);

  const valor = useMemo<GrupoValor>(() => {
    const esAnfitrion = !!vista?.soyAnfitrion;
    const esInvitado = !!vista && !vista.soyAnfitrion;
    const partes: ParteViva[] = !vista || !esAnfitrion ? [] : [
      ...(items.length ? [{ id: 'yo', persona: vista.anfitrion, esAnfitrion: true, items }] : []),
      ...vista.partes.filter((p) => !p.esAnfitrion),
    ];
    return {
      restaurantId, disponible: disponible && activo, vista, esAnfitrion, esInvitado,
      hasta: vista ? conArticulo(vista.cierraAt, zona) : '', zona, persona,
      partes,
      todo: partes.flatMap((p) => p.items.map((i) => (p.esAnfitrion ? i : { ...i, lineId: `${p.id}/${i.lineId}` }))),
      guardado,
      impedimento: !esInvitado || !vista ? null
        : vista.estado === 'enviado' || vista.estado === 'enviando' ? `${vista.anfitrion} ya mandó el pedido`
        : vista.vencido ? 'Ya cerró la hora para agregar' : null,
      aviso, cerrarAviso, abrir, ponerPersona, mandarAlGrupo, quitar, masTiempo, cancelar, salir, enviar, terminar, mirando,
    };
  }, [restaurantId, vista, items, disponible, activo, zona, persona, guardado, aviso, cerrarAviso, abrir, ponerPersona, mandarAlGrupo, quitar, masTiempo, cancelar, salir, enviar, terminar]);

  return <GrupoContext.Provider value={valor}>{children}</GrupoContext.Provider>;
}
