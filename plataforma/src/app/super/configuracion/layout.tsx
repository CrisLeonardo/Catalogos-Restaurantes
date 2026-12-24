import type { ReactNode } from 'react';
import MandosDeCuenta from '@/components/super/control/cuenta';
import Pestanas from '@/components/super/control/pestanas';
import { Cabeza, Vista, Zona } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';

export default function AjustesLayout({ children }: { children: ReactNode }) {
  return (
    <Vista>
      <Cabeza titulo="Ajustes"><span className={s.soloTel}><MandosDeCuenta clase={`${s.boton} ${s.suave} ${s.icono}`} /></span></Cabeza>
      <Zona tope>
        <Pestanas
          base="/super/configuracion" nombre="Partes de Ajustes"
          partes={[{ seg: '', titulo: 'Precios y cobro' }, { seg: 'soporte', titulo: 'Tu contacto' }, { seg: 'portada', titulo: 'Portada' }, { seg: 'api', titulo: 'Llaves' }, { seg: 'bitacora', titulo: 'Bitácora' }]}
        />
        {children}
      </Zona>
    </Vista>
  );
}
