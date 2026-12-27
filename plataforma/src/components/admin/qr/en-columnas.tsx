import type { ReactNode } from 'react';
import s from './redes.module.css';

/* La pieza en la computadora (maqueta 2026-12-26): el cartel al centro, tan
   grande como dé la ventana, y a su derecha lo que se le hace. «Editar» toma
   el sitio de los controles, así el cartel nunca se pierde de vista. La usan
   la imagen y el video, cada uno con sus botones. */
export function EnColumnas({ cartel, bajo, editor, children }: {
  cartel: ReactNode;
  /** Lo que va pegado al cartel: en qué sale. */
  bajo: ReactNode;
  /** Abierto, reemplaza a los controles. */
  editor: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className={s.cartel}>{cartel}{bajo}</div>
      {/* La clave estrena la columna al entrar y salir de «Editar»: empieza arriba y recibe el foco. */}
      <div key={editor ? 'editar' : 'publicar'} className={s.controles}>{editor || children}</div>
    </>
  );
}
