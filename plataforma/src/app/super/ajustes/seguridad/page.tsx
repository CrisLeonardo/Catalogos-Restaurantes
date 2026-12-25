import { AvisoDeLectura, Eti, Titulo } from '@/components/super/control/piezas';
import { CerrarLasDemas, CerrarSesion, OtroTelefono, QuitarControl, QuitarTelefono } from '@/components/super/control/seguridad';
import s from '@/components/super/control/control.module.css';
import { PuertaPublica } from '@/components/super/control/esta-app';
import { estaEnControl } from '@/lib/auth/cookie-de-acceso';
import { soloSeEntraPorControl } from '@/lib/auth/puerta-del-super';
import { rootDomainForUrls } from '@/lib/tenant';
import { getSeguridad, porCerrar } from '@/lib/db/control-seguridad';
import { fechaCorta, haceTiempo } from '@/lib/dates';

export const metadata = { title: 'Seguridad — Leogin' };
export const dynamic = 'force-dynamic';

export default async function SeguridadPage() {
  const [seguridad, enControl, cerrada] = await Promise.all([getSeguridad(), estaEnControl(), soloSeEntraPorControl()]);
  const { telefonos, sesiones, otras, fallos } = seguridad;
  const faltan = porCerrar(seguridad);
  const demas = sesiones.filter((x) => !x.esta).map((x) => x.id);

  return (
    <>
      <Titulo detalle={faltan ? 'Desde aquí se controla todo Leogin. Esto lo deja bien cerrado.' : fallos.length ? 'Desde aquí se controla todo Leogin.' : 'Todo en orden. Nadie más tiene control total.'}>Seguridad</Titulo>
      <AvisoDeLectura fallos={fallos} />

      {faltan > 0 && (
        <ul className={s.tarj}>
          {telefonos.length < 2 && (
            <li className={s.lin}>
              <div><b>Agrega un segundo teléfono</b><small>Si pierdes el tuyo, hoy no podrías volver a entrar.</small></div>
              <OtroTelefono />
            </li>
          )}
          {otras.map((c) => (
            <li key={c.id} className={s.lin}>
              <div>
                <b>Otra cuenta tiene control total</b>
                <small>{c.correo}. {c.telefonos ? 'Entra con código.' : 'Nunca ha puesto su código.'} {c.entroEn ? `Entró por última vez ${haceTiempo(c.entroEn)}.` : 'Nunca ha entrado.'}</small>
              </div>
              <QuitarControl cuenta={c.id} correo={c.correo} />
            </li>
          ))}
        </ul>
      )}

      {telefonos.length > 1 && (
        <>
          <Eti n={telefonos.length}>Teléfonos con tu código</Eti>
          <ul className={s.tarj}>
            {telefonos.map((t, i) => (
              <li key={t.id} className={s.lin}>
                <div><b>Teléfono {i + 1}</b><small>Agregado el {fechaCorta(t.desde)}</small></div>
                <QuitarTelefono id={t.id} nombre={`el teléfono ${i + 1}`} />
              </li>
            ))}
          </ul>
        </>
      )}

      {sesiones.length > 0 && (
        <>
          <Eti n={sesiones.length} accion={demas.length > 1 ? <CerrarLasDemas ids={demas} /> : undefined}>Dónde está abierta tu sesión</Eti>
          <ul className={s.tarj}>
            {sesiones.map((x) => (
              <li key={x.id} className={s.lin}>
                <div>
                  <b>{x.aparato ?? 'Aparato sin identificar'}</b>
                  <small>{x.esta ? 'Este aparato' : `Se usó ${haceTiempo(x.usadaEn)}`}. Entró el {fechaCorta(x.creadaEn)}</small>
                </div>
                {!x.esta && <CerrarSesion id={x.id} />}
              </li>
            ))}
          </ul>
        </>
      )}

      {enControl && (
        <>
          <Eti>Por dónde se entra</Eti>
          <section className={s.tarj}><PuertaPublica cerrada={cerrada} publico={rootDomainForUrls()} /></section>
        </>
      )}

      <Eti>Te pide el código otra vez para</Eti>
      <p className={`${s.tarj} ${s.caja} ${s.t2}`}>
        Eliminar o pausar un local, anular un cobro, cambiar precios, reglas o tu cuenta de banco, cambiar la contraseña o el correo de alguien, crear llaves y tocar algo de esta pantalla. Vale 10 minutos.
      </p>
    </>
  );
}
