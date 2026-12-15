'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { syncRealtimeAuth } from '@/lib/supabase/realtime-auth';
import { transicionCocina, reimprimirCopiaCocina, type AccionCocina } from '@/lib/actions/cocina';
import { isAudioUnlocked, loadSoundSettings, playKitchenAttentionSound, playKitchenSound, primeAudio } from '@/lib/sounds';
import { remainingQuantity, type OrderWithItems } from '@/lib/db/orders';
import type { OrderItem } from '@/types';
import { esDeMesaSinConfirmar } from '@/lib/pedido/mesa-qr';
import type { FalloDeImpresion } from '@/lib/db/print-stations';
import { etiquetaDeMesa } from '@/lib/mesa';
import { shortOrderNumber } from '@/lib/order-number';
import { enEspera } from '@/lib/programados';
import { useServiceMode } from '@/components/admin/service-mode';
import { Icon } from '@/components/icons';
import { AvisoFlotante, type TonoAviso } from '@/components/ui/aviso-flotante';
import {
  PASE, GENERAL, etapaDe, estacionDe, lineasVivas, ultimaAnulacion, opcionesDe, alergenosDe,
  agruparPreparaciones, type Etapa, type EstacionCocina,
} from '@/lib/cocina/tablero';
import {
  hayComandaOlvidada, lineasResueltas, PLAZO_LINEA_MS, RECORDATORIO_MS, type LineaEnCamino,
} from '@/lib/cocina/toques';
import styles from './kitchen-display.module.css';

type Props = {
  restaurantId: string;
  initialOrders: OrderWithItems[];
  estaciones: EstacionCocina[];
  fallos: Record<string, FalloDeImpresion[]>;
  rondas: Record<string, number>;
  yellowMin: number;
  redMin: number;
  confirmFirst: boolean;
  scheme: 'light' | 'dark';
  /** A dónde lleva «← Pedidos». */
  pedidosHref: string;
  /** Hora del servidor al leer: el reloj de cada comanda sale ya puesto. */
  ahoraInicial: number;
};

/* Los mismos nombres que Pedidos › Ahora (2026-12-12): un pedido se llama igual en las dos pantallas. */
const etapas = { todas: 'Todas', espera: 'Nuevos', preparacion: 'En cocina', pase: 'Listos' } as const;
type Filtro = keyof typeof etapas;
type Comando = {
  pedido: OrderWithItems; accion: AccionCocina; lineas?: string[]; marca?: string | null;
};
type Aviso = { tono: TonoAviso; titulo: string; detalle?: string; deshacer?: Comando };
type Copia = { pedido: OrderWithItems; fallo: FalloDeImpresion };

function minutos(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s >= 172_800) return Math.floor(s / 86_400) + ' días';
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return (h > 0 ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0');
}

function useRelojCocina(desde: string | null, etapa: Etapa, amarillo: number, rojo: number, ahoraInicial: number) {
  /* Arranca con la hora del servidor: así el tiempo ya está en el primer
     pintado y no pasa de «—» a «12:03» cambiando de ancho (P0-5). */
  const [ahora, setAhora] = useState<number | null>(ahoraInicial);
  useEffect(() => {
    if (!desde) return;
    const primero = setTimeout(() => setAhora(Date.now()), 0);
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => { clearTimeout(primero); clearInterval(reloj); };
  }, [desde]);
  const transcurrido = ahora !== null && desde ? ahora - Date.parse(desde) : null;
  const tono: 'ok' | 'alerta' | 'aviso' | undefined = etapa === 'pase'
    ? 'ok'
    : transcurrido !== null && transcurrido >= rojo * 60_000
      ? 'alerta'
      : transcurrido !== null && transcurrido >= amarillo * 60_000
        ? 'aviso'
        : undefined;
  const nombre = etapa === 'pase' ? 'Esperando salida' : etapa === 'espera' ? 'Desde el pedido' : 'En preparación';
  const etiqueta = `${desde ? nombre : 'Sin hora de aceptación'}${tono === 'alerta' ? ' · retraso' : tono === 'aviso' ? ' · atención' : ''}`;
  return { transcurrido, tono, etiqueta };
}

const BandaEstado = memo(function BandaEstado({
  desde, etapa, amarillo, rojo, ahoraInicial, onTono,
}: {
  desde: string | null; etapa: Etapa; amarillo: number; rojo: number; ahoraInicial: number;
  onTono?: (tono: 'alerta' | 'aviso' | 'pase' | 'espera' | 'preparacion') => void;
}) {
  const { transcurrido, tono, etiqueta } = useRelojCocina(desde, etapa, amarillo, rojo, ahoraInicial);
  useEffect(() => {
    if (!onTono) return;
    if (etapa === 'pase') onTono('pase');
    else if (tono === 'alerta') onTono('alerta');
    else if (tono === 'aviso') onTono('aviso');
    else if (etapa === 'espera') onTono('espera');
    else onTono('preparacion');
  }, [etapa, tono, onTono]);

  const icono = etapa === 'pase' ? 'checkCircle' : tono === 'alerta' ? 'alertCircle' : 'clock';
  return (
    <div className={styles.bandaEstado}>
      <span className={styles.bandaEtiqueta}>
        <Icon name={icono} size={15} aria-hidden />
        <span>{etiqueta}</span>
      </span>
      <time className={styles.relojTiempo}>{transcurrido == null ? '—' : minutos(transcurrido)}</time>
    </div>
  );
});

function ordenarInicial(ordenes: OrderWithItems[]): string[] {
  const cerrada = (o: OrderWithItems) => etapaDe(o) === 'cancelada' || etapaDe(o) === 'salida';
  return [...ordenes].sort((a, b) => Number(cerrada(a)) - Number(cerrada(b))).map((o) => o.id);
}

function nombrePedido(o: OrderWithItems) {
  if (o.order_type === 'DINE_IN') return etiquetaDeMesa(o);
  return o.order_type === 'PICKUP' ? 'Para llevar' : 'A domicilio';
}

/* El esquema del tablero sigue al interruptor claro/oscuro del panel EN
   VIVO. El servidor lo manda al cargar, pero el interruptor solo cambia
   <html data-scheme>: sin esto, al cambiar de tema estando en Cocina el
   tablero se quedaba con las reglas del esquema anterior sobre la paleta
   nueva hasta recargar. */
function useEsquemaDelPanel(inicial: 'light' | 'dark'): 'light' | 'dark' {
  const [esquema, setEsquema] = useState(inicial);
  useEffect(() => {
    const html = document.documentElement;
    const leer = () => setEsquema(html.dataset.scheme === 'dark' ? 'dark' : 'light');
    leer();
    const mo = new MutationObserver(leer);
    mo.observe(html, { attributes: true, attributeFilter: ['data-scheme'] });
    return () => mo.disconnect();
  }, []);
  return esquema;
}

/** Hora de un toque. Solo se llama desde manejadores de eventos. */
const horaDelToque = () => Date.now();

/** Cuánto se considera eco propio un evento en vivo de un pedido recién tocado. */
const ECO_PROPIO_MS = 4000;

export default function KitchenDisplay({
  restaurantId, initialOrders, estaciones, fallos, rondas, yellowMin, redMin, confirmFirst, scheme: schemeInicial, pedidosHref, ahoraInicial,
}: Props) {
  const scheme = useEsquemaDelPanel(schemeInicial);
  const router = useRouter();
  const modo = useServiceMode();
  const [seleccion, setSeleccion] = useState(PASE);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [ordenFijo, setOrdenFijo] = useState(() => ordenarInicial(initialOrders));
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [copia, setCopia] = useState<Copia | null>(null);
  const [resumenAbierto, setResumenAbierto] = useState(false);
  const [pendientes, setPendientes] = useState<string[]>([]);
  /* Cada pedido tiene su cola: un toque seguido espera al anterior en vez
     de perderse (auditoría 12-dic, P0-7). */
  const colas = useRef(new Map<string, Promise<void>>());
  const [lineasEnCamino, setLineasEnCamino] = useState<ReadonlyMap<string, LineaEnCamino>>(() => new Map());
  const [online, setOnline] = useState(true);
  /* Tres estados y no dos: «conectando» no pinta nada. Antes arrancaba en
     «no en vivo», el servidor pintaba el aviso de respaldo y al conectar
     desaparecía, y el tablero subía 54 px (auditoría 12-dic, P0-5). */
  const [conexion, setConexion] = useState<'conectando' | 'viva' | 'respaldo'>('conectando');
  const vivo = conexion === 'viva';
  useEffect(() => {
    const t = setTimeout(() => setConexion((c) => (c === 'conectando' ? 'respaldo' : c)), 10_000);
    return () => clearTimeout(t);
  }, []);
  const vivoRef = useRef(false);
  useEffect(() => { vivoRef.current = vivo; }, [vivo]);
  const [silencio, setSilencio] = useState(false);
  const [sonido, setSonido] = useState('');
  const [audioListo, setAudioListo] = useState(true);
  useEffect(() => { setAudioListo(isAudioUnlocked()); }, []);
  const [mas, setMas] = useState(false);
  const ajustes = useRef(loadSoundSettings());
  const muteKey = 'leogin:cocina:silencio:' + restaurantId;

  const porEstacion = useMemo(() => {
    const nombres = new Map(estaciones.map((e) => [e.id, e.name]));
    for (const o of initialOrders) {
      for (const l of o.items) {
        const id = estacionDe(l);
        if (!nombres.has(id)) nombres.set(id, id === GENERAL ? 'Cocina general' : 'Estación retirada');
      }
    }
    return nombres;
  }, [estaciones, initialOrders]);
  const porPuesto = porEstacion.size > 1;
  const estacion = porPuesto && porEstacion.has(seleccion) ? seleccion : PASE;

  useEffect(() => {
    setOrdenFijo((antes) => {
      const conocidos = new Set(antes);
      const nuevos = initialOrders.filter((o) => !conocidos.has(o.id)).map((o) => o.id);
      return nuevos.length ? [...antes, ...nuevos] : antes;
    });
  }, [initialOrders]);

  const [relojProgramados, setRelojProgramados] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelojProgramados(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const ordenes = useMemo(() => {
    const ahora = new Date(relojProgramados);
    const mapa = new Map(initialOrders.filter((o) => !enEspera(o, ahora)).map((o) => [o.id, o]));
    const vistos = new Set(ordenFijo);
    return [...ordenFijo.flatMap((id) => mapa.get(id) ?? []), ...[...mapa.values()].filter((o) => !vistos.has(o.id))];
  }, [initialOrders, ordenFijo, relojProgramados]);

  useEffect(() => { ordenesRef.current = ordenes; }, [ordenes]);

  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimaLectura = useRef(0);
  /* Pedidos que esta pantalla acaba de tocar, con la hora del toque. */
  const propios = useRef(new Map<string, number>());
  const refreshSoon = useCallback(() => {
    if (refreshTimer.current) return;
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      ultimaLectura.current = Date.now();
      if (navigator.onLine) router.refresh();
    }, Math.max(0, 2500 - (Date.now() - ultimaLectura.current)));
  }, [router]);

  useEffect(() => {
    setOnline(navigator.onLine);
    try { setSilencio(localStorage.getItem(muteKey) === '1'); } catch { /* preferencia opcional */ }
    function red() { setOnline(navigator.onLine); if (navigator.onLine) refreshSoon(); }
    window.addEventListener('online', red);
    window.addEventListener('offline', red);
    window.addEventListener('focus', refreshSoon);
    let tick = 0;
    const respaldo = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      tick += 1;
      if (!vivoRef.current || tick % 5 === 0) refreshSoon();
    }, 25_000);
    return () => {
      window.removeEventListener('online', red);
      window.removeEventListener('offline', red);
      window.removeEventListener('focus', refreshSoon);
      clearInterval(respaldo);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
    };
  }, [muteKey, refreshSoon]);

  const silencioRef = useRef(false);
  useEffect(() => { silencioRef.current = silencio; }, [silencio]);
  const anunciadas = useRef(new Set(initialOrders.map((o) => o.id)));
  const canceladas = useRef(new Set(initialOrders.filter((o) => o.status === 'CANCEL').map((o) => o.id)));
  const sonar = useCallback((atencion = false) => {
    const { kitchenVolume, kitchenRepeat } = ajustes.current;
    if (silencioRef.current || kitchenVolume === 0) return;
    if (!isAudioUnlocked()) { setAudioListo(false); return; }
    if (atencion) playKitchenAttentionSound(kitchenVolume);
    else playKitchenSound(kitchenVolume, kitchenRepeat);
  }, []);

  /* Una comanda nueva suena venga por donde venga: el canal en vivo o la
     lectura de respaldo cuando el canal se cayó (auditoría 12-dic, P0-6). */
  const confirmFirstRef = useRef(confirmFirst);
  useEffect(() => { confirmFirstRef.current = confirmFirst; }, [confirmFirst]);
  const anunciar = useCallback((o: OrderWithItems, reciente: boolean) => {
    if (o.status !== 'PREP' && (confirmFirstRef.current || o.status !== 'NEW')) return;
    if (esDeMesaSinConfirmar(o)) return;
    if (anunciadas.current.has(o.id)) return;
    anunciadas.current.add(o.id);
    if (!reciente) return;
    setAviso({ tono: 'info', titulo: 'Comanda nueva · ' + nombrePedido(o), detalle: shortOrderNumber(o.order_number) });
    sonar();
  }, [sonar]);

  useEffect(() => {
    const ahora = new Date();
    for (const o of initialOrders) if (!enEspera(o, ahora)) anunciar(o, true);
  }, [initialOrders, anunciar]);

  /* Mientras una comanda nueva siga sin aceptar pasado un minuto, se
     recuerda cada 45 s: la que llegó sin que nadie la viera no se queda ahí. */
  const ordenesRef = useRef<OrderWithItems[]>([]);
  useEffect(() => {
    const id = setInterval(() => {
      if (hayComandaOlvidada(ordenesRef.current, Date.now())) sonar(true);
    }, RECORDATORIO_MS);
    return () => clearInterval(id);
  }, [sonar]);

  /* Un plato tocado deja de estar «en camino» cuando la lectura lo confirma. */
  useEffect(() => {
    setLineasEnCamino((antes) => lineasResueltas(antes, initialOrders, Date.now()));
  }, [initialOrders]);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    const { ready, stop: stopAuth } = syncRealtimeAuth(supabase);
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let terminado = false;
    let conectadoDesde = Infinity;
    void ready.then(() => {
      if (terminado) return;
      canal = supabase.channel('cocina-' + restaurantId + '-' + crypto.randomUUID().slice(0, 8))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'restaurant_id=eq.' + restaurantId }, (evento) => {
          /* El eco de lo que esta pantalla acaba de tocar no pide otra
             lectura: ya la pidió la acción (auditoría 12-dic, P0-2). */
          const id = (evento.new as { id?: string } | null)?.id ?? (evento.old as { id?: string } | null)?.id;
          const propio = id ? propios.current.get(id) : undefined;
          if (!(propio && Date.now() - propio < ECO_PROPIO_MS)) refreshSoon();
          if (evento.eventType === 'DELETE') return;
          const o = evento.new as OrderWithItems;
          const reciente = Date.parse(evento.commit_timestamp) >= conectadoDesde - 2000;
          if (o.status === 'CANCEL' && !canceladas.current.has(o.id) && o.accepted_at) {
            canceladas.current.add(o.id);
            if (reciente) sonar(true);
          }
          anunciar(o, reciente);
        })
        .subscribe((estado) => {
          conectadoDesde = estado === 'SUBSCRIBED' ? Date.now() : Infinity;
          setConexion(estado === 'SUBSCRIBED' ? 'viva' : 'respaldo');
          if (estado === 'SUBSCRIBED') refreshSoon();
        });
    });
    return () => { terminado = true; if (canal) void supabase.removeChannel(canal); stopAuth(); };
  }, [restaurantId, refreshSoon, sonar, anunciar]);

  function alternarSilencio() {
    setSilencio(!silencio);
    try { localStorage.setItem(muteKey, silencio ? '0' : '1'); } catch { /* preferencia opcional */ }
  }

  async function probarSonido() {
    primeAudio();
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (!isAudioUnlocked()) { setAudioListo(false); setSonido('Sonido bloqueado. Los avisos visuales siguen activos.'); return; }
    const { kitchenVolume, kitchenRepeat } = ajustes.current;
    playKitchenSound(kitchenVolume || 0.5, kitchenRepeat, { force: true });
    setAudioListo(true);
    setSonido('Prueba de sonido reproducida.');
  }

  async function actuar(cmd: Comando): Promise<void> {
    if (!online) return;
    const { pedido, accion, lineas = [] } = cmd;
    /* Marcar o reabrir platos cambia la línea al instante y no bloquea la
       comanda; aceptar, dar salida o confirmar anulaciones sí la bloquean. */
    const porLinea = (accion === 'preparar' || accion === 'reabrir') && lineas.length > 0;
    const desde = horaDelToque();
    propios.current.set(pedido.id, desde);
    if (porLinea) {
      setLineasEnCamino((antes) => {
        const siguiente = new Map(antes);
        for (const id of lineas) siguiente.set(id, { lista: accion === 'preparar', desde });
        return siguiente;
      });
    } else {
      setPendientes((antes) => [...antes, pedido.id]);
    }
    const previa = colas.current.get(pedido.id) ?? Promise.resolve();
    const esta = previa.then(() => enviarComando(cmd, porLinea));
    colas.current.set(pedido.id, esta);
    try { await esta; } finally {
      if (colas.current.get(pedido.id) === esta) colas.current.delete(pedido.id);
    }
  }

  async function enviarComando({ pedido, accion, lineas = [], marca = null }: Comando, porLinea: boolean) {
    const soltarLineas = () => setLineasEnCamino((antes) => {
      const siguiente = new Map(antes);
      for (const id of lineas) siguiente.delete(id);
      return siguiente;
    });
    try {
      propios.current.set(pedido.id, Date.now());
      const r = await transicionCocina(restaurantId, pedido.id, accion, lineas, marca);
      if ('error' in r) {
        if (porLinea) soltarLineas();
        setAviso({ tono: 'error', titulo: 'No se pudo marcar', detalle: r.error });
        refreshSoon();
        return;
      }
      /* Qué pasó en el título (corto) y el detalle debajo: maqueta del
         aviso, 2026-12-14. */
      const mensajes: Record<AccionCocina, [string, string?]> = {
        aceptar: ['aceptada', 'Comenzó el tiempo de preparación.'],
        preparar: r.estado === 'READY' ? ['lista para salir'] : ['parte lista', 'Las demás líneas siguen en cocina.'],
        reabrir: ['preparación reabierta'],
        salida: ['salida confirmada', 'Servicio ya la puede llevar.'],
        anulacion: r.estado === 'READY' ? ['anulación confirmada', 'El pedido está listo para salir.'] : ['anulación confirmada'],
      };
      const [que, detalle] = mensajes[accion];
      setAviso({
        tono: 'ok',
        titulo: nombrePedido(pedido) + ' · ' + que,
        detalle,
        deshacer: accion === 'preparar' && r.marca && r.lineas?.length
          ? { pedido, accion: 'reabrir', lineas: r.lineas, marca: r.marca } : undefined,
      });
      refreshSoon();
    } catch {
      if (porLinea) soltarLineas();
      setAviso({ tono: 'error', titulo: 'Se perdió la conexión', detalle: 'Revisa la comanda antes de volver a marcarla.' });
      refreshSoon();
    } finally {
      if (porLinea) {
        setTimeout(() => setLineasEnCamino((antes) => lineasResueltas(antes, ordenesRef.current, Date.now())), PLAZO_LINEA_MS + 100);
      } else {
        setPendientes((antes) => {
          const i = antes.indexOf(pedido.id);
          return i < 0 ? antes : [...antes.slice(0, i), ...antes.slice(i + 1)];
        });
      }
    }
  }

  const anulaciones = useMemo(() => ordenes.flatMap((o) => {
    const marca = ultimaAnulacion(o);
    return marca && (!o.cocina_anulacion_vista_at || o.cocina_anulacion_vista_at < marca) ? [{ o, marca }] : [];
  }), [ordenes]);
  const pendienteDeConfirmar = useMemo(() => new Set(anulaciones.map(({ o }) => o.id)), [anulaciones]);
  const cerradaEnTablero = (o: OrderWithItems) => etapaDe(o) === 'cancelada' || etapaDe(o) === 'salida';

  const delPuesto = useMemo(() => ordenes.filter((o) =>
    !(etapaDe(o) === 'cancelada' && !pendienteDeConfirmar.has(o.id)) &&
    (estacion === PASE || o.items.some((l) => estacionDe(l) === estacion)),
  ), [ordenes, estacion, pendienteDeConfirmar]);

  const conteoEtapas = useMemo(() => {
    const c = { todas: delPuesto.length, espera: 0, preparacion: 0, pase: 0 };
    for (const o of delPuesto) {
      const e = etapaDe(o);
      if (e === 'espera' || e === 'preparacion' || e === 'pase') c[e] += 1;
    }
    return c;
  }, [delPuesto]);

  const visibles = useMemo(() => ordenes.filter((o) =>
    (filtro === 'todas' || etapaDe(o) === filtro) &&
    !(filtro === 'todas' && etapaDe(o) === 'cancelada' && !pendienteDeConfirmar.has(o.id)) &&
    (estacion === PASE || o.items.some((l) => estacionDe(l) === estacion)))
    .sort((a, b) => Number(cerradaEnTablero(a)) - Number(cerradaEnTablero(b))),
  [ordenes, filtro, estacion, pendienteDeConfirmar]);

  const abiertas = ordenes.filter((o) => ['espera', 'preparacion', 'pase'].includes(etapaDe(o)));

  async function confirmarTodas() {
    for (const { o, marca } of anulaciones) {
      if (pendientes.includes(o.id)) continue;
      await actuar({ pedido: o, accion: 'anulacion', marca });
    }
  }

  const grupos = useMemo(() => agruparPreparaciones(ordenes, estacion), [ordenes, estacion]);
  const totalAgrupado = useMemo(() => grupos.reduce((s, g) => s + g.cantidad, 0), [grupos]);
  const etapasVisibles = (Object.keys(etapas) as Filtro[]).filter((f) => f === 'todas' || f === filtro || conteoEtapas[f] > 0);

  return (
    <section className={styles.cocina} data-esquema={scheme} aria-label="Tablero de Cocina">
      <h1 className="sr-only">Cocina</h1>

      <header className={styles.cabeceraBarra}>
        {/* Fila 1: estaciones (si hay) o filtros directos + resumen + sonido + «⋯» */}
        <div className={styles.fila}>
          {/* El camino de vuelta cuando no hay pestañas encima (pantalla
              completa, aparato de cocina): antes no había forma de salir de
              Cocina (auditoría 12-dic, P0-10). Con las pestañas a la vista
              sería un segundo camino al mismo sitio. */}
          {!modo?.conPestanas && <Link
            href={pedidosHref}
            className={`${styles.boton} ${styles.volver}`}
            onClick={() => { if (modo?.active) modo.toggle(); }}
          >
            <Icon name="chevronLeft" size={17} aria-hidden />
            Pedidos
          </Link>}
          {porPuesto ? (
            <nav className={styles.deslizable} aria-label="Pase y estaciones">
              <button type="button" className={styles.pildora} aria-pressed={estacion === PASE}
                onClick={() => { setSeleccion(PASE); setFiltro('todas'); }}>
                Pase{abiertas.length > 0 ? <> <span className={styles.cuenta}>· {abiertas.length}</span></> : null}
              </button>
              {[...porEstacion].map(([id, nombre]) => {
                const n = abiertas.filter((o) => lineasVivas(o, id).some((l) => !l.cocina_preparada_at)).length;
                return (
                  <button key={id} type="button" className={styles.pildora} aria-pressed={estacion === id}
                    onClick={() => { setSeleccion(id); setFiltro('todas'); }}>
                    {nombre}{n > 0 ? <> <span className={styles.cuenta}>· {n}</span></> : null}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav className={styles.deslizable} aria-label="Filtrar por etapa">
              {etapasVisibles.map((f) => (
                <button key={f} type="button" className={styles.pildora} aria-pressed={filtro === f}
                  onClick={() => setFiltro(f)}>
                  {etapas[f]}
                  {conteoEtapas[f] > 0 && <span className={styles.cuenta}>{conteoEtapas[f]}</span>}
                </button>
              ))}
            </nav>
          )}

          <div className={styles.herramientas}>
            <button
              type="button"
              className={styles.iconoBtn}
              onClick={() => setResumenAbierto(true)}
              aria-label="Preparaciones agrupadas y demoras"
            >
              <Icon name="list" size={16} aria-hidden />
              <span>Agrupado{totalAgrupado > 0 ? ` · ${totalAgrupado}` : ''}</span>
            </button>
            <button
              type="button"
              className={styles.iconoBtn}
              data-alerta={silencio || !audioListo ? '1' : undefined}
              onClick={() => { if (silencio) alternarSilencio(); else void probarSonido(); }}
              aria-label={silencio ? 'Reactivar avisos sonoros' : !audioListo ? 'Activar sonido en este aparato' : 'Sonido de cocina'}
              title={silencio ? 'Avisos silenciados' : !audioListo ? 'Activar sonido' : 'Sonido activo'}
            >
              <Icon name="volume" size={17} aria-hidden />
            </button>
            <button
              type="button"
              className={styles.iconoBtn}
              aria-expanded={mas}
              aria-controls="cocina-mas"
              aria-label="Más opciones de Cocina"
              onClick={() => setMas(!mas)}
            >
              <Icon name="more" size={18} aria-hidden />
            </button>
          </div>
        </div>

        {/* Fila 2 solo si hay estaciones múltiples y más de 1 etapa con pedidos */}
        {porPuesto && etapasVisibles.length > 1 && (
          <nav className={styles.deslizable} aria-label="Filtrar por etapa">
            {etapasVisibles.map((f) => (
              <button key={f} type="button" className={styles.pildora} aria-pressed={filtro === f}
                onClick={() => setFiltro(f)}>
                {etapas[f]}
                {conteoEtapas[f] > 0 && <span className={styles.cuenta}>{conteoEtapas[f]}</span>}
              </button>
            ))}
          </nav>
        )}
      </header>

      {mas && (
        <div id="cocina-mas" className={styles.mas}>
          <div className={styles.acciones}>
            <button type="button" className={styles.boton} onClick={() => void probarSonido()}>Probar sonido</button>
            <button type="button" className={styles.boton} aria-pressed={silencio} onClick={alternarSilencio}>
              {silencio ? 'Reactivar avisos' : 'Silenciar avisos'}
            </button>
            {modo && !modo.active && (
              <button type="button" className={styles.boton} onClick={modo.toggle}>Modo servicio</button>
            )}
          </div>
          {sonido && <p className={styles.menor} role="status">{sonido}</p>}
        </div>
      )}

      {(
        (online && conexion === 'respaldo') || !online || silencio || !audioListo || (!mas && !!sonido) || anulaciones.length > 0
      ) && (
        <div className={styles.avisos}>
          {!online && (
            <div className={styles.aviso} data-tono="aviso" role="status">
              <span className={styles.avisoTexto}>Última vista conservada. Reconecta para actualizar el tablero.</span>
            </div>
          )}
          {online && conexion === 'respaldo' && (
            <div className={styles.aviso} data-tono="aviso" role="status">
              <span className={styles.avisoTexto}>Actualización de respaldo: las comandas pueden tardar unos segundos más.</span>
            </div>
          )}
          {silencio ? (
            <div className={styles.aviso} data-tono="aviso">
              <strong className={styles.avisoTexto} role="status">Avisos sonoros en silencio.</strong>
              <button type="button" className={styles.boton} onClick={alternarSilencio}>Reactivar avisos</button>
            </div>
          ) : !audioListo ? (
            <div className={styles.aviso} data-tono="aviso">
              <strong className={styles.avisoTexto} role="status">{sonido || 'El sonido está apagado en este aparato.'}</strong>
              <button type="button" className={styles.boton} onClick={() => void probarSonido()}>Activar sonido</button>
            </div>
          ) : (!mas && sonido) ? (
            <p className={styles.menor} role="status">{sonido}</p>
          ) : null}

          {anulaciones.length > 1 && (
            <div className={styles.aviso} data-tono="alerta">
              <strong className={styles.avisoTexto}>{anulaciones.length} anulaciones por confirmar</strong>
              <button type="button" className={styles.boton} disabled={!online} onClick={() => void confirmarTodas()}>
                Confirmar todas
              </button>
            </div>
          )}
          {anulaciones.map(({ o, marca }) => (
            <div key={o.id} className={styles.aviso} data-tono="alerta">
              <div className={styles.avisoTexto}>
                <strong>
                  {o.status === 'CANCEL' ? 'Comanda cancelada' : 'Se anuló parte de la comanda'} · {nombrePedido(o)} · {shortOrderNumber(o.order_number)}
                </strong>
                {o.voids.at(-1)?.reason && <p>{o.voids.at(-1)?.reason}</p>}
              </div>
              <button
                type="button"
                className={styles.boton}
                disabled={!online || pendientes.includes(o.id)}
                onClick={() => void actuar({ pedido: o, accion: 'anulacion', marca })}
              >
                Confirmar anulación
              </button>
            </div>
          ))}
        </div>
      )}

      <h2 className="sr-only">{estacion === PASE ? porPuesto ? 'Pase' : 'Comandas' : porEstacion.get(estacion)}</h2>

      {visibles.length === 0 ? (
        <div className={styles.vacio}>
          <strong>Sin comandas pendientes</strong>
          <p>
            {confirmFirst && filtro === 'todas'
              ? 'Los pedidos aparecen aquí en cuanto se aceptan.'
              : 'No hay comandas en esta etapa ahora mismo.'}
          </p>
          {filtro !== 'todas' && (
            <button type="button" className={styles.boton} onClick={() => setFiltro('todas')}>
              Ver todas
            </button>
          )}
        </div>
      ) : (
        <div className={styles.tablero}>
          {visibles.map((o) => (
            <TarjetaCocina
              key={o.id}
              pedido={o}
              estacion={estacion}
              nombres={porEstacion}
              porPuesto={porPuesto}
              ronda={rondas[o.id]}
              amarillo={yellowMin}
              rojo={redMin}
              ahoraInicial={ahoraInicial}
              anulacionPendiente={anulaciones.some(({ o: pendiente }) => pendiente.id === o.id)}
              fallos={fallos[o.id]}
              onCopia={(fallo) => setCopia({ pedido: o, fallo })}
              bloqueado={!online || pendientes.includes(o.id)}
              enCamino={lineasEnCamino}
              actuar={actuar}
            />
          ))}
        </div>
      )}

      {aviso && (
        <AvisoFlotante
          tono={aviso.tono}
          titulo={aviso.titulo}
          detalle={aviso.detalle}
          onCerrar={() => setAviso(null)}
          accion={aviso.deshacer ? {
            etiqueta: 'Deshacer',
            deshabilitada: !online || pendientes.includes(aviso.deshacer.pedido.id),
            onClick: () => {
              const cmd = aviso.deshacer;
              setAviso(null);
              if (cmd) void actuar(cmd);
            },
          } : undefined}
        />
      )}

      {resumenAbierto && (
        <DialogoResumen
          grupos={grupos}
          ordenes={ordenes}
          abiertas={abiertas}
          porEstacion={porEstacion}
          onClose={() => setResumenAbierto(false)}
        />
      )}

      {copia && (
        <DialogoCopia
          restaurantId={restaurantId}
          copia={copia}
          onClose={() => setCopia(null)}
          onEncolada={() => {
            setCopia(null);
            setAviso({ tono: 'info', titulo: 'Copia en cola', detalle: 'Falta la confirmación de la impresora.' });
            refreshSoon();
          }}
        />
      )}
    </section>
  );
}

function TarjetaCocina({
  pedido, estacion, nombres, porPuesto, ronda, amarillo, rojo, ahoraInicial, bloqueado, enCamino, anulacionPendiente, fallos, onCopia, actuar,
}: {
  pedido: OrderWithItems; estacion: string; nombres: Map<string, string>; porPuesto: boolean; ronda?: number; ahoraInicial: number;
  amarillo: number; rojo: number; bloqueado: boolean; enCamino: ReadonlyMap<string, LineaEnCamino>; anulacionPendiente: boolean;
  fallos?: FalloDeImpresion[]; onCopia: (f: FalloDeImpresion) => void; actuar: (c: Comando) => Promise<void>;
}) {
  const etapa = etapaDe(pedido);
  const lineas = pedido.items.filter((l) => estacion === PASE || estacionDe(l) === estacion);
  const vivas = lineasVivas(pedido, estacion);
  /* Lo tocado en esta pantalla cuenta ya, antes de que llegue la lectura. */
  const preparada = (l: OrderItem) => enCamino.get(l.id)?.lista ?? Boolean(l.cocina_preparada_at);
  const porHacer = vivas.filter((l) => !preparada(l));
  const hechas = vivas.length - porHacer.length;
  const partes = [...new Set(lineasVivas(pedido).map(estacionDe))];
  const desde = etapa === 'pase' ? pedido.ready_at : etapa === 'espera' ? pedido.created_at : pedido.accepted_at;
  const cerrada = etapa === 'salida' || etapa === 'cancelada';
  const hayAccion = etapa === 'preparacion' && porHacer.length > 0 && (estacion !== PASE || !porPuesto);
  const puedeAlternarLinea = !cerrada && (estacion !== PASE || !porPuesto);

  const [estadoVisual, setEstadoVisual] = useState<'alerta' | 'aviso' | 'pase' | 'espera' | 'preparacion'>(
    etapa === 'pase' ? 'pase' : etapa === 'espera' ? 'espera' : 'preparacion',
  );
  const estadoCard = cerrada ? etapa : estadoVisual;

  const ejecutar = (accion: AccionCocina, items?: string[], marca?: string | null) =>
    void actuar({ pedido, accion, lineas: items, marca });

  return (
    <article
      className={styles.comanda}
      data-estado={estadoCard}
      aria-label={'Comanda ' + shortOrderNumber(pedido.order_number) + ' · ' + nombrePedido(pedido)}
    >
      {cerrada ? (
        <div className={styles.bandaEstado}>
          <span className={styles.bandaEtiqueta}>
            <Icon name={etapa === 'cancelada' ? 'alertCircle' : 'checkCircle'} size={15} aria-hidden />
            <span>{etapa === 'cancelada' ? 'Cancelada' : 'Salida confirmada'}</span>
          </span>
        </div>
      ) : (
        <BandaEstado desde={desde} etapa={etapa} amarillo={amarillo} rojo={rojo} ahoraInicial={ahoraInicial} onTono={setEstadoVisual} />
      )}

      <header className={styles.cabecera}>
        <div style={{ minWidth: 0 }}>
          <h3>{nombrePedido(pedido)}</h3>
          <p className={styles.menor}>
            {pedido.es_prueba ? 'Prueba · ' : ''}
            {shortOrderNumber(pedido.order_number)}
            {ronda ? ' · ' + (ronda > 1 ? 'Ronda ' + ronda : 'Primera ronda') : ''}
            {pedido.waiter_name ? ' · ' + pedido.waiter_name : ''}
          </p>
        </div>
        {!cerrada && vivas.length > 1 && (
          <span className={styles.progreso}>
            {hechas} / {vivas.length} listos
          </span>
        )}
      </header>

      <ul className={styles.lineas}>
        {lineas.map((l) => {
          const cantidad = remainingQuantity(l, pedido.voids);
          const baja = etapa === 'cancelada' || cantidad === 0;
          const lista = preparada(l) || etapa === 'pase' || etapa === 'salida';
          const enviando = enCamino.has(l.id);
          const opciones = opcionesDe(l);
          const alergias = alergenosDe(l);
          const puedeMarcar = hayAccion && !baja && !lista;
          const puedeReabrir = puedeAlternarLinea && !baja && (enviando ? lista : Boolean(l.cocina_preparada_at)) && !l.served_at;
          const interactiva = puedeMarcar || puedeReabrir;

          const contenido = (
            <>
              {interactiva && (
                <span className={styles.checkCaja} aria-hidden="true">
                  <Icon name="check" size={14} strokeWidth={2.5} />
                </span>
              )}
              <strong className={styles.cantidad}>{baja ? l.quantity : cantidad}×</strong>
              <span className={styles.lineaCuerpo}>
                <strong className={styles.plato}>{l.name_snapshot}</strong>
                {opciones && <span className={styles.menor}>{opciones}</span>}
                {(l.note || alergias.length > 0 || porPuesto || baja || l.served_at || (!baja && cantidad < l.quantity)) && (
                  <span className={styles.etiquetas}>
                    {l.note && <span className={styles.chipNota}>{l.note}</span>}
                    {alergias.map((a) => (
                      <span key={a} className={styles.chipAlergia}>
                        <Icon name="alertCircle" size={12} aria-hidden />
                        {a}
                      </span>
                    ))}
                    {porPuesto && (
                      <span className={styles.chipEstacion}>{nombres.get(estacionDe(l)) ?? 'Cocina general'}</span>
                    )}
                    {baja && <span className={styles.chipEstado} data-tono="alerta">Anulado · no preparar</span>}
                    {!baja && l.served_at && <span className={styles.chipEstado} data-tono="ok">Entregado</span>}
                    {!baja && !l.served_at && lista && !interactiva && (
                      <span className={styles.chipEstado} data-tono="ok">Listo</span>
                    )}
                    {!baja && cantidad < l.quantity && (
                      <span className={styles.chipEstado} data-tono="alerta">{l.quantity - cantidad} anuladas</span>
                    )}
                  </span>
                )}
              </span>
            </>
          );

          return (
            <li className={styles.lineaItem} key={l.id}>
              {interactiva ? (
                <button
                  type="button"
                  className={styles.lineaBtn}
                  data-lista={lista ? '1' : '0'}
                  aria-pressed={lista}
                  aria-busy={enviando || undefined}
                  data-enviando={enviando ? '1' : undefined}
                  disabled={bloqueado || enviando}
                  aria-label={puedeMarcar ? `Marcar ${l.name_snapshot} listo` : `Reabrir ${l.name_snapshot}`}
                  onClick={() => {
                    if (puedeMarcar) ejecutar('preparar', [l.id]);
                    else if (puedeReabrir) ejecutar('reabrir', [l.id], l.cocina_preparada_at);
                  }}
                >
                  {contenido}
                </button>
              ) : (
                <div className={styles.lineaEstatica} data-lista={lista ? '1' : '0'} data-baja={baja ? '1' : '0'}>
                  {contenido}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {pedido.notes && <p className={styles.notaPedido}>Nota · {pedido.notes}</p>}

      {estacion === PASE && porPuesto && !cerrada && partes.length > 0 && (
        <ul className={styles.partes}>
          {partes.map((id) => {
            const lista = lineasVivas(pedido, id).every((l) => preparada(l) || etapa === 'pase');
            return (
              <li key={id} data-tono={lista ? 'ok' : undefined}>
                <Icon name={lista ? 'check' : 'clock'} size={13} aria-hidden />
                {nombres.get(id)} · {lista ? 'lista' : 'pendiente'}
              </li>
            );
          })}
        </ul>
      )}

      {fallos?.map((fallo) => (
        <div className={styles.impresion} key={fallo.stationId}>
          <span>Falló la impresión en {fallo.stationName}. La comanda está en Cocina.</span>
          <button type="button" className={styles.boton} disabled={bloqueado} onClick={() => onCopia(fallo)}>
            Reimprimir copia
          </button>
        </div>
      ))}

      <footer className={styles.pie}>
        {etapa === 'espera' ? (
          <button
            type="button"
            className={styles.principal}
            data-variante="info"
            disabled={bloqueado}
            onClick={() => ejecutar('aceptar')}
          >
            Aceptar para preparar
          </button>
        ) : hayAccion ? (
          <button
            type="button"
            className={styles.principal}
            disabled={bloqueado}
            onClick={() => ejecutar('preparar', porHacer.map((l) => l.id))}
          >
            <Icon name="check" size={17} strokeWidth={2.5} aria-hidden />
            {porPuesto ? 'Marcar mi parte lista' : 'Marcar pedido listo'}
          </button>
        ) : etapa === 'pase' && estacion === PASE ? (
          <button
            type="button"
            className={styles.principal}
            data-variante="ok"
            disabled={bloqueado || anulacionPendiente}
            onClick={() => ejecutar('salida')}
          >
            <Icon name="checkCircle" size={17} aria-hidden />
            Confirmar salida
          </button>
        ) : (
          <p className={styles.pieTexto}>
            {etapa === 'cancelada'
              ? (anulacionPendiente ? 'Confirma la anulación en el aviso.' : 'Anulación confirmada por Cocina.')
              : etapa === 'salida'
                ? 'Salida confirmada para Servicio.'
                : etapa === 'pase' || estacion !== PASE
                  ? 'Parte lista. Pase coordina la salida.'
                  : 'Faltan líneas por terminar en las estaciones.'}
          </p>
        )}
      </footer>
    </article>
  );
}

function DialogoResumen({
  grupos, ordenes, abiertas, porEstacion, onClose,
}: {
  grupos: ReturnType<typeof agruparPreparaciones>;
  ordenes: OrderWithItems[];
  abiertas: OrderWithItems[];
  porEstacion: Map<string, string>;
  onClose: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialogo.current?.showModal(); }, []);

  return (
    <dialog
      ref={dialogo}
      className={styles.dialogo}
      aria-labelledby="kds-resumen-titulo"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
      }}
    >
      <header className={styles.dialogoCabecera}>
        <h2 id="kds-resumen-titulo">Preparaciones y demoras</h2>
        <button type="button" className={styles.iconoBtn} onClick={onClose} aria-label="Cerrar resumen">
          <Icon name="x" size={18} aria-hidden />
        </button>
      </header>
      <div className={styles.dialogoCuerpo}>
        <p className={styles.seccionRotulo}>Preparaciones iguales por estación</p>
        {grupos.length ? (
          <ul className={styles.resumenLista}>
            {grupos.map((g, i) => (
              <li key={i}>
                <div className={styles.resumenFila}>
                  <strong>{g.cantidad}× {g.plato}</strong>
                  <span className={styles.chipEstacion}>{porEstacion.get(g.estacion)}</span>
                </div>
                <span className={styles.resumenSub}>{[...g.pedidos].map(shortOrderNumber).join(', ')}</span>
                {(g.opciones || g.nota || g.alergias.length > 0) && (
                  <span className={styles.resumenSub}>
                    {[g.opciones, g.nota, ...g.alergias].filter(Boolean).join(' · ')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.menor}>Sin preparaciones pendientes.</p>
        )}

        <p className={styles.seccionRotulo}>Demora por estación</p>
        <ul className={styles.resumenLista}>
          {[...porEstacion].map(([id, nombre]) => {
            const pend = abiertas.filter((o) => o.status === 'PREP' && lineasVivas(o, id).some((l) => !l.cocina_preparada_at));
            const tiempos = ordenes.flatMap((o) => {
              if (!o.accepted_at || o.status === 'CANCEL') return [];
              const parte = lineasVivas(o, id);
              if (!parte.length || parte.some((l) => !l.cocina_preparada_at)) return [];
              const ultima = Math.max(...parte.map((l) => Date.parse(l.cocina_preparada_at!)));
              const tiempo = ultima - Date.parse(o.accepted_at);
              return tiempo > 0 ? [tiempo] : [];
            });
            const antigua = pend.flatMap((o) => o.accepted_at ? [o.accepted_at] : []).sort()[0];
            return (
              <li key={id}>
                <div className={styles.resumenFila}>
                  <strong>{nombre}</strong>
                  <span className={styles.progreso}>{pend.length} pendientes</span>
                </div>
                {antigua && (
                  <span className={styles.resumenSub}>
                    Más antigua desde las {new Date(antigua).toLocaleTimeString('es-GT', { timeZone: 'America/Guatemala', hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
                <span className={styles.resumenSub}>
                  {tiempos.length >= 3
                    ? 'Promedio observado ' + minutos(tiempos.reduce((s, t) => s + t, 0) / tiempos.length) + ' en ' + tiempos.length + ' partes'
                    : 'Aún no hay suficientes partes medidas.'}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <footer className={styles.dialogoPie}>
        <button type="button" className={styles.principal} data-variante="info" onClick={onClose}>
          Volver a Cocina
        </button>
      </footer>
    </dialog>
  );
}

function DialogoCopia({ restaurantId, copia, onClose, onEncolada }: {
  restaurantId: string; copia: Copia; onClose: () => void; onEncolada: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { dialogo.current?.showModal(); }, []);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    try {
      const res = await reimprimirCopiaCocina(restaurantId, copia.pedido.id, motivo, copia.fallo.stationId || undefined);
      if (res.error) setError(res.error);
      else onEncolada();
    } catch {
      setError('No se pudo confirmar la copia. Revisa la cola de impresión.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      className={styles.dialogo}
      aria-labelledby="kds-copia-titulo"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
      }}
    >
      <header className={styles.dialogoCabecera}>
        <h2 id="kds-copia-titulo">Reimprimir {shortOrderNumber(copia.pedido.order_number)}</h2>
        <button type="button" className={styles.iconoBtn} onClick={onClose} aria-label="Cerrar diálogo">
          <Icon name="x" size={18} aria-hidden />
        </button>
      </header>
      <div className={styles.dialogoCuerpo}>
        <form id="kds-copia-form" onSubmit={(e) => void enviar(e)}>
          <p className={styles.menor}>{copia.fallo.stationName} · El papel se marca como copia.</p>
          <label htmlFor="kds-copia-motivo">Motivo de la copia</label>
          <textarea
            id="kds-copia-motivo"
            rows={3}
            required
            maxLength={120}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          {error && <p role="status" data-tono="alerta">{error}</p>}
        </form>
      </div>
      <footer className={styles.dialogoPie}>
        <button type="submit" form="kds-copia-form" className={styles.principal} disabled={ocupado || !motivo.trim()}>
          {ocupado ? 'Encolando…' : 'Encolar copia'}
        </button>
        <button type="button" className={styles.boton} onClick={onClose}>Volver a Cocina</button>
      </footer>
    </dialog>
  );
}
