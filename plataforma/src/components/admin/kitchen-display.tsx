'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { syncRealtimeAuth } from '@/lib/supabase/realtime-auth';
import { transicionCocina, reimprimirCopiaCocina, type AccionCocina } from '@/lib/actions/cocina';
import {
  DEFAULT_SOUND_SETTINGS, EVENTO_ABRIR_AVISOS, EVENTO_AJUSTES, isAudioUnlocked, loadSoundSettings, primeAudio, sonarAviso, tryAutoUnlockAudio,
} from '@/lib/sounds';
import { esperaDesde, INSISTE_TOPE_MS, porAtender } from '@/lib/insistencia';
import type { OrderWithItems } from '@/lib/db/orders';
import { remainingQuantity } from '@/lib/pedido-cantidades';
import type { OrderItem } from '@/types';
import { esDeMesaSinConfirmar } from '@/lib/pedido/mesa-qr';
import type { FalloDeImpresion } from '@/lib/db/print-stations';
import { shortOrderNumber } from '@/lib/order-number';
import { enEspera } from '@/lib/programados';
import { useServiceMode } from '@/components/admin/service-mode';
import { Icon } from '@/components/icons';
import { AvisoFlotante, type TonoAviso } from '@/components/ui/aviso-flotante';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { porPersona } from '@/lib/pedido-grupo';
import { quienDePedido } from '@/components/pase/quien';
import { usePublicarBarra } from '@/components/admin/pedidos/barra';
import {
  PASE, GENERAL, etapaDe, estacionDe, lineasVivas, ultimaAnulacion, opcionesDe, alergenosDe,
  agruparPreparaciones, totalesPorHacer, type EstacionCocina,
} from '@/lib/cocina/tablero';
import { lineasResueltas, PLAZO_LINEA_MS, porRecibir, sinEmpezar, type LineaEnCamino } from '@/lib/cocina/toques';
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
  /** A dónde lleva «← Pedidos». */
  pedidosHref: string;
  /** Hora del servidor al leer: el reloj de cada comanda sale ya puesto. */
  ahoraInicial: number;
};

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

/** Los minutos, para leerlos desde la plancha. */
function reloj(min: number): [string, string] {
  if (min < 100) return [String(min), 'min'];
  if (min < 2880) return [Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0'), 'h'];
  return [String(Math.floor(min / 1440)), 'días'];
}

function ordenarInicial(ordenes: OrderWithItems[]): string[] {
  const cerrada = (o: OrderWithItems) => etapaDe(o) === 'cancelada' || etapaDe(o) === 'salida';
  return [...ordenes].sort((a, b) => Number(cerrada(a)) - Number(cerrada(b))).map((o) => o.id);
}

const nombrePedido = (o: OrderWithItems) => quienDePedido(o).titulo;

/** Hora de un toque. Solo se llama desde manejadores de eventos. */
const horaDelToque = () => Date.now();

/** Cuánto se considera eco propio un evento en vivo de un pedido recién tocado. */
const ECO_PROPIO_MS = 4000;

export default function KitchenDisplay({
  restaurantId, initialOrders, estaciones, fallos, rondas, yellowMin, redMin, confirmFirst, pedidosHref, ahoraInicial,
}: Props) {
  const router = useRouter();
  const modo = useServiceMode();
  const [seleccion, setSeleccion] = useState(PASE);
  const [resaltado, setResaltado] = useState<string | null>(null);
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
  const [audioListo, setAudioListo] = useState(true);
  /* El navegador suelta el sonido con el primer toque: desde ahí el aviso
     de «apagado» ya no es cierto. */
  useEffect(() => {
    let vivo = true;
    const mirar = () => { void tryAutoUnlockAudio().then((listo) => { if (vivo) setAudioListo(listo); }); };
    const alTocar = () => { primeAudio(); mirar(); };
    mirar();
    const eventos = ['click', 'keydown'] as const;
    eventos.forEach((e) => document.addEventListener(e, alTocar, { once: true }));
    return () => { vivo = false; eventos.forEach((e) => document.removeEventListener(e, alTocar)); };
  }, []);
  /* Los ajustes se cambian en la hoja «Avisos», sin recargar. */
  const [ajustes, setAjustes] = useState(DEFAULT_SOUND_SETTINGS);
  useEffect(() => {
    const leer = () => setAjustes(loadSoundSettings());
    leer();
    window.addEventListener(EVENTO_AJUSTES, leer);
    window.addEventListener('storage', leer);
    return () => { window.removeEventListener(EVENTO_AJUSTES, leer); window.removeEventListener('storage', leer); };
  }, []);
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

  /* Un reloj para todo el tablero. Arranca con la hora del servidor: el
     tiempo ya está en el primer pintado (auditoría 12-dic, P0-5). */
  const [ahora, setAhora] = useState(ahoraInicial);
  useEffect(() => {
    const primero = setTimeout(() => setAhora(Date.now()), 0);
    const id = setInterval(() => setAhora(Date.now()), 10_000);
    return () => { clearTimeout(primero); clearInterval(id); };
  }, []);

  const ordenes = useMemo(() => {
    const hora = new Date(ahora);
    const mapa = new Map(initialOrders.filter((o) => !enEspera(o, hora)).map((o) => [o.id, o]));
    const vistos = new Set(ordenFijo);
    return [...ordenFijo.flatMap((id) => mapa.get(id) ?? []), ...[...mapa.values()].filter((o) => !vistos.has(o.id))];
  }, [initialOrders, ordenFijo, ahora]);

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
    if (silencioRef.current) return;
    if (!isAudioUnlocked()) { setAudioListo(false); return; }
    sonarAviso(atencion ? 'attention' : 'kitchen');
  }, []);
  /* «Comanda nueva» que todavía nadie ha recibido aquí (id → desde cuándo).
     Lo que ya estaba sin empezar al abrir cuenta también. */
  const [anunciadasSinRecibir, setSinRecibir] = useState<ReadonlyMap<string, number>>(() => new Map(
    sinEmpezar(initialOrders.filter((o) => !enEspera(o, new Date(ahoraInicial))))
      .map((o) => [o.id, esperaDesde(o.created_at, false, ahoraInicial)]),
  ));
  /* ¿Va a insistir este aparato? Entonces el aviso se queda, con «Recibida». */
  const insiste = ajustes.kitchenNag && ajustes.volume > 0 && !silencio;
  const insisteRef = useRef(insiste);
  useEffect(() => { insisteRef.current = insiste; }, [insiste]);
  const recibida = useCallback((ids: string[]) => {
    setSinRecibir((antes) => {
      if (!ids.some((id) => antes.has(id))) return antes;
      const quedan = new Map(antes);
      for (const id of ids) quedan.delete(id);
      return quedan;
    });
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
    setSinRecibir((antes) => new Map(antes).set(o.id, Date.now()));
    /* Si insiste, el aviso fijo ocupa su lugar; uno con «Deshacer» o de error
       se respeta y el fijo sale al cerrarse. */
    setAviso((antes) => insisteRef.current
      ? (antes && (antes.deshacer || antes.tono === 'error') ? antes : null)
      : { tono: 'info', titulo: 'Comanda nueva · ' + nombrePedido(o), detalle: shortOrderNumber(o.order_number) });
    sonar();
  }, [sonar]);

  useEffect(() => {
    const ahora = new Date();
    for (const o of initialOrders) if (!enEspera(o, ahora)) anunciar(o, true);
  }, [initialOrders, anunciar]);

  const ordenesRef = useRef<OrderWithItems[]>([]);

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

  const abrirAvisos = () => window.dispatchEvent(new Event(EVENTO_ABRIR_AVISOS));

  async function activarSonido() {
    primeAudio();
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (!isAudioUnlocked()) {
      setAudioListo(false);
      setAviso({ tono: 'error', titulo: 'Este aparato bloqueó el sonido', detalle: 'Los avisos en pantalla siguen activos.' });
      return;
    }
    setAudioListo(true);
    if (loadSoundSettings().volume <= 0) { abrirAvisos(); return; }
    sonarAviso('kitchen', { force: true });
    setAviso({ tono: 'ok', titulo: 'Así suena una comanda nueva' });
  }

  async function actuar(cmd: Comando): Promise<void> {
    if (!online) return;
    const { pedido, accion, lineas = [] } = cmd;
    /* Marcar o reabrir platos cambia la línea al instante y no bloquea la
       comanda; aceptar, dar salida o confirmar anulaciones sí la bloquean. */
    const porLinea = (accion === 'preparar' || accion === 'reabrir') && lineas.length > 0;
    const desde = horaDelToque();
    propios.current.set(pedido.id, desde);
    if (accion === 'aceptar' || accion === 'preparar') recibida([pedido.id]);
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
  /* Lo tocado en esta pantalla cuenta ya, antes de que llegue la lectura. */
  const preparada = (l: OrderItem) => lineasEnCamino.get(l.id)?.lista ?? Boolean(l.cocina_preparada_at);
  const porHacerDe = (id: string) => ordenes.filter((o) =>
    ['espera', 'preparacion'].includes(etapaDe(o)) && lineasVivas(o, id).some((l) => !preparada(l))).length;
  const enPreparacion = ordenes.filter((o) => ['espera', 'preparacion'].includes(etapaDe(o)) && o.items.some((l) => estacion === PASE || estacionDe(l) === estacion));
  /* La parte ya terminada se queda al final por si hay que reabrirla. */
  const terminada = (o: OrderWithItems) => estacion !== PASE && lineasVivas(o, estacion).every(preparada);
  const comandas = [...enPreparacion.filter((o) => !terminada(o)), ...enPreparacion.filter(terminada)];
  const porSalir = ordenes.filter((o) => etapaDe(o) === 'pase');
  const totales = totalesPorHacer(ordenes, estacion, preparada);
  const resalta = totales.some((t) => t.plato === resaltado) ? resaltado : null;
  const abiertas = [...enPreparacion, ...porSalir];
  usePublicarBarra({ cocina: ordenes.filter((o) => o.status === 'PREP').length });

  async function confirmarTodas() {
    for (const { o, marca } of anulaciones) {
      if (pendientes.includes(o.id)) continue;
      await actuar({ pedido: o, accion: 'anulacion', marca });
    }
  }

  const grupos = useMemo(() => agruparPreparaciones(ordenes, estacion), [ordenes, estacion]);

  /* ── Lo que insiste en esta pantalla ───────────────────────── */
  /* Pasado el tope ya no suena, y el aviso fijo tampoco se queda diciéndolo. */
  const nuevas = useMemo(
    () => porRecibir(anunciadasSinRecibir, ordenes, estacion).filter((n) => ahora - n.desde < INSISTE_TOPE_MS),
    [anunciadasSinRecibir, ordenes, estacion, ahora],
  );
  useEffect(() => { porAtender('kitchen', silencio ? [] : nuevas.map((n) => n.desde)); }, [nuevas, silencio]);

  /* Una anulación suena al aparecer e insiste hasta «Confirmar». */
  const anulacionesVistas = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    const primera = anulacionesVistas.current === null;
    const vistas = (anulacionesVistas.current ??= new Map());
    let suena = false;
    const desdes = anulaciones.map(({ o, marca }) => {
      const clave = o.id + '|' + marca;
      let desde = vistas.get(clave);
      if (desde === undefined) {
        desde = esperaDesde(marca, !primera);
        vistas.set(clave, desde);
        /* La cancelación en vivo ya sonó al llegar por el canal. */
        if (!primera && !(o.status === 'CANCEL' && canceladas.current.has(o.id))) suena = true;
      }
      return desde;
    });
    if (suena) sonar(true);
    porAtender('attention', silencio ? [] : desdes);
  }, [anulaciones, silencio, sonar]);
  useEffect(() => () => { porAtender('kitchen', []); porAtender('attention', []); }, []);

  const masOpciones = (
    <DropdownMenu>
      <DropdownMenuTrigger className="pase-boton" data-ico aria-label="Más opciones de Cocina" title="Más opciones"><Icon name="more" size={18} /></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="min-h-11" onClick={() => setResumenAbierto(true)}><Icon name="clock" size={15} /> Preparaciones y demoras</DropdownMenuItem>
        <DropdownMenuItem className="min-h-11" onClick={abrirAvisos}><Icon name="volume" size={15} /> Avisos y sonido</DropdownMenuItem>
        <DropdownMenuItem className="min-h-11" onClick={alternarSilencio}><Icon name={silencio ? 'check' : 'x'} size={15} /> {silencio ? 'Reactivar avisos' : 'Silenciar avisos'}</DropdownMenuItem>
        {modo && !modo.active && <DropdownMenuItem className="min-h-11" onClick={modo.toggle}><Icon name="monitor" size={15} /> Pantalla completa</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const sumas = totales.length > 0 && (
    <div className={styles.suman} role="group" aria-label="Por hacer">
      <b aria-hidden>Por hacer</b>
      <div>
        {totales.map((t) => (
          <button key={t.plato} type="button" aria-pressed={resalta === t.plato} onClick={() => setResaltado(resalta === t.plato ? null : t.plato)}>
            <strong>{t.cantidad}</strong> {t.plato}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <section className={styles.cocina} aria-label="Tablero de Cocina" data-con-aviso={(insiste && nuevas.length > 0) || undefined}>
      <h1 className="sr-only">Cocina</h1>

      <div className={`pase-mandos ${styles.mandos}`}>
        {/* El camino de vuelta cuando no hay pestañas encima (pantalla
            completa, aparato de cocina): antes no había forma de salir de
            Cocina (auditoría 12-dic, P0-10). */}
        {!modo?.conPestanas && (
          <Link href={pedidosHref} className="pase-boton" onClick={() => { if (modo?.active) modo.toggle(); }}>
            <Icon name="chevronLeft" size={17} aria-hidden /> Pedidos
          </Link>
        )}
        {porPuesto ? (
          <div className="pase-fichas" role="group" aria-label="Estación">
            {[[PASE, 'Todo'] as const, ...porEstacion].map(([id, nombre]) => {
              const n = id === PASE ? enCocina(ordenes) : porHacerDe(id);
              return (
                <button key={id} type="button" className="pase-ficha" aria-pressed={estacion === id} onClick={() => setSeleccion(id)}>
                  {nombre} {n > 0 && <span>{n}</span>}
                </button>
              );
            })}
          </div>
        ) : sumas || <span className={styles.relleno} />}
        {masOpciones}
      </div>

      {((online && conexion === 'respaldo') || !online || silencio || !audioListo || anulaciones.length > 0) && (
        <div className={styles.avisos}>
          {!online && <p className={styles.aviso} role="status"><span>Sin conexión. Reconecta para actualizar el tablero.</span></p>}
          {online && conexion === 'respaldo' && <p className={styles.aviso} role="status"><span>Sin avisos en vivo: las comandas pueden tardar unos segundos más.</span></p>}
          {(silencio || !audioListo) && (
            <div className={styles.aviso}>
              <span role="status">{silencio ? 'Los avisos están en silencio.' : 'El sonido está apagado en este aparato.'}</span>
              <button type="button" onClick={() => { if (silencio) alternarSilencio(); else void activarSonido(); }}>{silencio ? 'Reactivar avisos' : 'Activar sonido'}</button>
            </div>
          )}
          {anulaciones.length > 1 && (
            <div className={styles.aviso} data-mal>
              <span>{anulaciones.length} anulaciones por confirmar</span>
              <button type="button" disabled={!online} onClick={() => void confirmarTodas()}>Confirmar todas</button>
            </div>
          )}
          {anulaciones.map(({ o, marca }) => (
            <div key={o.id} className={styles.aviso} data-mal role="alert">
              <span>
                <b>{o.status === 'CANCEL' ? 'Comanda cancelada' : 'Se anuló parte de la comanda'} · {nombrePedido(o)} · {shortOrderNumber(o.order_number)}</b>
                <small>{[
                  'No prepares: ' + anulados(o).join(', '),
                  o.voids.at(-1)?.reason,
                ].filter(Boolean).join(' · ')}</small>
              </span>
              <button type="button" disabled={!online || pendientes.includes(o.id)}
                onClick={() => void actuar({ pedido: o, accion: 'anulacion', marca })}>Confirmar anulación</button>
            </div>
          ))}
        </div>
      )}

      {porPuesto && sumas}

      {comandas.length === 0 && porSalir.length === 0 ? (
        <div className={styles.nada}>
          <h2>{estacion === PASE ? 'Cocina al día' : 'Nada por preparar'}</h2>
          <p>{confirmFirst ? 'Los pedidos aparecen aquí en cuanto se aceptan, con su sonido.' : 'Lo nuevo aparece aquí con su sonido.'}</p>
        </div>
      ) : (
        <div className={styles.linea} data-solo={porSalir.length === 0 || undefined}>
          {porSalir.length > 0 && (
            <section className={styles.salir}>
              <h2>Por salir <b className="pase-n">{porSalir.length}</b></h2>
              <ul>
                {porSalir.map((o) => (
                  <PorSalir key={o.id} pedido={o} ahora={ahora} preparada={preparada} enCamino={lineasEnCamino}
                    bloqueado={!online || pendientes.includes(o.id)} anulacionPendiente={pendienteDeConfirmar.has(o.id)} actuar={actuar} />
                ))}
              </ul>
            </section>
          )}
          <section className={styles.tablero} aria-label="En cocina">
            {comandas.length === 0 && <p className={styles.hueco}>Nada por preparar</p>}
            {comandas.map((o) => (
              <TarjetaCocina
                key={o.id}
                pedido={o}
                estacion={estacion}
                nombres={porEstacion}
                ronda={rondas[o.id]}
                amarillo={yellowMin}
                rojo={redMin}
                ahora={ahora}
                resaltado={resalta}
                fallos={fallos[o.id]}
                onCopia={(fallo) => setCopia({ pedido: o, fallo })}
                bloqueado={!online || pendientes.includes(o.id)}
                enCamino={lineasEnCamino}
                preparada={preparada}
                actuar={actuar}
              />
            ))}
          </section>
        </div>
      )}

      {!aviso && insiste && nuevas.length > 0 && (
        <AvisoFlotante
          key="nuevas"
          fijo
          tono="info"
          titulo={nuevas.length === 1 ? 'Comanda nueva · ' + nombrePedido(nuevas[0].pedido) : `${nuevas.length} comandas nuevas`}
          detalle={nuevas.length === 1 ? 'Suena hasta que la recibas' : 'Suena hasta que las recibas'}
          accion={{ etiqueta: nuevas.length === 1 ? 'Recibida' : 'Recibidas', onClick: () => recibida(nuevas.map((n) => n.pedido.id)) }}
          onCerrar={() => {}}
          duracion={0}
        />
      )}

      {aviso && (
        <AvisoFlotante
          key="paso"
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

/** Comandas que Cocina tiene enfrente. */
const enCocina = (ordenes: OrderWithItems[]) => ordenes.filter((o) => ['espera', 'preparacion'].includes(etapaDe(o))).length;

/** Lo que ya no hay que preparar de una comanda, para el aviso. */
function anulados(o: OrderWithItems): string[] {
  return o.items.flatMap((l) => {
    const n = o.status === 'CANCEL' ? l.quantity : l.quantity - remainingQuantity(l, o.voids);
    return n > 0 ? [`${n}× ${l.name_snapshot}`] : [];
  });
}

/** Un platillo: se toca entero para marcarlo, y otra vez para reabrirlo. */
function Platillo({ pedido, linea: l, lista, enviando, bloqueado, resaltado, estacion, actuar }: {
  pedido: OrderWithItems; linea: OrderItem; lista: boolean; enviando: boolean; bloqueado: boolean; resaltado: boolean;
  /** El nombre de su estación, si hace falta decirlo. */
  estacion?: string; actuar: (c: Comando) => Promise<void>;
}) {
  const cantidad = remainingQuantity(l, pedido.voids);
  const opciones = opcionesDe(l);
  const texto = (
    <>
      <b>{cantidad || l.quantity}</b>
      <span>
        <i>{l.name_snapshot}</i>
        {opciones && <small>{opciones}</small>}
        {l.note && <em>{l.note}</em>}
        {alergenosDe(l).map((a) => <em key={a} data-mal><Icon name="alertCircle" size={14} aria-hidden /> {a}</em>)}
        {cantidad === 0 ? <em data-mal>Anulado, no preparar</em> : cantidad < l.quantity && <em data-mal>{l.quantity - cantidad} de {l.quantity} se {l.quantity - cantidad === 1 ? 'anuló' : 'anularon'}</em>}
        {estacion && !lista && <small>{estacion}</small>}
      </span>
    </>
  );
  /* Sin aceptar, anulado o ya en la mesa: se lee, no se marca. */
  const puedeMarcar = pedido.status === 'PREP' && !lista && cantidad > 0;
  const puedeReabrir = lista && cantidad > 0 && !l.served_at && (enviando || !!l.cocina_preparada_at);
  if (!puedeMarcar && !puedeReabrir) {
    return <li data-resalta={resaltado || undefined}><div className={styles.platillo} data-lista={lista || undefined} data-baja={cantidad === 0 || undefined}><span className={styles.caja} aria-hidden data-vacia>{lista && <Icon name="check" size={17} strokeWidth={2.5} />}</span>{texto}</div></li>;
  }
  return (
    <li data-resalta={resaltado || undefined}>
      <button
        type="button"
        className={styles.platillo}
        data-lista={lista || undefined}
        aria-pressed={lista}
        aria-busy={enviando || undefined}
        disabled={bloqueado || enviando}
        aria-label={puedeMarcar ? `Marcar ${l.name_snapshot} listo` : `Reabrir ${l.name_snapshot}`}
        onClick={() => void actuar({ pedido, accion: puedeMarcar ? 'preparar' : 'reabrir', lineas: [l.id], marca: puedeMarcar ? null : l.cocina_preparada_at })}
      >
        <span className={styles.caja} aria-hidden>{lista && <Icon name="check" size={17} strokeWidth={2.5} />}</span>
        {texto}
      </button>
    </li>
  );
}

function TarjetaCocina({
  pedido, estacion, nombres, ronda, amarillo, rojo, ahora, resaltado, bloqueado, enCamino, preparada, fallos, onCopia, actuar,
}: {
  pedido: OrderWithItems; estacion: string; nombres: Map<string, string>; ronda?: number; ahora: number; resaltado: string | null;
  amarillo: number; rojo: number; bloqueado: boolean; enCamino: ReadonlyMap<string, LineaEnCamino>; preparada: (l: OrderItem) => boolean;
  fallos?: FalloDeImpresion[]; onCopia: (f: FalloDeImpresion) => void; actuar: (c: Comando) => Promise<void>;
}) {
  const sinAceptar = etapaDe(pedido) === 'espera';
  const lineas = pedido.items.filter((l) => estacion === PASE || estacionDe(l) === estacion);
  const porHacer = lineasVivas(pedido, estacion).filter((l) => !preparada(l));
  const variasEstaciones = new Set(lineasVivas(pedido).map(estacionDe)).size > 1;
  const min = Math.max(0, Math.floor((ahora - Date.parse((sinAceptar ? pedido.created_at : pedido.accepted_at) ?? pedido.created_at)) / 60_000));
  const nivel = min >= rojo ? 'tarde' : min >= amarillo ? 'aviso' : 'bien';
  const [cuanto, unidad] = reloj(min);
  const quien = quienDePedido(pedido);
  const tieneResaltado = resaltado != null && porHacer.some((l) => l.name_snapshot === resaltado);

  return (
    <article
      className={styles.comanda}
      data-nivel={nivel}
      data-apagada={(resaltado != null && !tieneResaltado) || undefined}
      aria-label={'Comanda ' + shortOrderNumber(pedido.order_number) + ' · ' + quien.titulo}
    >
      <header>
        <div>
          <h3>{quien.titulo}</h3>
          <p>{[
            pedido.es_prueba ? 'Prueba' : null, ...quien.detalle,
            ronda && ronda > 1 ? 'Ronda ' + ronda : null, shortOrderNumber(pedido.order_number),
          ].filter(Boolean).join(' · ')}</p>
        </div>
        <strong aria-label={`${cuanto} ${unidad}${nivel === 'tarde' ? ', con retraso' : ''}`}>{cuanto}<small>{unidad}</small></strong>
      </header>

      {pedido.notes && <p className={styles.nota}>{pedido.notes}</p>}

      <ul className={styles.lineas}>
        {(porPersona(lineas, (l) => l.persona) ?? [{ persona: null, items: lineas }]).map((g) => [
          g.persona && <li key={`p-${g.persona}`} className={styles.persona}>{g.persona}</li>,
          ...g.items.map((l) => (
          <Platillo key={l.id} pedido={pedido} linea={l} lista={preparada(l)} enviando={enCamino.has(l.id)} bloqueado={bloqueado}
            resaltado={resaltado === l.name_snapshot && !preparada(l)}
            estacion={estacion === PASE && variasEstaciones ? nombres.get(estacionDe(l)) ?? 'Cocina general' : undefined} actuar={actuar} />
          )),
        ])}
      </ul>

      {fallos?.map((fallo) => (
        <div className={styles.impresion} key={fallo.stationId}>
          <span>No imprimió en {fallo.stationName}</span>
          <button type="button" disabled={bloqueado} onClick={() => onCopia(fallo)}>Reimprimir copia</button>
        </div>
      ))}

      <footer>
        {sinAceptar ? (
          <button type="button" className="pase-boton" data-pri data-alto disabled={bloqueado} onClick={() => void actuar({ pedido, accion: 'aceptar' })}>Empezar a preparar</button>
        ) : porHacer.length > 0 ? (
          <button type="button" className="pase-boton" data-pri data-alto disabled={bloqueado}
            onClick={() => void actuar({ pedido, accion: 'preparar', lineas: porHacer.map((l) => l.id) })}>
            {estacion !== PASE && variasEstaciones ? 'Marcar mi parte lista' : 'Marcar todo listo'}
          </button>
        ) : (
          <p>{estacion !== PASE && variasEstaciones ? 'Tu parte está lista' : 'Lista'}</p>
        )}
      </footer>
    </article>
  );
}

/** Ya está lista: falta que alguien se la lleve. Al tocar el nombre se ven
 *  sus platillos, por si hay que reabrir uno. */
function PorSalir({ pedido, ahora, preparada, enCamino, bloqueado, anulacionPendiente, actuar }: {
  pedido: OrderWithItems; ahora: number; preparada: (l: OrderItem) => boolean; enCamino: ReadonlyMap<string, LineaEnCamino>;
  bloqueado: boolean; anulacionPendiente: boolean; actuar: (c: Comando) => Promise<void>;
}) {
  const [abierta, setAbierta] = useState(false);
  const min = pedido.ready_at ? Math.max(0, Math.floor((ahora - Date.parse(pedido.ready_at)) / 60_000)) : null;
  const [cuanto, unidad] = reloj(min ?? 0);
  const quien = quienDePedido(pedido);
  return (
    <li aria-label={'Por salir ' + shortOrderNumber(pedido.order_number)}>
      <button type="button" className={styles.saleQuien} aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
        <b>{quien.titulo}</b>
        <small>{min == null ? 'Lista' : min < 1 ? 'Lista ahora' : `Lista hace ${cuanto} ${unidad}`}</small>
      </button>
      {abierta && (
        <ul className={styles.lineas}>
          {lineasVivas(pedido).map((l) => (
            <Platillo key={l.id} pedido={pedido} linea={l} lista={enCamino.has(l.id) ? preparada(l) : true} enviando={enCamino.has(l.id)}
              bloqueado={bloqueado} resaltado={false} actuar={actuar} />
          ))}
        </ul>
      )}
      <button type="button" className="pase-boton" data-ok disabled={bloqueado || anulacionPendiente}
        title={anulacionPendiente ? 'Confirma primero la anulación' : undefined}
        onClick={() => void actuar({ pedido, accion: 'salida' })}>Confirmar salida</button>
    </li>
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
        <button type="button" className="pase-boton" data-ico data-solo onClick={onClose} aria-label="Cerrar resumen">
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
                  <span className={styles.resumenSub}>{porEstacion.get(g.estacion)}</span>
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
          <p className={styles.resumenSub}>Sin preparaciones pendientes.</p>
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
                  <span className={styles.resumenSub}>{pend.length} pendientes</span>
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
        <button type="button" className="pase-boton" data-pri data-alto onClick={onClose}>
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
        <button type="button" className="pase-boton" data-ico data-solo onClick={onClose} aria-label="Cerrar diálogo">
          <Icon name="x" size={18} aria-hidden />
        </button>
      </header>
      <div className={styles.dialogoCuerpo}>
        <form id="kds-copia-form" onSubmit={(e) => void enviar(e)}>
          <p className={styles.resumenSub}>{copia.fallo.stationName} · El papel se marca como copia.</p>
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
        <button type="submit" form="kds-copia-form" className="pase-boton" data-pri data-alto disabled={ocupado || !motivo.trim()}>
          {ocupado ? 'Encolando…' : 'Encolar copia'}
        </button>
        <button type="button" className="pase-boton" onClick={onClose}>Volver a Cocina</button>
      </footer>
    </dialog>
  );
}
