'use client';

import { useEffect, useMemo, useState } from 'react';
import { MARCA_MESA, escaneadaEn, setScannedTable } from '@/lib/table-session';
import { capturarPasePrueba, leerPasePrueba } from '@/lib/pedido-prueba-cliente';
import { capturarOrigen } from '@/lib/origen-cliente';
import { contarVisitaDeCartel } from '@/lib/actions/carteles';
import { useOfertaCartel, type CartelDeEntrada } from '@/components/menu/use-oferta-cartel';
import { mesaExiste } from '@/lib/mesa-valida';
import { CartProvider } from '@/lib/cart-context';
import { GrupoProvider } from '@/lib/grupo-context';
import { ThemeProvider } from '@/lib/theme/context';
import { LocaleProvider } from '@/lib/locale/context';
import Portada from '@/components/menu/portada';
import Cinta from '@/components/menu/cinta';
import { esDestacado } from '@/lib/menu-pairings';
import MenuClient from '@/components/menu-client';
import type { NavTab } from '@/components/menu/bottom-nav';
import VisitTracker from '@/components/visit-tracker';
import InstallBanner from '@/components/install-banner';
import OfflineSupport from '@/components/offline-support';
import { Icon } from '@/components/icons-carta';
import type { MenuReward } from '@/components/menu/rewards-section';
import { isVitrina, type ThemeConfig, type ThemeContent } from '@/lib/theme/defaults';
import { VITRINA_TOP_H } from '@/components/menu/vitrina-bar';
import VitrinaArchivo from '@/components/menu/vitrina-archivo';
import { PuntosCartaProvider } from '@/components/menu/puntos-pastilla';
import type { ReglaPuntos } from '@/lib/puntos-platillo';
import type { RegaloCarta } from '@/lib/regalo-carta';
import { enlaceAvisame } from '@/lib/vitrina/edicion';
import type { EdicionArchivada } from '@/lib/db/vitrina';
import type { WeeklyHours } from '@/lib/hours';
import type { Category, Product } from '@/types';
import type { MasPedido } from '@/lib/db/menu';
import type { EstadoDelDia } from '@/lib/db/estados';
import type { DatosEncargosCarta } from '@/lib/encargos/fechas';
import type { CheckoutMenuData, RestaurantInfoData } from '@/lib/checkout-data';

type CatItem = Pick<Category, 'id' | 'name' | 'icon' | 'name_en'> & { availability?: WeeklyHours | null };
type ProdItem = Pick<Product, 'id' | 'category_id' | 'name' | 'name_en' | 'description' | 'description_en' | 'price' | 'image_url' | 'icon' | 'tags' | 'dietary_tags' | 'options' | 'loyalty_points'>;

interface Props {
  config: ThemeConfig;
  content: ThemeContent;
  categories: CatItem[];
  products: ProdItem[];
  restaurantId: string;
  ordersEnabled: boolean;
  /** Estado real según horarios del restaurante (default: abierto). */
  isOpen?: boolean;
  /** Texto de próxima apertura ("hoy a las 18:00") cuando está cerrado. */
  reopenHint?: string | null;
  /** Minutos para cerrar, si está abierto (CV-13: «Cierra en 40 min»). */
  cierraEn?: number | null;
  /** Zona horaria del restaurante (para los menús por franja horaria). */
  timezone?: string;
  /** Mesa pre-seleccionada desde el QR de la mesa. */
  initialMesa?: number;
  /** `?plato=<id>` (CV-30). */
  initialPlato?: string | null;
  /** «Lo más pedido» (CV-31). */
  masPedidos?: MasPedido[];
  /** El cartel de «Atrae clientes» por el que entró (migración 221). */
  cartel?: CartelDeEntrada | null;
  /** Estados del día (CV-32). */
  estados?: EstadoDelDia[];
  /** Encargos y galería de trabajos realizados (mig. 211). */
  encargos?: DatosEncargosCarta | null;
  encargosOrdersEnabled?: boolean;
  initialVistaEncargos?: boolean;
  initialTrabajoId?: string | null;
  /** Módulos activos para mostrar funciones opcionales en el menú. */
  llamadaMeseroEnabled?: boolean;
  /** Módulo de lealtad activo (independiente del catálogo de canje). */
  loyaltyOn?: boolean;
  /** Recompensas de lealtad (v2). null = canje deshabilitado. */
  rewardsCatalog?: MenuReward[] | null;
  googleAuthEnabled?: boolean;
  /** Número de WhatsApp para el botón de contacto en "Mi cuenta". */
  whatsappNumber?: string | null;
  /** Ubicación del restaurante + radio de cobertura, para el mapa en "Mi cuenta". */
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  deliveryRadiusKm?: number | null;
  /** Pedidos programados (209): cerrado no impide dejar el pedido para después. */
  aceptaProgramados?: boolean;
  /** Enlace de reseñas de Google (208). */
  googleReviewUrl?: string | null;
  /** Idiomas adicionales al español activos para el menú (migración 086). */
  menuLanguages?: string[];
  /** Vitrina en lanzamiento: ediciones cerradas (migración 141). */
  archivo?: EdicionArchivada[];
  /** Menú de muestra de la portada (/preview/muestra): sin service worker,
      sin contar visitas y sin ofrecer instalarlo. Vive en el dominio de
      Leogin, y su service worker se quedaría controlando la web comercial. */
  muestra?: boolean;
  /** La regla con la que la carta dice «+5 pts» en cada platillo. null = no lo dice
      (Lealtad apagada, sin configurar, o el dueño lo apagó). */
  puntosCarta?: ReglaPuntos | null;
  /** Tarjeta de bienvenida a los puntos arriba de la carta. */
  regaloCarta?: RegaloCarta | null;
  /** Pedidos en línea en pausa (auditoría 26-nov, hallazgo 4): la carta queda de consulta. */
  pausa?: { mensaje: string; regreso: string | null; hasta: string | null } | null;
  /** Datos para Checkout Express nativo en la hoja del menú (sin salto de página). */
  checkoutData?: CheckoutMenuData | null;
  /** Datos del local para la hoja ⓘ (horarios, mapa, WhatsApp, reseñas). */
  restaurantInfo?: RestaurantInfoData | null;
}

export default function MenuShell({ config, content, categories, products: carta, restaurantId, ordersEnabled, isOpen = true, reopenHint = null, cierraEn = null, timezone = 'America/Guatemala', initialMesa, initialPlato = null, masPedidos = [], cartel = null, estados = [], encargos = null, encargosOrdersEnabled = false, initialVistaEncargos = false, initialTrabajoId = null, llamadaMeseroEnabled = false, loyaltyOn = false, rewardsCatalog = null, googleAuthEnabled = false, whatsappNumber = null, restaurantLat = null, restaurantLng = null, deliveryRadiusKm = null, aceptaProgramados = false, googleReviewUrl = null, menuLanguages = [], archivo = [], muestra = false, pausa = null, puntosCarta = null, regaloCarta = null, checkoutData = null, restaurantInfo = null }: Props) {
  const [infoOpen, setInfoOpen] = useState(false);
  /* Pedidos, Puntos y Cuenta son pantallas propias: la portada (en la Vitrina,
     un cartel de pantalla entera), los avisos de la carta y el pie de la
     Vitrina se quedan con la pestaña «Menú». Se esconden con CSS y no se
     desmontan: la etiqueta de mesa vive dentro de la portada. La franja breve
     «directo» sí se queda: es la cabecera de la carta, no un cartel. */
  const [tab, setTab] = useState<NavTab>('menu');
  const enCarta = tab === 'menu';
  /* Una mesa que no existe en el local no se guarda: la carta lo dice y no
     deja pedir a esa mesa (auditoría 1.12, M01). */
  /* Pedido de prueba del dueño (ficha 2.2): guarda el pase de la URL. */
  /* Mientras el pase vale, la carta lo dice (auditoría 26-nov, hallazgo 3):
     una nota escrita en el pedido no lo vuelve prueba; este modo sí. */
  const [enPrueba, setEnPrueba] = useState(false);
  useEffect(() => {
    capturarPasePrueba(restaurantId);
    const abierto = capturarOrigen(restaurantId, cartel?.oferta ?? null);
    if (abierto && !muestra) void contarVisitaDeCartel(restaurantId, abierto).catch(() => {});
    setEnPrueba(!!leerPasePrueba(restaurantId));
  }, [restaurantId, cartel, muestra]);
  // Va después de guardar el origen: de ahí lee la oferta quien vuelve sin el enlace.
  const products = useOfertaCartel(restaurantId, carta, cartel, timezone, !ordersEnabled || !!initialMesa);
  /* Una pausa con hora de fin termina sola: la carta se recarga a esa hora
     y vuelven el carrito y los botones, sin que el comensal tenga que saberlo. */
  useEffect(() => {
    if (!pausa?.hasta) return;
    const falta = new Date(pausa.hasta).getTime() - Date.now();
    if (!(falta > 0) || falta > 6 * 3600_000) return;
    const t = setTimeout(() => window.location.reload(), falta + 1500);
    return () => clearTimeout(t);
  }, [pausa?.hasta]);
  const pedidos = ordersEnabled && !pausa;
  const mesaInvalida = initialMesa && initialMesa > 0 && !mesaExiste(initialMesa, config.dineInTableCount) ? initialMesa : null;
  useEffect(() => {
    if (initialMesa && initialMesa > 0) {
      // Una dirección vieja que se reabre sola no re-marca la mesa (ver
      // escaneadaEn): ahí deciden localStorage + TTL si sigue vigente.
      const escaneada = escaneadaEn();
      if (escaneada !== null && mesaExiste(initialMesa, config.dineInTableCount)) {
        setScannedTable(restaurantId, initialMesa, escaneada);
      }
      // Se borra el ?mesa= de la URL tras leerlo: si no, cada vez que el
      // navegador recarga o restaura esta misma pestaña (común en iOS/Android
      // horas después) se vuelve a "escanear" la mesa y el TTL de la sesión
      // nunca llega a cumplirse. En `/m/<slug>/<mesa>` la mesa va en la ruta y
      // no se puede quitar: por eso queda anotada la hora en que se leyó.
      const params = new URLSearchParams(window.location.search);
      params.delete('mesa');
      const qs = params.toString();
      // Se conserva el estado que ya hay: sin las marcas de Next, cerrar una
      // hoja («Atrás») recargaba la carta entera.
      const estado = window.history.state as Record<string, unknown> | null;
      window.history.replaceState({ ...estado, [MARCA_MESA]: estado?.[MARCA_MESA] ?? Date.now() }, '', window.location.pathname + (qs ? `?${qs}` : ''));
    }
  }, [initialMesa, restaurantId, config.dineInTableCount]);

  /* QR de mesa → directo a la carta (auditoría 2026-10-02, D-7). El
     comensal ya está sentado: la portada a pantalla completa le pedía un
     toque más («Ver el menú») antes del primer platillo. Con mesa, el menú
     se pinta como sin portada —y entonces la carta lleva arriba el nombre
     del restaurante, que es lo que hace el catálogo cuando no hay portada—.
     El enlace general y el de redes siguen abriendo en la portada. */
  /* CABECERA BREVE (auditoría «La carta que vende», CV-11). La portada de
     pantalla completa no enseñaba ni un plato y pedía un toque más. Ahora,
     salvo que el dueño la pida (`portadaCompleta`), la carta abre con la
     franja «directo» —logo, nombre y lema— y la comida empieza de
     inmediato. Con QR de mesa, siempre la franja: el comensal ya está
     sentado. Vitrina conserva su cartel y «Sin portada» se respeta. */
  const cfg = useMemo(() => {
    const v = config.portadaVariant;
    if (v === 'vitrina' || v === 'none' || v === 'directo') return config;
    const conMesa = !!initialMesa && initialMesa > 0;
    if (config.portadaCompleta && !conMesa) return config;
    return { ...config, portadaVariant: 'directo' as const };
  }, [config, initialMesa]);

  /* La portada Vitrina vende con una foto. Si el dueño no subió imagen de
     fondo, se usa la de un producto de su carta: primero uno marcado como
     favorito/destacado (la misma regla que la carta), si no el primero con foto. */
  const vitrinaFoto = useMemo(() => {
    if (cfg.portadaVariant !== 'vitrina' || cfg.backgroundImage) return null;
    const conFoto = products.filter((p) => p.image_url);
    const fav = conFoto.find((p) => esDestacado(p.tags));
    return (fav ?? conFoto[0])?.image_url ?? null;
  }, [cfg.portadaVariant, cfg.backgroundImage, products]);

  const vitrina = isVitrina(cfg);
  /* La franja «directo» (logo, nombre, ⓘ y la etiqueta de mesa) acompaña a
     todas las pestañas; un cartel de pantalla entera, solo a «Menú». */
  const portadaBreve = cfg.portadaVariant === 'directo' || cfg.portadaVariant === 'none';

  return (
    <ThemeProvider config={cfg} content={content}>
      <LocaleProvider restaurantId={restaurantId} extraLanguages={menuLanguages}>
      <CartProvider restaurantId={restaurantId}>
      <GrupoProvider
        restaurantId={restaurantId}
        restaurante={checkoutData?.restaurantName ?? cfg.brandName}
        zona={timezone}
        activo={!muestra && pedidos && !!checkoutData?.pedidoEntreAmigos}
        disponible={!checkoutData?.blockedReason}
      >
      <PuntosCartaProvider regla={puntosCarta}>
        {!muestra && <OfflineSupport />}
        {!muestra && <VisitTracker restaurantId={restaurantId} />}
        {/* El lienzo ya no es una columna de 460 px para todos: el menú se
            comparte por link y se abre en tablet y escritorio, donde esa
            columna dejaba dos franjas vacías a los lados. El ancho lo pone
            `.menu-canvas` a partir de `data-canvas` en <html> (globals.css),
            no este componente: así es correcto ya en el primer pintado. */}
        <main
          className="themed-type menu-canvas"
          style={{
            // Vitrina: la barra de arriba es fija, así que el contenido arranca
            // debajo de ella; y abajo ya no hay barra de navegación que reservar.
            paddingTop: vitrina ? `calc(${VITRINA_TOP_H}px + env(safe-area-inset-top, 0px))` : undefined,
            // Barra fija inferior (4 tabs + bolsa flotante): reserva espacio cómodo.
            paddingBottom: `calc(${vitrina ? (ordersEnabled || loyaltyOn ? 'var(--m-nav-h) + 28px' : '24px') : pedidos ? 'var(--m-nav-h) + 20px' : '64px'} + env(safe-area-inset-bottom, 0px))`,
          }}
        >
          <Cinta />
          {/* Con las animaciones prendidas, la portada se queda atrás al bajar
              ([data-portada-viva] en globals.css). `contents`: la envoltura no
              crea caja, así que no cambia nada de cómo se maqueta. */}
          <div data-portada-viva={cfg.animations ? '' : undefined} style={{ display: enCarta || portadaBreve ? 'contents' : 'none' }}>
            <Portada isOpen={isOpen} pausado={!!pausa} cierraEn={cierraEn} fallbackImage={vitrinaFoto} whatsappNumber={whatsappNumber} onOpenInfo={restaurantInfo ? () => setInfoOpen(true) : undefined} />
          </div>
          <div id="menu" style={{ scrollMarginTop: 16, paddingTop: 12 }}>
            {enCarta && enPrueba && pedidos && (
              <p role="status" className="note note-alt" style={{ marginBottom: 14, fontSize: 13 }}>
                <Icon name="sparkle" size={15} /> Modo prueba: este pedido no contará en tus ventas, caja ni existencias, y no avisa a nadie.
              </p>
            )}
            {enCarta && isOpen && pausa && (
              <div
                role="status"
                style={{
                  display: 'flex', gap: 12, alignItems: 'flex-start',
                  background: 'var(--c-warn-bg)', border: '1px solid var(--c-warn-line)',
                  borderRadius: 'var(--radius-lg)', padding: '13px 15px', marginBottom: 14,
                }}
              >
                <span style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: 1 }}>
                  <Icon name="clock" size={18} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--u-text)' }}>{pausa.mensaje}</div>
                  <p style={{ fontSize: 12.5, color: 'var(--u-text-2)', marginTop: 2, lineHeight: 1.5 }}>
                    Puedes ver el menú. {pausa.regreso ?? 'Vuelve a intentarlo en un rato.'}
                  </p>
                </div>
              </div>
            )}
            {enCarta && !isOpen && (
              <div
                role="status"
                style={{
                  display: 'flex', gap: 12, alignItems: 'flex-start',
                  background: 'color-mix(in srgb, var(--c-danger, #f87171) 10%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--c-danger, #f87171) 30%, transparent)',
                  borderRadius: 'var(--radius-lg)', padding: '13px 15px', marginBottom: 14,
                }}
              >
                <span style={{ color: 'var(--c-danger, #f87171)', flexShrink: 0, marginTop: 1 }}>
                  <Icon name="clock" size={18} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--u-text)' }}>
                    {content.portada.badgeClosed}
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--u-text-2)', marginTop: 2, lineHeight: 1.5 }}>
                    {ordersEnabled && aceptaProgramados
                      ? `${reopenHint ? `Abrimos ${reopenHint}. ` : ''}Puedes dejar tu pedido programado desde ya.`
                      : ordersEnabled
                      ? `Puedes ver el menú. Los pedidos en línea ${reopenHint ? `abren ${reopenHint}` : 'no están disponibles ahora'}.`
                      : reopenHint ? `Abrimos ${reopenHint}.` : 'Vuelve dentro de nuestro horario de atención.'}
                  </p>
                </div>
              </div>
            )}
            <MenuClient initialPlato={initialPlato} masPedidos={masPedidos} estados={estados} encargos={encargos} encargosOrdersEnabled={encargosOrdersEnabled} initialVistaEncargos={initialVistaEncargos} initialTrabajoId={initialTrabajoId} categories={categories} products={products} ordersEnabled={pedidos} restaurantId={restaurantId} timezone={timezone} llamadaMeseroEnabled={llamadaMeseroEnabled} initialMesa={mesaInvalida ? undefined : initialMesa}
          mesaInvalida={mesaInvalida} loyaltyOn={loyaltyOn} rewardsCatalog={rewardsCatalog} googleAuthEnabled={googleAuthEnabled} regaloCarta={muestra ? null : regaloCarta} whatsappNumber={whatsappNumber} restaurantLat={restaurantLat} restaurantLng={restaurantLng} deliveryRadiusKm={deliveryRadiusKm} googleReviewUrl={googleReviewUrl} checkoutData={checkoutData} restaurantInfo={restaurantInfo} puntosCarta={puntosCarta} infoOpen={infoOpen} onOpenInfo={restaurantInfo ? () => setInfoOpen(true) : undefined} onCloseInfo={() => setInfoOpen(false)} onTabChange={setTab} />
          </div>
          {enCarta && vitrina && cfg.launchMode && (
            <VitrinaArchivo
              archivo={archivo}
              avisame={enlaceAvisame(whatsappNumber, content.vitrina.nextTitle)}
              foto={cfg.backgroundImage || vitrinaFoto || products.find((p) => p.image_url)?.image_url || null}
            />
          )}
          {enCarta && vitrina && (
            <footer className="m-vfoot">
              <span>{cfg.brandName}</span>
              {[cfg.tagline, cfg.zone].filter(Boolean).length > 0 && <span>{[cfg.tagline, cfg.zone].filter(Boolean).join(' · ')}</span>}
              <span>Hecho con Leogin</span>
            </footer>
          )}
        </main>
        {!muestra && <InstallBanner brandName={cfg.brandName} />}
      </PuntosCartaProvider>
      </GrupoProvider>
      </CartProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
