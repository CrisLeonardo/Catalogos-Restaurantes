import AssetImage from '@/components/asset-image';
import { contactoHref } from '@/lib/contacto';
import s from './local-en-pausa.module.css';

/* Quien escanea el código entra a esto: saber si puede pedir aquí. Sin el
   motivo ni ofertas de Leogin; el dueño tiene su salida abajo. */
export function LocalEnPausa({ nombre, logo }: { nombre: string; logo: string | null }) {
  return (
    <main className={s.pantalla}>
      <div className={s.centro}>
        <div className={s.logo} aria-hidden="true">
          {logo ? <AssetImage src={logo} alt="" width={72} height={72} /> : [...nombre.trim()][0]?.toUpperCase()}
        </div>
        <h1>{nombre}</h1>
        <p>Por ahora no recibe pedidos por aquí. Si estás en el local, pídele la carta al personal.</p>
        {/* Recarga la misma dirección, con su mesa: sirve aunque no haya scripts. */}
        <a href="" className={s.reintentar}>Volver a intentar</a>
      </div>
      <a
        href={contactoHref(`Hola, soy de ${nombre}. Mi carta en Leogin aparece en pausa y quiero reactivarla.`)}
        target="_blank" rel="noopener noreferrer" className={s.dueno}
      >
        ¿Es tu restaurante? Escríbenos
      </a>
    </main>
  );
}
