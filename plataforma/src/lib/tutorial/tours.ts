/* ============================================================
   Tours guiados — "Muéstramelo en mi panel"
   ------------------------------------------------------------
   Reemplazo de las capturas de pantalla del centro de ayuda: en
   vez de mantener imágenes que caducan con cada cambio de UI, la
   ayuda SEÑALA la interfaz real con un spotlight (mismo mecanismo
   del tour de bienvenida) y navega entre páginas del panel.

   · Cada tour pertenece a una sección del centro de ayuda
     (TUTORIAL_SECTIONS.id) y se ofrece ahí como botón.
   · `target` apunta a un [data-tour-step="..."] del DOM. Los ítems
     del sidebar ya lo traen (key del nav); los botones/paneles
     clave de cada página se etiquetan a mano.
   · `path` es la ruta donde vive el paso: el motor navega solo.
   · Si el target no existe (módulo apagado, plan menor, móvil),
     el motor muestra la burbuja centrada sin spotlight — el tour
     NUNCA se rompe, solo pierde el señalamiento.
   ============================================================ */

export interface GuidedTourStep {
  /** Valor de data-tour-step a señalar; null = burbuja centrada. */
  target: string | null;
  /** Ruta del panel donde vive el paso (el motor navega si hace falta). */
  path: string;
  title: string;
  desc: string;
}

export interface GuidedTourDef {
  /** Coincide con TUTORIAL_SECTIONS.id para ofrecerlo en esa sección. */
  id: string;
  /** Nombre corto para el botón ("Ver en mi panel: Catálogo"). */
  label: string;
  steps: GuidedTourStep[];
}

export const GUIDED_TOURS: GuidedTourDef[] = [
  {
    id: 'catalogo',
    label: 'Catálogo',
    steps: [
      {
        target: 'catalogo',
        path: '/admin/menu',
        title: 'Tu catálogo vive aquí',
        desc: 'Es la primera pestaña de Menú, en la barra de la izquierda. Ahí están todos tus platillos y bebidas. Vamos a verla.',
      },
      {
        target: 'catalogo-nuevo',
        path: '/admin/menu',
        title: 'Crea un platillo nuevo',
        desc: 'Con este botón agregas un platillo: nombre, precio, foto, descripción y sus opciones (tamaños, extras). Queda visible en tu menú digital al instante.',
      },
      {
        target: null,
        path: '/admin/menu',
        title: 'Disponibilidad y orden',
        desc: 'En la lista, el interruptor de cada platillo lo marca agotado y eliges hasta cuándo (por omisión, hasta mañana): se ve pero no se puede pedir. Para sacarlo del menú del todo, entra a Editar y apaga «Mostrar en el menú».',
      },
    ],
  },
  {
    id: 'categorias',
    label: 'Categorías',
    steps: [
      {
        target: 'categorias',
        path: '/admin/categorias',
        title: 'Categorías del menú',
        desc: 'Las categorías agrupan tus platillos (Entradas, Platos fuertes, Bebidas…). Tu cliente las ve como pestañas para llegar rápido a lo que busca.',
      },
      {
        target: 'categorias-nueva',
        path: '/admin/categorias',
        title: 'Crea una categoría',
        desc: 'Escribe el nombre (el ícono se sugiere solo) y guarda. Si la categoría es un menú por horario (ej. Desayunos), aquí mismo defines su franja.',
      },
      {
        target: null,
        path: '/admin/categorias',
        title: 'El orden importa',
        desc: 'Con las flechas ↑ ↓ de cada categoría cambias su lugar: el mismo orden que ves aquí es el que verá tu cliente. Pon las más vendidas al inicio.',
      },
    ],
  },
  {
    id: 'personalizar',
    label: 'Personalización',
    steps: [
      {
        target: 'ajustes',
        path: '/admin/personalizacion',
        title: 'La identidad de tu menú',
        desc: 'Aquí controlas cómo se ve tu menú digital: logo, colores, tipografía, fondo y textos. El panel admin no cambia — solo lo que ven tus clientes. La encuentras dentro de Ajustes.',
      },
      {
        target: 'personalizar-tabs',
        path: '/admin/personalizacion',
        title: 'Todo organizado en pestañas',
        desc: 'Diseño (de dónde partes), Marca (logo, nombre y colores), Menú (portada y carta), Textos y Avanzado. Cada cambio se refleja en la vista previa antes de guardar.',
      },
      {
        target: 'personalizar-guardar',
        path: '/admin/personalizacion',
        title: 'Guarda y publica',
        desc: 'Nada cambia para tus clientes hasta que tocas "Guardar cambios". Después de guardar, escanea tu QR para verlo tal como lo verán ellos.',
      },
    ],
  },
  {
    id: 'qr',
    label: 'Atrae clientes',
    steps: [
      {
        target: 'clientes',
        path: '/admin/qr',
        title: 'Que te pidan por tu carta',
        desc: 'Aquí están los carteles para tu estado de WhatsApp, lo que vendió cada uno, tus códigos QR para imprimir y el mensaje para responder «¿me manda el menú?». Está en Clientes.',
      },
      {
        target: 'qr-enlace',
        path: '/admin/qr',
        title: 'La imagen de hoy',
        desc: 'Leogin la arma con tus datos: tu premio, tu platillo más pedido o tus puntos de bienvenida. «Otra idea» la cambia.',
      },
      {
        target: 'qr-descargar',
        path: '/admin/qr',
        title: 'Publícala en tu estado',
        desc: 'Compártela en tu estado de WhatsApp. En Códigos QR está el cartel de cada mesa, con su número, y el del mostrador.',
      },
    ],
  },
  {
    id: 'perfil',
    label: 'Perfil',
    steps: [
      {
        target: 'ajustes',
        path: '/admin/perfil',
        title: 'Los datos de tu restaurante',
        desc: 'Nombre, lema, dirección, WhatsApp y correo: los datos que ven tus clientes. Está en Ajustes, igual que los horarios y la zona de entrega.',
      },
      {
        target: 'perfil-whatsapp',
        path: '/admin/perfil',
        title: 'Tu WhatsApp',
        desc: 'Con tu número aquí, tus clientes pueden contactarte desde el menú con un toque. Formato: 8 dígitos o con el +502 delante.',
      },
      {
        /* La pausa vive en Horarios desde que Ajustes se partió en pantallas;
           este paso la buscaba en Perfil y no la encontraba (auditoría
           2026-10-02, N-01). */
        target: 'perfil-pausa',
        path: '/admin/ajustes/restaurante',
        title: 'Pausa de emergencia',
        desc: '¿Cocina saturada o se fue el gas? Apaga «Recibiendo pedidos» y nadie puede pedir en línea, sin tocar tus horarios. Acuérdate de volver a encenderlo: no se enciende solo.',
      },
    ],
  },
  {
    id: 'panel-pedidos',
    label: 'Pedidos',
    steps: [
      {
        target: 'pedidos',
        path: '/admin/pedidos',
        title: 'Pedidos en tiempo real',
        desc: 'Cada pedido nuevo aparece aquí al instante, sin recargar la página, con sonido de alerta para que no se te escape ninguno.',
      },
      {
        target: null,
        path: '/admin/pedidos',
        title: 'Avanza los estados',
        desc: 'El botón grande de cada tarjeta lleva el pedido al siguiente paso: Enviar a cocina → Marcar listo → Entregado. Tu cliente ve el avance en vivo desde su enlace de seguimiento, así dejas de recibir mensajes de «¿ya va?».',
      },
      {
        target: 'cocina',
        path: '/admin/pedidos',
        title: 'Y para la cocina…',
        desc: 'La pantalla de cocina muestra solo lo que hay que preparar, con semáforo de tiempos, pensada para una tablet en la cocina.',
      },
    ],
  },
];

export function getGuidedTour(id: string): GuidedTourDef | null {
  return GUIDED_TOURS.find((t) => t.id === id) ?? null;
}
