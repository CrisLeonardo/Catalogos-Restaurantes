import { TUTORIAL_SECTIONS, isSectionLocked } from '@/lib/tutorial/content';
import { INTENCIONES } from './intenciones';
import { buscarTemasLeo, buscarTextoDeGuiasLeo, hayEmpateLeo } from './coincidencias-leo';
import { conversarConLeo } from './conversacion-leo';

/* Frases que usa el personal en hora de servicio. El contenido sale del paso de Ayuda. */
const comoLoPiden: Record<string, string[]> = {
  'perfil/info-basica': ['cambiar nombre del local', 'corregir direccion', 'editar datos del restaurante'],
  'perfil/whatsapp': ['cambiar numero de whatsapp', 'cambiar telefono de contacto', 'nuevo telefono del local'],
  'perfil/horarios': ['poner horario diferente para feriado', 'horario de semana santa', 'feriados', 'cerrar en navidad'],
  'catalogo/foto-producto': ['subir foto de un plato', 'cambiar foto de un producto', 'foto del platillo', 'poner foto a un plato'],
  'catalogo/opciones': ['poner extras', 'agregar extras', 'cobrar por extra', 'agregar tamanos', 'poner ingredientes opcionales', 'modificadores', 'agregar toppings', 'precio por tamano', 'opciones de un plato'],
  'catalogo/disponibilidad': ['mostrar solo el desayuno', 'programar un producto', 'horario de un platillo', 'solo vender por la manana'],
  'catalogo/alergenos': ['marcar alergenos', 'un plato tiene gluten', 'indicar alergia', 'mostrar alergenos'],
  'categorias/crear-categoria': ['agregar categoria', 'separar bebidas y comida', 'crear seccion del menu', 'nueva categoria'],
  'categorias/ordenar-categorias': ['ordenar categorias', 'mover categorias', 'cambiar el orden del menu'],
  'categorias/asignar-categoria': ['mover un plato de categoria', 'poner plato en otra categoria', 'asignar categoria'],
  'qr/qr-mesas': ['un qr distinto por mesa', 'qr para mesa', 'descargar qr por mesa', 'cada mesa tenga su qr'],
  'qr/oferta-por-horas': ['poner una oferta por horas', 'happy hour', 'oferta de 3 a 5', 'quitar la oferta de un cartel', 'bajar el precio unas horas'],
  'qr/combo': ['hacer un combo', 'armar un combo', 'poner un combo en la carta', 'juntar dos platillos en un precio', 'vender un plato con bebida'],
  'qr/que-vendio': ['cuanto vendio mi cartel', 'cuantos pedidos trajo mi estado', 'cuantos abrieron mi enlace', 'que cartel vende mas'],
  'qr/probar': ['probar mi propio qr', 'no abre mi codigo qr', 'probar el enlace del menu'],
  'metricas/visitas': ['cuanta gente vio la carta', 'visitas al menu', 'cuantas visitas tiene mi menu'],
  'metricas/hoy-resumen': ['cuanto vendi hoy', 'ventas de hoy', 'total del dia', 'como van las ventas'],
  'pedidos/activar': ['activar pedidos online', 'habilitar pedidos desde la carta', 'prender pedidos en linea'],
  'pedidos/cobro': ['formas de pago del cliente', 'configurar cobro del pedido', 'cambiar metodos de pago', 'cobro en efectivo'],
  'pedidos/notificaciones': ['no suena al entrar pedido', 'activar sonido de pedidos', 'aviso de pedido', 'no se oye el aviso'],
  'panel-pedidos/estados': ['marcar un pedido listo', 'cambiar el estado del pedido', 'confirmar un pedido', 'pedido en preparacion'],
  'panel-pedidos/imprimir': ['reimprimir recibo', 'imprimir pedido viejo', 'volver a imprimir ticket', 'reimprimir una comanda'],
  'panel-pedidos/anular': ['cancelar pedido', 'anular pedido', 'me equivoque de pedido', 'rechazar un pedido'],
  'panel-pedidos/historial': ['buscar un pedido anterior', 'ver pedidos viejos', 'pedidos de ayer', 'historial de pedidos'],
  'cocina/semaforo': ['comanda en rojo', 'colores de cocina', 'pedido atrasado en cocina', 'que significa el color del pedido'],
  'cocina/tablet-cocina': ['conectar una tablet a cocina', 'usar tablet para comandas', 'dejar tablet en cocina'],
  'finanzas/por-producto': ['margen de un plato', 'ganancia por platillo', 'ver cuanto deja un plato', 'rentabilidad de productos'],
  'finanzas/exportar': ['descargar reporte', 'exportar ventas', 'ventas a excel', 'bajar reporte de ventas', 'descargar informe financiero'],
  'clientes/historial-cliente': ['buscar pedidos de un cliente', 'cliente frecuente historial', 'que ha comprado un cliente'],
  'kiosko/activar-kiosko': ['poner modo kiosco', 'activar autoservicio', 'tablet de mostrador', 'terminal de autoservicio'],
  'kiosko/salir-kiosko': ['salir de kiosco', 'desactivar el quiosco', 'cerrar modo kiosko'],
  'mesas/configurar-salon': ['agregar mesa', 'agregar otra mesa', 'agregar mesa al plano', 'mover una mesa', 'armar el plano', 'dibujar el salon', 'crear una mesa'],
  'mesas/avisos-mesa': ['me llaman de una mesa', 'ver aviso de mesa', 'alerta del mesero', 'pedir asistencia en la mesa'],
  'meseros/tomar-pedido': ['tomar orden en mesa', 'enviar comanda a cocina', 'hacer un pedido desde la mesa', 'agregar plato a una mesa'],
  'meseros/cobrar-mesa': ['dividir la cuenta', 'separar la cuenta', 'cobrar por partes', 'cuentas separadas', 'pagar por separado', 'cobrar una mesa'],
  'meseros/descuento-mesa': ['hacer un descuento a una mesa', 'rebajar la cuenta', 'descontar de la cuenta', 'dar una cortesia', 'quitar el descuento'],
  'inventario/reponer': ['entraron mas unidades', 'reponer stock', 'ajustar stock', 'corregir cantidades', 'meter existencias', 'actualizar inventario'],
  'inventario/alerta-bajo': ['aviso de stock bajo', 'me queda poco inventario', 'alerta de poco producto'],
  'analitica/horas-pico': ['horas de mas venta', 'hora con mas pedidos', 'en que horarios me piden mas'],
  'analitica/mas-vendidos': ['que plato se vende mas', 'productos mas vendidos', 'platillo mas pedido'],
  'personal/cambiar-contrasena': ['reiniciar pin de un empleado', 'cambiar pin a un mesero', 'restablecer pin del cajero', 'empleado olvido su pin'],
  'personal/actividad': ['quien cambio un precio', 'quien hizo el cambio', 'historial de actividad', 'ver actividad del equipo'],
  'personal/dispositivos': ['restringir el pin al local', 'no quiero que entren desde casa', 'autorizar el aparato'],
  'grupo/resumen-consolidado': ['ver ventas juntos', 'ventas de todas mis sucursales', 'finanzas consolidadas'],
  'grupo/nuevo-restaurante': ['agregar otra sucursal', 'abrir otro local', 'registrar otro restaurante'],
  'loyalty/configurar': ['activar los puntos', 'configurar lealtad', 'puntos para clientes frecuentes'],
  'loyalty/recompensas': ['agregar un premio', 'recompensa de puntos', 'crear premio de lealtad'],
  'cupones/nuevo-cupon': ['crear un descuento', 'poner cupon', 'crear un codigo promocional', 'hacer un descuento con codigo', 'codigo de descuento'],
  'cupones/limites-cupon': ['usar cupon una sola vez', 'cantidad de usos del cupon', 'compra minima para cupon'],
  'encuestas/ver-resenas': ['leer comentarios de clientes', 'ver resenas', 'que dijeron mis clientes', 'ver calificaciones'],
  'reservaciones/registrar-manual': ['registrar reserva por telefono', 'anotar reservacion', 'apuntar una reserva', 'crear una reservacion'],
  'reservaciones/estados-reserva': ['confirmar reservacion', 'marcar que llego la reserva', 'cliente no llego a la reserva'],
  'lista-espera/agregar-grupo': ['agregar gente a la espera', 'turno de una mesa', 'anotar grupo en espera', 'meter cliente a lista de espera'],
  'recetas/registrar-ingrediente': ['agregar ingrediente', 'registrar materia prima', 'cuanto cuesta un ingrediente'],
  'recetas/crear-receta': ['crear receta', 'poner insumos de un plato', 'configurar ingredientes de un platillo'],
  'recetas/ver-costo': ['calcular cuanto me cuesta cocinar', 'costear un plato', 'calcular costo de receta'],
  'proveedores/orden-compra': ['hacer orden de compra', 'pedirle a un proveedor', 'generar orden de compra'],
  'fel/configurar-fiscal': ['configurar mi nit', 'cambiar datos fiscales', 'configurar certificador', 'configurar fel'],
  'fel/emitir-desde-pedido': ['como emitir una factura', 'emitir fel', 'facturar un pedido', 'sacar factura para cliente'],
};

const intencionesBuscables = INTENCIONES.map(tema => ({ ...tema, frases: tema.sinonimos }));
const pasos = TUTORIAL_SECTIONS.flatMap(seccion => seccion.steps.map(paso => ({
  titulo: paso.title,
  frases: comoLoPiden[`${seccion.id}/${paso.id}`] ?? [],
  texto: [seccion.title, paso.description, paso.route].filter(Boolean).join(' '),
  seccion,
  paso,
})));

export interface RespuestaGuia {
  titulo: string;
  texto: string;
  paso?: string;
  guia?: string;
}

export function buscarRespuestaDelPanel(consulta: string, plan: number, modules: Record<string, boolean>) {
  const conversacion = conversarConLeo(consulta, 'panel');
  if (conversacion) return { intenciones: [], guia: undefined, conversacion };

  const directas = buscarTemasLeo(consulta, intencionesBuscables);
  const guias = buscarTemasLeo(consulta, pasos);
  const [mejor, segunda] = guias.length ? guias : buscarTextoDeGuiasLeo(consulta, pasos);
  const sinEmpate = mejor && (!hayEmpateLeo(mejor, segunda) || mejor.tema.seccion.id === segunda?.tema.seccion.id);
  if (sinEmpate && mejor.puntos > (directas[0]?.puntos ?? 0)) {
    const { seccion, paso } = mejor.tema;
    const bloqueada = isSectionLocked(seccion, plan, modules);
    const guia: RespuestaGuia = bloqueada
      ? { titulo: seccion.title, texto: seccion.moduleKey
        ? 'Esta función no está activa en tu restaurante. Pídele al encargado que revise Funciones.'
        : 'Esta guía corresponde a una función que no está disponible con tu plan actual.' }
      : { titulo: paso.title, texto: paso.description, paso: paso.route, guia: seccion.id };
    return { intenciones: [], guia, conversacion: undefined };
  }
  if (!sinEmpate && mejor?.correcciones && segunda && mejor.puntos > (directas[0]?.puntos ?? 0)) {
    return { intenciones: [], guia: undefined, conversacion: `¿Buscas «${mejor.tema.titulo}» o «${segunda.tema.titulo}»?` };
  }
  const [primera, otra] = directas;
  if (primera?.correcciones && otra && hayEmpateLeo(primera, otra)) {
    return { intenciones: [], guia: undefined, conversacion: `¿Te refieres a «${primera.tema.titulo}» o a «${otra.tema.titulo}»?` };
  }
  const intenciones = directas.filter(c => c.puntos >= (directas[0]?.puntos ?? 0) - 25).map(c => c.tema);
  return { intenciones, guia: undefined, conversacion: undefined };
}
