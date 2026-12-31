import type { CSSProperties, ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { imagenesWeb } from '@/lib/og-web';
import { marketingUrl, subdomainUrl, DEMO_SLUG } from '@/lib/tenant';
import { etiquetaPlan, nombrePlanMinimo } from '@/lib/planes-comparativa';
import { Icon } from '@/components/icons';
import { Leo } from '@/components/leo';
import { LeoginMark } from '@/components/leogin-logo';
import { LEOGIN_CREMA } from '@/lib/marca/trazos.mjs';
import { SiteFooter, contactHref, CONTACT_ICON, CONTACT_VIA } from '@/components/site-chrome';
import { DesktopPlatformNotice } from '@/components/desktop-platform-notice';
import { Cabecera } from '@/components/propuesta/cabecera';
import { Motor } from '@/components/propuesta/motor';
import { EscenarioEscritorio } from '@/components/propuesta/escritorio-simulador';
import '@/components/propuesta/propuesta.css';
import '@/components/propuesta/escritorio.css';

const TITULO = 'Leogin Escritorio — la app de escritorio de tu restaurante';
const DESCRIPCION =
  'Leogin Escritorio para Windows: tu panel como una app instalada, con modo cocina a pantalla completa, impresión de comandas desde Estándar y respaldo local con una PC principal configurada.';
const ALT = 'Leogin Escritorio: tu restaurante, instalado en tu PC';

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  robots: { index: true, follow: true },
  alternates: { canonical: marketingUrl('/descargas') },
  openGraph: {
    title: TITULO,
    description: DESCRIPCION,
    url: marketingUrl('/descargas'),
    siteName: 'Leogin',
    locale: 'es_GT',
    type: 'website',
    images: imagenesWeb('descargas', ALT).og,
  },
  twitter: { ...imagenesWeb('descargas', ALT).twitter, title: TITULO, description: DESCRIPCION },
};

const DOWNLOAD_HREF = '/api/desktop/download-exe';
const K = (i: number) => ({ '--k': i }) as CSSProperties;

interface Beneficio {
  titulo: string;
  texto: string;
  etiqueta: string;
  dibujo: ReactNode;
}

const BENEFICIOS: Beneficio[] = [
  {
    titulo: 'Cerrar no apaga tu local',
    texto: 'Ícono en el menú Inicio y en la bandeja del sistema con punto de estado vivo. Minimizarla o cerrarla no corta nada.',
    etiqueta: etiquetaPlan('escritorio'),
    dibujo: (
      <div className="ed-dib-bandeja">
        <span className="ed-win-ico" aria-hidden>
          <LeoginMark size={10} color={LEOGIN_CREMA} decorativa />
        </span>
        <span className="ed-dot ed-dot-verde" aria-hidden />
        <span>Nube conectada · 20:42</span>
      </div>
    ),
  },
  {
    titulo: 'Reconoce tu restaurante sola',
    texto: 'Entras con tu correo y contraseña de siempre. Sin direcciones que escribir ni códigos técnicos que copiar.',
    etiqueta: 'Un solo acceso',
    dibujo: (
      <div className="ed-dib-login" aria-hidden>
        <span style={{ width: '78%' }} />
        <span style={{ width: '58%' }} />
        <b>Entrar a mi panel</b>
      </div>
    ),
  },
  {
    titulo: 'Modo cocina sin distracciones',
    texto: 'Un acceso directo abre el tablero de cocina a pantalla completa (--kds), sin barra de Windows ni pestañas.',
    etiqueta: 'Pantalla dedicada',
    dibujo: (
      <div className="ed-dib-kds" aria-hidden>
        <i />
        <i />
        <i />
      </div>
    ),
  },
  {
    titulo: 'Imprime sin copiar tokens',
    texto: `Conecta tu impresora térmica desde el panel, sin bajar programas aparte. Una impresora desde ${nombrePlanMinimo('printing')}; una por estación en ${nombrePlanMinimo('print-stations')}.`,
    etiqueta: etiquetaPlan('printing'),
    dibujo: (
      <div className="pr-d pr-d-impr" aria-hidden>
        <span>
          <i />
          <i />
          <i />
        </span>
      </div>
    ),
  },
  {
    titulo: 'Respaldo cuando se corta internet',
    texto: 'Con la PC principal encendida, tu restaurante sigue tomando e imprimiendo pedidos por tu red local y sincroniza al volver.',
    etiqueta: 'PC principal',
    dibujo: (
      <div className="ed-dib-off" aria-hidden>
        <span className="is-local">Local activo</span>
        <span>→</span>
        <span className="is-sync">Sincronizado</span>
      </div>
    ),
  },
  {
    titulo: 'Se actualiza cuando tú digas',
    texto: 'Descarga las mejoras en silencio y te pregunta «Reiniciar ahora» o «Después» — jamás a media comanda.',
    etiqueta: 'Sin interrupciones',
    dibujo: (
      <div className="ed-dib-upd" aria-hidden>
        <b>Nueva versión</b>
        <span>
          <em>Ahora</em>
          <em className="sec">Después</em>
        </span>
      </div>
    ),
  },
];

const PASOS = [
  {
    n: '1',
    titulo: 'Descarga e instala',
    texto: 'Un solo instalador .exe liviano (~10 MB), sin permisos de administrador. Doble clic y en segundos aparece en tu menú Inicio.',
  },
  {
    n: '2',
    titulo: 'Inicia sesión con tu cuenta',
    texto: 'El mismo correo y contraseña de siempre. La app detecta sola a qué restaurante perteneces y abre tu panel al instante.',
  },
  {
    n: '3',
    titulo: 'Enciende «PC principal» si imprimes',
    texto: 'Solo si esa PC va a imprimir comandas o respaldar sin internet: un interruptor en Mi PC del local descarga y activa el servicio solo.',
  },
];

const NAVEGADOR_ITEMS = [
  'Panel completo desde cualquier Windows, Mac, tablet o celular',
  'Pedidos en vivo, pantalla de cocina, caja, inventario y reportes',
  'Cero descargas: abres el enlace y trabajas al instante',
  'Si hay una PC Windows principal en el local, lo que pidas desde aquí también sale impreso',
];

const ESCRITORIO_ITEMS = [
  'Todo lo del navegador en una ventana propia, sin pestañas que cerrar por error',
  'Ícono en la bandeja de Windows con punto de estado vivo (nube o respaldo local)',
  'Modo cocina a pantalla completa con acceso directo (--kds)',
  `Impresión directa de comandas y recibos desde ${nombrePlanMinimo('printing')} (con PC principal)`,
  'Respaldo local en tu Wi-Fi si se corta internet y sincronización automática al volver',
];

const FAQS = [
  {
    q: '¿Tiene un costo aparte?',
    a: `No. Leogin Escritorio está incluido desde el plan ${nombrePlanMinimo('escritorio')}, sin cargo aparte. En los demás planes usas tu panel desde el navegador.`,
  },
  {
    q: '¿Necesito crear otra cuenta para usarla?',
    a: 'No. Es la misma cuenta con la que ya entras a tu panel desde el navegador. Si manejas varios restaurantes, puedes cambiar desde el menú de la bandeja.',
  },
  {
    q: '¿Funciona si se corta el internet?',
    a: `Sí, si tu local tiene una PC principal configurada con el respaldo local: esa PC sigue recibiendo pedidos (y, desde ${nombrePlanMinimo('printing')}, imprimiéndolos) mientras la nube no responde, y todo se sincroniza al volver la conexión. Esa PC y la red del local tienen que seguir encendidas. La configuramos contigo.`,
  },
  {
    q: '¿Windows me va a mostrar una advertencia al instalar?',
    a: 'Por ahora puede mostrar «Windows protegió tu PC»: Windows marca como «Editor no reconocido» los programas que aún no tienen firma digital, y la nuestra está en trámite. Mientras tanto instalamos Leogin Escritorio contigo, para que no tengas que decidir solo frente a esa pantalla. Y si prefieres no instalar nada, tu panel funciona completo desde el navegador.',
  },
  {
    q: '¿Hay versión para Mac?',
    a: `Todavía no: Leogin Escritorio es solo para Windows 10 y 11. En una Mac usas el panel completo desde el navegador: pedidos, cocina, caja y reportes. Lo que necesita Windows es la PC principal, que imprime las comandas sola (desde ${nombrePlanMinimo('printing')}) y sirve de respaldo si se corta el internet. Si tu local tiene una PC con Windows configurada como principal, la Mac trabaja junto a ella: lo que pidas desde la Mac también sale impreso.`,
  },
  {
    q: '¿Cómo la desinstalo si ya no la necesito?',
    a: 'Como cualquier programa de Windows: Configuración → Aplicaciones → Leogin → Desinstalar. Se quita por completo, sin dejar residuos. Y si apagaste «PC principal» desde tu panel (incluso desde el celular), el servicio local también se detiene solo.',
  },
];

export default function DescargasPage() {
  const demoUrl = subdomainUrl(DEMO_SLUG);
  const instalarHref = contactHref('Hola, quiero instalar Leogin Escritorio en mi restaurante');
  const ayudaHref = contactHref('Hola, tengo una duda sobre Leogin Escritorio');

  return (
    <div className="pr">
      <Motor />
      <div className="pr-avance" aria-hidden />
      <Cabecera demoUrl={demoUrl} contacto={ayudaHref} rutaActual="descargas" />

      <main id="contenido" tabIndex={-1}>
        {/* ── 1 · Hero + Simulador interactivo de Windows ─────── */}
        <section className="ed-hero">
          <div className="pr-in">
            <div className="ed-hero-grid">
              <div className="ed-hero-copy">
                <p className="pr-etiqueta">Leogin Escritorio · Windows 10 / 11</p>
                <h1 className="pr-h1">
                  <span className="pr-h1-l">
                    <span style={{ '--i': 0 } as CSSProperties}>Tu</span>{' '}
                    <span style={{ '--i': 1 } as CSSProperties}>restaurante,</span>
                  </span>
                  <span className="pr-h1-l pr-h1-acento">
                    <span style={{ '--i': 2 } as CSSProperties}>instalado</span>{' '}
                    <span style={{ '--i': 3 } as CSSProperties}>en</span>{' '}
                    <span style={{ '--i': 4 } as CSSProperties}>tu</span>{' '}
                    <span style={{ '--i': 5 } as CSSProperties}>PC.</span>
                  </span>
                </h1>
                <p className="pr-lead">
                  El mismo panel que ya conoces, pero como una app de verdad en Windows: ícono propio en la bandeja,
                  modo cocina a pantalla completa, impresión directa y respaldo si se cae el internet.
                </p>

                <div className="pr-hero-ctas">
                  <a href={DOWNLOAD_HREF} className="pr-btn pr-btn-coral pr-btn-lg">
                    <Icon name="download" size={19} />
                    Descargar para Windows
                  </a>
                  <a href={instalarHref} target="_blank" rel="noopener noreferrer" className="pr-btn pr-btn-linea pr-btn-lg">
                    <Icon name={CONTACT_ICON} size={18} />
                    Instalarlo contigo
                  </a>
                </div>

                <p className="pr-micro">
                  Windows 10/11 (64 bits) · Instalador liviano (~10 MB) · Incluido desde {nombrePlanMinimo('escritorio')}.
                </p>

                <p className="ed-hero-ayuda">
                  Por ahora lo instalamos contigo:{' '}
                  <a href={instalarHref} target="_blank" rel="noopener noreferrer">
                    escríbenos {CONTACT_VIA}
                  </a>
                  . Si prefieres no instalar nada, todo tu panel ya corre desde el navegador.
                </p>

                <DesktopPlatformNotice variante="pr" />
              </div>

              <EscenarioEscritorio />
            </div>

            <ul className="pr-garantias">
              <li>Incluido en tu cuenta</li>
              <li>Sin permisos de administrador</li>
              <li>Prueba los 4 modos arriba</li>
            </ul>
          </div>
        </section>

        {/* ── 2 · Sección oscura: Un interruptor convierte una PC en la principal ── */}
        <section className="pr-sec ed-arq" aria-labelledby="ed-arq-titulo">
          <div className="ed-arq-plato" aria-hidden />
          <div className="pr-in">
            <div className="ed-arq-cab">
              <div>
                <p className="pr-etiqueta pr-etiqueta-claro">Arquitectura del local</p>
                <h2 id="ed-arq-titulo" className="pr-h2 pr-h2-claro" data-pr-titulo>
                  <span><i>Un interruptor,</i></span>{' '}
                  <span className="pr-vid-acento"><i>cero enredos.</i></span>
                </h2>
              </div>
              <p className="pr-lead pr-lead-claro">
                Instala Leogin Escritorio en todas las PCs del local que quieras. Solo una —la que está en caja o junto
                a la impresora— enciende el interruptor «PC principal» para imprimir sola y respaldar sin internet.
              </p>
            </div>

            <div className="ed-red" data-pr-papeles>
              <div className="ed-red-col">
                <div className="ed-red-nodo">
                  <span className="ed-red-ico" aria-hidden>
                    <Icon name="users" size={19} />
                  </span>
                  <div>
                    <b>Meseros y clientes</b>
                    <small>Piden desde celular, tablet o Mac</small>
                  </div>
                </div>
                <div className="ed-red-nodo">
                  <span className="ed-red-ico" aria-hidden>
                    <Icon name="cocina" size={19} />
                  </span>
                  <div>
                    <b>Pantalla de cocina</b>
                    <small>Modo --kds a pantalla completa</small>
                  </div>
                </div>
                <div className="ed-red-nodo">
                  <span className="ed-red-ico" aria-hidden>
                    <Icon name="print" size={19} />
                  </span>
                  <div>
                    <b>Impresoras térmicas</b>
                    <small>Cocina, barra o recibos en caja</small>
                  </div>
                </div>
              </div>

              <div className="ed-red-conector" aria-hidden>
                <span>Red local</span>
                <i />
              </div>

              <div className="ed-red-centro">
                <span className="ed-red-switch">
                  <i aria-hidden />
                  PC PRINCIPAL ACTIVA
                </span>
                <h3>La PC de caja con Leogin Escritorio</h3>
                <p>
                  Al encender el interruptor en <b>Mi PC del local</b>, descarga el servicio automáticamente y empieza a
                  imprimir y respaldar. Si lo apagas —incluso desde tu celular— se detiene solo sin borrar tus impresoras.
                </p>
                <div className="ed-red-chips">
                  <span>Imprime desde {nombrePlanMinimo('printing')}</span>
                  <span>Respaldo sin internet</span>
                  <span>Auto-actualizable</span>
                </div>
              </div>

              <div className="ed-red-conector" aria-hidden>
                <span>Sincroniza</span>
                <i />
              </div>

              <div className="ed-red-col">
                <div className="ed-red-nodo">
                  <span className="ed-red-ico" aria-hidden>
                    <Icon name="globe" size={19} />
                  </span>
                  <div>
                    <b>Nube de Leogin</b>
                    <small>Carta QR, pedidos en línea y tus reportes al día</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="ed-arq-dos">
              <article className="ed-arq-card">
                <span className="ed-arq-card-tag">Estación ligera · ~10 MB</span>
                <h3>En cualquier PC del restaurante</h3>
                <p>
                  Baja rápido porque no carga binarios extra si no los necesitas. Perfecta para una segunda caja, la
                  oficina del gerente o una pantalla dedicada solo a la cocina.
                </p>
              </article>
              <article className="ed-arq-card">
                <span className="ed-arq-card-tag">Con interruptor «PC principal»</span>
                <h3>Una sola PC gobierna impresoras y respaldo</h3>
                <p>
                  Solo esa computadora descarga el agente local cuando tú lo activas. Requiere Windows 10/11, red local
                  encendida e impresora térmica compatible para la impresión automática.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ── 3 · Bento de beneficios ─────────────────────────── */}
        <section className="pr-sec pr-incluye" aria-labelledby="ed-ganas-titulo">
          <div className="pr-in">
            <p className="pr-etiqueta">Qué ganas en el turno</p>
            <h2 id="ed-ganas-titulo" className="pr-h2" data-pr-titulo>
              <span><i>Nada nuevo que aprender.</i></span>{' '}
              <span><i>Mucho más a la mano.</i></span>
            </h2>
            <p className="pr-lead pr-quees-lead">
              Cada mejora que publicamos en la web llega sola a tu app de escritorio: siempre trabajas con la última
              versión, pero con la solidez de un programa instalado.
            </p>

            <ul className="pr-bento" data-pr-papeles>
              {BENEFICIOS.map((b, i) => (
                <li key={b.titulo} className="pr-b" style={K(i)}>
                  <div className="pr-b-dibujo">{b.dibujo}</div>
                  <h3>{b.titulo}</h3>
                  <p>{b.texto}</p>
                  <span className="pr-b-plan">{b.etiqueta}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── 4 · Instalación en 3 pasos + Aviso SmartScreen ──── */}
        <section className="pr-sec ed-pasos" aria-labelledby="ed-pasos-titulo">
          <div className="pr-in">
            <div className="pr-empezar-cab">
              <div>
                <p className="pr-etiqueta">Instalación</p>
                <h2 id="ed-pasos-titulo" className="pr-h2" data-pr-titulo>
                  <span><i>Lista en tu mostrador</i></span>{' '}
                  <span><i>en tres pasos.</i></span>
                </h2>
              </div>
              <p className="pr-lead">
                Igual de fácil que abrir tu correo: sin claves raras, sin permisos de administrador y sin configurar
                direcciones a mano.
              </p>
            </div>

            <ol className="pr-tres" data-pr-papeles>
              {PASOS.map((p, i) => (
                <li key={p.n} style={K(i)}>
                  <b>{p.n}</b>
                  <h3>{p.titulo}</h3>
                  <p>{p.texto}</p>
                </li>
              ))}
            </ol>

            <div className="ed-aviso-firma" role="note">
              <Icon name="alertCircle" size={20} aria-hidden />
              <div>
                <strong>Mientras terminamos nuestra firma digital de Windows</strong>, el instalador puede mostrar el
                aviso «Windows protegió tu PC». Por eso la instalamos contigo sin costo:{' '}
                <a href={instalarHref} target="_blank" rel="noopener noreferrer">
                  escríbenos {CONTACT_VIA}
                </a>{' '}
                y la dejamos lista juntos en minutos.
              </div>
            </div>
          </div>
        </section>

        {/* ── 5 · Comparativa honesta: Navegador vs. Escritorio ── */}
        <section className="pr-sec" aria-labelledby="ed-comp-titulo">
          <div className="pr-in">
            <p className="pr-etiqueta">¿Cuál me conviene?</p>
            <h2 id="ed-comp-titulo" className="pr-h2" data-pr-titulo>
              <span><i>Navegador o Escritorio:</i></span>{' '}
              <span><i>el mismo panel.</i></span>
            </h2>
            <p className="pr-lead pr-quees-lead">
              No tienes que elegir uno solo. Muchos restaurantes usan Escritorio en la PC de caja y el navegador en los
              celulares de los meseros o en la Mac del dueño.
            </p>

            <div className="ed-comp-grid" data-pr-papeles>
              <article className="ed-comp-card">
                <div className="ed-comp-cab">
                  <h3>En el navegador</h3>
                  <span className="ed-comp-chip">Cualquier equipo</span>
                </div>
                <ul className="ed-comp-lista">
                  {NAVEGADOR_ITEMS.map((item) => (
                    <li key={item}>
                      <Icon name="check" size={18} aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="ed-comp-nota">
                  Ideal para celulares, tablets, Mac y para empezar hoy mismo sin instalar nada.
                </p>
              </article>

              <article className="ed-comp-card is-destacada">
                <div className="ed-comp-cab">
                  <h3>Leogin Escritorio</h3>
                  <span className="ed-comp-chip">Windows 10 / 11</span>
                </div>
                <ul className="ed-comp-lista">
                  {ESCRITORIO_ITEMS.map((item) => (
                    <li key={item}>
                      <Icon name="check" size={18} aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="ed-comp-nota">
                  Ideal para la computadora fija de caja, mostrador o la pantalla dedicada de cocina.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ── 6 · Preguntas frecuentes ────────────────────────── */}
        <section id="preguntas-escritorio" className="pr-sec pr-faq" aria-labelledby="ed-faq-titulo">
          <div className="pr-in pr-faq-grid">
            <div className="pr-faq-lado">
              <p className="pr-etiqueta">Dudas frecuentes</p>
              <h2 id="ed-faq-titulo" className="pr-h2" data-pr-titulo>
                <span><i>Todo claro antes</i></span>{' '}
                <span><i>de instalar.</i></span>
              </h2>
              <p className="pr-lead">
                ¿Tienes una impresora específica o quieres revisar tu red antes?{' '}
                <a
                  href={ayudaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--pr-coral-ink)', fontWeight: 700, textUnderlineOffset: 3 }}
                >
                  Escríbenos {CONTACT_VIA}
                </a>
                .
              </p>
            </div>

            <div className="pr-faq-lista">
              {FAQS.map((f, i) => (
                <details key={f.q} className="pr-det" open={i === 0}>
                  <summary>
                    <span>{f.q}</span>
                    <span className="pr-det-mas" aria-hidden>
                      <i />
                      <i />
                    </span>
                  </summary>
                  <div className="pr-det-cuerpo">
                    <p>{f.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── 7 · Cierre con Leo ──────────────────────────────── */}
        <section className="pr-cierre">
          <div className="pr-in">
            <div className="pr-cierre-banda">
              <div className="pr-cierre-plato" aria-hidden />
              <div className="pr-cierre-leo" aria-hidden>
                <Leo id="pr-leo-descargas" />
              </div>
              <div className="pr-cierre-texto">
                <h2 className="pr-h2 pr-h2-claro" data-pr-titulo>
                  <span><i>Instálala en caja,</i></span>{' '}
                  <span><i>cocina o mostrador.</i></span>
                </h2>
                <p className="pr-lead pr-lead-claro">
                  Incluida desde el plan {nombrePlanMinimo('escritorio')}, sin cargo aparte. Descárgala en cada PC Windows del local que necesites, inicia
                  sesión y empieza a despachar.
                </p>
                <div className="pr-hero-ctas">
                  <a href={DOWNLOAD_HREF} className="pr-btn pr-btn-coral pr-btn-lg">
                    <Icon name="download" size={18} />
                    Descargar para Windows
                  </a>
                  <Link href="/registro" className="pr-btn pr-btn-linea-claro pr-btn-lg">
                    Aún no tengo cuenta de Leogin
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
