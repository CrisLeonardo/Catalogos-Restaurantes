import Link from 'next/link';
import NotasDeBitacora from '@/components/super/control/notas-bitacora';
import { Titulo, Vacio } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { currentSuperAdmin } from '@/lib/auth/super-admin-guard';
import { listSuperAdminLog } from '@/lib/db/super-admin-log';
import { accionesDelGrupo, type GrupoDeNotas } from '@/lib/super/bitacora';

export const metadata = { title: 'Bitácora — Leogin' };
export const dynamic = 'force-dynamic';

const VER: [GrupoDeNotas | null, string][] = [[null, 'Todo'], ['dinero', 'Dinero'], ['accesos', 'Accesos'], ['paneles', 'Entradas a paneles']];
const DE_UNA_VEZ = 60;

export default async function BitacoraPage({ searchParams }: { searchParams: Promise<{ ver?: string; n?: string }> }) {
  const { ver, n } = await searchParams;
  const grupo = VER.find(([g]) => g && g === ver)?.[0] ?? null;
  const cuantas = Math.min(960, Math.max(DE_UNA_VEZ, Number(n) || 0));
  const [sesion, { rows, migracionPendiente }] = await Promise.all([
    currentSuperAdmin(),
    listSuperAdminLog({ limit: cuantas, acciones: grupo ? accionesDelGrupo(grupo) : undefined }),
  ]);
  const ruta = (g: string | null, extra?: number) => {
    const q = new URLSearchParams({ ...(g && { ver: g }), ...(extra && { n: String(extra) }) }).toString();
    return `/super/ajustes/bitacora${q ? `?${q}` : ''}`;
  };

  return (
    <>
      <Titulo detalle="Todo lo que se hace desde aquí. Solo se agrega: nadie puede borrarla ni cambiarla desde Leogin.">Bitácora</Titulo>
      <nav className={s.filtros} aria-label="Ver">
        {VER.map(([g, nombre]) => <Link key={nombre} className={s.filtro} href={ruta(g)} aria-current={g === grupo ? 'page' : undefined}>{nombre}</Link>)}
      </nav>
      {migracionPendiente ? <Vacio titulo="Todavía no guarda nada">Falta aplicar la migración 132 en la base.</Vacio>
        : !rows.length ? <Vacio titulo="Nada por aquí">{grupo ? 'No se ha hecho nada de esto.' : 'Lo próximo que hagas sale aquí.'}</Vacio>
        : <NotasDeBitacora notas={rows} yo={sesion?.actorEmail} />}
      {rows.length === cuantas && cuantas < 960 && <p className={s.pieLista}><Link className={s.boton} href={ruta(grupo, cuantas * 2)} scroll={false}>Ver más</Link></p>}
    </>
  );
}
