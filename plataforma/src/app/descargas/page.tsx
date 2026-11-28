import type { Metadata } from 'next';
import { imagenesWeb } from '@/lib/og-web';
import { marketingUrl } from '@/lib/tenant';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { SiteHeader, SiteFooter, SectionHead, contactHref, CONTACT_VIA } from '@/components/site-chrome';
import { DesktopPlatformNotice } from '@/components/desktop-platform-notice';
import { LeoginMark } from '@/components/leogin-logo';
import { LEOGIN_CORAL, LEOGIN_CREMA } from '@/lib/marca/trazos.mjs';
import { primerPlanConImpresion } from '@/lib/plans';

const TITULO = 'Leogin Escritorio — la app de escritorio de tu restaurante';
const DESCRIPCION =
  'Leogin Escritorio para Windows: tu panel como una app instalada, con modo cocina, impresión de comandas desde Estándar y respaldo local con una PC principal configurada.';
const ALT = 'Leogin Escritorio: tu restaurante, instalado en tu PC';

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  robots: { index: true, follow: true },
  // Sin estas etiquetas, compartir Descargas salía sin imagen (WEB-UX-11).
  alternates: { canonical: marketingUrl('/descargas') },
  openGraph: {
    title: TITULO, description: DESCRIPCION, url: marketingUrl('/descargas'),
    siteName: 'Leogin', locale: 'es_GT', type: 'website',
    images: imagenesWeb('descargas', ALT).og,
  },
  twitter: { ...imagenesWeb('descargas', ALT).twitter, title: TITULO, description: DESCRIPCION },
};

const DOWNLOAD_HREF = '/api/desktop/download-exe';

const BENEFITS = [
  {
    icon: 'monitor',
    title: 'Una app de verdad, no una pestaña',
    desc: 'Ícono en el menú Inicio y en la bandeja del sistema. Sigue corriendo aunque la cierres — minimizarla no corta nada.',
  },
  {
    icon: 'key',
    title: 'Reconoce tu restaurante solo',
    desc: 'Inicias sesión con tu correo y contraseña de siempre. Nada de códigos que copiar ni direcciones que escribir a mano.',
  },
  {
    icon: 'flame',
    title: 'Modo cocina a pantalla completa',
    desc: 'Un acceso directo abre la pantalla de cocina a pantalla completa, sin bandeja ni menús — ideal para una pantalla dedicada.',
  },
  {
    icon: 'plug',
    title: 'Respaldo cuando se corta internet',
    desc: 'Con una PC principal configurada en el local, si la nube se corta puedes seguir tomando pedidos con el respaldo local. Al volver la conexión, se sincroniza.',
  },
  {
    icon: 'upload',
    title: 'Se actualiza sola',
    desc: 'Cuando hay una versión nueva, un aviso discreto te deja elegir «Reiniciar ahora» o «Después» — nunca a media comanda.',
  },
  {
    icon: 'print',
    title: 'Imprime sin complicaciones',
    desc: 'Desde Estándar, conecta la impresora del local desde adentro de la app, sin descargar nada aparte ni copiar tokens: comandas y recibos en una impresora. En Premium, una por estación (cocina, barra…). Necesita la PC principal y una impresora térmica compatible.',
  },
];

const STEPS = [
  { n: '01', title: 'Descarga e instala', body: 'Un solo .exe, sin permisos de administrador. Doble clic y en unos segundos está lista.' },
  { n: '02', title: 'Inicia sesión con tu cuenta', body: 'El mismo correo y contraseña de siempre. La app reconoce sola a qué restaurante perteneces.' },
  { n: '03', title: 'Ya estás en tu panel', body: 'Tu panel de siempre, ahora como una app instalada, con bandeja y atajos. Desde Estándar, también la impresión.' },
];

const FAQS = [
  { q: '¿Tiene un costo aparte?', a: 'No. Leogin Escritorio está incluido en tu cuenta de Leogin — no es un producto ni un cargo separado.' },
  { q: '¿Necesito crear otra cuenta para usarla?', a: 'No. Es la misma cuenta con la que ya entras a tu panel desde el navegador.' },
  { q: '¿Funciona si se corta el internet?', a: 'Sí, si tu local tiene una PC principal configurada con el respaldo local: esa PC sigue recibiendo pedidos (y, desde Estándar, imprimiéndolos) mientras la nube no responde, y todo se sincroniza al volver la conexión. Esa PC y la red del local tienen que seguir encendidas. La configuramos contigo.' },
  { q: '¿Windows me va a mostrar una advertencia al instalar?', a: 'Por ahora puede mostrarla: Windows marca como «Editor no reconocido» los programas que aún no tienen firma digital, y la nuestra está en trámite. Mientras tanto instalamos Leogin Escritorio contigo, para que no tengas que decidir solo frente a esa pantalla. Tu panel funciona completo desde el navegador sin instalar nada.' },
  /* Escritorio (auditoría funcional, 2.ª ronda): «sin perder ninguna
     función» chocaba con la misma página, que pide una PC principal con
     Windows para imprimir sola y para el respaldo sin internet. */
  { q: '¿Hay versión para Mac?', a: `Todavía no: Leogin Escritorio es solo para Windows. En una Mac usas el panel completo desde el navegador: pedidos, cocina, caja y reportes. Lo que necesita Windows es la PC principal, que imprime las comandas sola (desde ${primerPlanConImpresion()}) y sirve de respaldo si se corta el internet. Si tu local tiene una PC con Windows configurada como principal, la Mac trabaja junto a ella: lo que pidas desde la Mac también sale impreso. Sin esa PC, la Mac necesita internet y no imprime por su cuenta.` },
  { q: '¿Cómo la desinstalo?', a: 'Como cualquier programa de Windows: Configuración → Aplicaciones → Leogin → Desinstalar. Se quita por completo, sin dejar residuos.' },
];

export default function DescargasPage() {
  return (
    <div style={{ width: '100%' }}>
      <SiteHeader />

      <main id="contenido" tabIndex={-1} className="anim-fade-up">
        {/* ── Portada ───────────────────────────────────────── */}
        <section className="lp-shell" style={{ textAlign: 'center', padding: 'clamp(48px, 7vw, 88px) 20px clamp(28px, 4vw, 40px)' }}>
          <div className="lp-eyebrow">Leogin Escritorio</div>
          <h1 className="lp-h1" style={{ fontSize: 'clamp(34px, 5.4vw, 58px)', marginTop: 16, maxWidth: 760, marginInline: 'auto' }}>
            Tu restaurante, <span style={{ color: 'var(--brand-accent-ink)' }}>instalado</span> en tu PC.
          </h1>
          <p className="lp-lead" style={{ margin: '18px auto 0', maxWidth: 560 }}>
            El mismo panel que ya conoces, pero como una app de verdad: ícono propio, siempre a la mano
            en la bandeja del sistema y con modo cocina a pantalla completa.
          </p>

          <div style={{ marginTop: 30 }}>
            <a href={DOWNLOAD_HREF} className="lp-btn lp-btn-lg lp-btn-primary">
              <Icon name="download" size={19} /> Descargar para Windows
            </a>
            <div>
              <span className="lp-body" style={{ fontSize: 13, marginTop: 14, display: 'inline-block', color: 'var(--u-text-4)' }}>
                Windows 10/11 (64 bits) · incluido en tu cuenta
              </span>
              {/* Auditoría de lanzamiento 2026-11-23 (WEB-08, LZ-06/07): mientras
                  el instalador no tenga firma y el respaldo local no esté
                  ensayado con equipo, Escritorio se ofrece con acompañamiento. */}
              {/* El aviso de firma pendiente vive más abajo; aquí, junto al
                  botón, el camino para pedir la instalación y la opción de no
                  instalar nada (WEB-UX-06). */}
              <p className="lp-body" style={{ fontSize: 13, margin: '8px auto 0', maxWidth: 520, color: 'var(--u-text-3)' }}>
                Por ahora lo instalamos contigo:{' '}
                <a href={contactHref('Hola, quiero instalar Leogin Escritorio en mi restaurante')} style={{ color: 'var(--brand-accent-ink)', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                  escríbenos {CONTACT_VIA}
                </a>
                . Si no quieres instalar nada, el mismo panel funciona en el navegador. La impresión y el
                trabajo en red local requieren una PC principal configurada y equipo compatible.
              </p>
            </div>
            <DesktopPlatformNotice />
          </div>

          {/* Tira de confianza */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 28 }}>
            {[
              { icon: 'key', label: 'Reconoce tu restaurante solo' },
              { icon: 'plug', label: 'Respaldo local' },
              { icon: 'upload', label: 'Se actualiza sola' },
              { icon: 'print', label: 'Impresión desde Estándar' },
            ].map((c) => (
              <span key={c.label} className="lp-chip">
                <Icon name={c.icon} size={14} style={{ color: 'var(--brand-accent-ink)' }} /> {c.label}
              </span>
            ))}
          </div>
        </section>

        {/* ── Vistazo (mockup) ──────────────────────────────── */}
        <section className="lp-shell lp-section">
          <div className="lp-split">
            <div>
              <div className="lp-eyebrow">Un vistazo</div>
              <h2 className="lp-h2" style={{ marginTop: 14 }}>
                Con ventana, bandeja y estado en vivo
              </h2>
              <p className="lp-lead" style={{ marginTop: 16, fontSize: 16 }}>
                Un punto de color en la bandeja te dice si la nube está conectada o si tu restaurante
                está operando con el respaldo local — sin abrir nada para saberlo.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
                {['🟢 Nube conectada', '🟡 Modo local activo', 'Instálala en cada PC del local'].map((t) => (
                  <span key={t} className="lp-chip">{t}</span>
                ))}
              </div>
            </div>
            <div className="lp-split-media" style={{ display: 'flex', justifyContent: 'center' }}>
              <DesktopMockup />
            </div>
          </div>
        </section>

        {/* ── Así de simple ─────────────────────────────────── */}
        <section className="lp-shell lp-section">
          <SectionHead
            eyebrow="Instalación"
            title="Así de simple"
            lead="Sin códigos que copiar ni direcciones que memorizar: igual de fácil que iniciar sesión en cualquier cuenta que ya usas todos los días."
            center
          />
          <div className="lp-steps" style={{ marginTop: 32 }}>
            {STEPS.map((s) => (
              <div key={s.n} className="lp-card" style={{ padding: '26px 22px' }}>
                <span className="lp-step-n">{s.n.replace('0', '')}</span>
                <h3 className="lp-h3" style={{ marginTop: 16 }}>{s.title}</h3>
                <p className="lp-body" style={{ fontSize: 13.5, marginTop: 8 }}>{s.body}</p>
              </div>
            ))}
          </div>

          {/* Aviso de SmartScreen. Antes iba en ámbar -300 sobre ámbar al 8 %:
              sobre fondo claro eso era amarillo-sobre-blanco (~2:1). Con los
              tokens --c-warn* el mismo aviso se resuelve al ámbar oscuro en
              claro y al vivo en oscuro, sin mantener dos paletas. */}
          <div
            style={{
              marginTop: 20, maxWidth: 680, marginInline: 'auto',
              fontSize: 13, lineHeight: 1.6, color: 'var(--u-text-2)',
              background: 'var(--c-warn-bg)', border: '1px solid var(--c-warn-line)',
              borderRadius: 14, padding: '14px 18px',
            }}
          >
            <strong style={{ color: 'var(--c-warn)' }}>Mientras terminamos la firma digital</strong>, Windows
            puede mostrar «Windows protegió tu PC» al abrir el instalador. Por eso lo instalamos contigo:{' '}
            <a href={contactHref('Hola, quiero instalar Leogin Escritorio en mi restaurante')} style={{ color: 'var(--brand-accent-ink)', fontWeight: 600 }}>
              escríbenos {CONTACT_VIA}
            </a>{' '}
            y lo dejamos listo juntos.
          </div>
        </section>

        {/* ── Beneficios ─────────────────────────────────────── */}
        <section className="lp-shell lp-section">
          <SectionHead
            eyebrow="Qué ganas"
            title="Todo lo que ya haces, más a la mano"
            lead="Nada nuevo que aprender: el mismo panel, con presencia real en tu PC."
            center
          />
          <div className="lp-cols" style={{ marginTop: 32 }}>
            {BENEFITS.map((f) => (
              <div key={f.title} className="lp-card lp-card-lift" style={{ padding: '18px 18px', display: 'flex', gap: 14, alignItems: 'flex-start', borderRadius: 18 }}>
                <span className="lp-icon"><Icon name={f.icon} size={19} /></span>
                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--u-text)', letterSpacing: '-0.01em' }}>{f.title}</h3>
                  <p className="lp-body" style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 5 }}>{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── FAQ ────────────────────────────────────────────── */}
        <section className="lp-shell lp-section">
          <SectionHead eyebrow="Dudas" title="Preguntas frecuentes" center />
          <div style={{ maxWidth: 820, margin: '26px auto 0' }}>
            {FAQS.map((f, i) => (
              <details key={f.q} className="lp-faq" open={i === 0}>
                <summary>
                  {f.q}
                  <Icon name="chevronDown" size={18} className="lp-faq-mark" />
                </summary>
                <p className="lp-body lp-faq-body">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ── CTA final ─────────────────────────────────────── */}
        <section className="lp-shell lp-section" style={{ paddingBottom: 'clamp(72px, 9vw, 112px)' }}>
          <div
            style={{
              position: 'relative', overflow: 'hidden', borderRadius: 28, textAlign: 'center',
              padding: 'clamp(40px, 6vw, 64px) clamp(24px, 4vw, 48px)',
              background: 'linear-gradient(150deg, #1f1e23 0%, #17161a 55%, #241a16 100%)',
              boxShadow: 'var(--lp-shadow-lg)',
            }}
          >
            <div
              aria-hidden
              style={{
                position: 'absolute', inset: 'auto -10% -55%', height: 320,
                background: 'radial-gradient(55% 75% at 50% 100%, color-mix(in srgb, var(--brand-accent) 46%, transparent), transparent 70%)',
                pointerEvents: 'none',
              }}
            />
            <div style={{ position: 'relative' }}>
              <h2 className="lp-h2" style={{ color: '#F5F3EF' }}>
                Instálala en la caja, la cocina o donde la necesites
              </h2>
              <p style={{ fontSize: 16, lineHeight: 1.6, color: 'rgba(245,243,239,0.72)', maxWidth: 480, margin: '14px auto 0' }}>
                Gratis, incluida en tu cuenta de Leogin. Instálala en cada PC del local que quieras:
                solo inicia sesión y listo.
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 30 }}>
                <a href={DOWNLOAD_HREF} className="lp-btn lp-btn-lg lp-btn-primary">
                  <Icon name="download" size={17} /> Descargar para Windows
                </a>
                <Link
                  href="/registro"
                  className="lp-btn lp-btn-lg"
                  style={{ background: 'rgba(245,243,239,0.10)', color: '#F5F3EF', borderColor: 'rgba(245,243,239,0.22)' }}
                >
                  Aún no tengo cuenta de Leogin
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

/* ── Mockup de la ventana de escritorio (CSS puro, sin imágenes) ── */
function DesktopMockup() {
  /* La ventana va CLARA: el panel real de Leogin va claro desde el rediseño
     2026-07-12, y este mockup antes leía --brand-bg/--u-text del tema, que en
     la web nueva ya resuelven a claro — pero las filas seguían con relleno
     `rgba(255,255,255,0.04)`, o sea blanco sobre blanco: los pedidos
     desaparecían. Ahora los colores de la "captura" son explícitos y no
     dependen de la paleta de la página. */
  const orders = [
    { id: '#128', table: 'Mesa 4',      status: 'Preparando', g: 'linear-gradient(135deg,#e0873b,#b45309)' },
    { id: '#129', table: 'Para llevar', status: 'Nuevo',      g: 'linear-gradient(135deg,#e8534a,#f5a030)' },
    { id: '#127', table: 'Mesa 1',      status: 'Listo',      g: 'linear-gradient(135deg,#3fa76b,#15803d)' },
  ];
  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: 440 }}>
      <div
        aria-hidden
        style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(68% 62% at 50% 42%, color-mix(in srgb, var(--brand-accent) 18%, transparent), transparent 72%)',
          pointerEvents: 'none',
        }}
      />
      <div className="lp-device lp-device-desk">
        <div className="lp-device-screen-desk" style={{ background: '#f4f4f6' }}>
          {/* Barra de título estilo Windows */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: '#fff', borderBottom: '1px solid rgba(23,22,26,0.08)' }}>
            <span style={{ width: 16, height: 16, borderRadius: 4, background: LEOGIN_CORAL, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <LeoginMark size={12} color={LEOGIN_CREMA} decorativa />
            </span>
            <span style={{ fontSize: 11, fontWeight: 650, color: 'rgba(23,22,26,0.62)' }}>Leogin</span>
            <span style={{ flex: 1 }} />
            <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: '#2f9e63', boxShadow: '0 0 0 3px rgba(47,158,99,0.16)' }} />
          </div>

          {/* Contenido: tablero de pedidos */}
          <div style={{ padding: '14px 14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 800, color: '#17161a' }}>Pedidos en vivo</span>
              <span style={{ fontSize: 9.5, fontWeight: 800, color: '#157347', background: 'rgba(21,115,71,0.10)', padding: '4px 9px', borderRadius: 99, whiteSpace: 'nowrap' }}>● Conectado</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {orders.map((o) => (
                <div key={o.id} style={{ display: 'flex', gap: 10, alignItems: 'center', background: '#fff', border: '1px solid rgba(23,22,26,0.07)', borderRadius: 12, padding: 9 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 9, flexShrink: 0, background: o.g, display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 800, color: '#fff' }}>{o.id.replace('#', '')}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: '#17161a' }}>{o.id} · {o.table}</div>
                    <div style={{ fontSize: 10, color: 'rgba(23,22,26,0.6)', marginTop: 2 }}>{o.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
