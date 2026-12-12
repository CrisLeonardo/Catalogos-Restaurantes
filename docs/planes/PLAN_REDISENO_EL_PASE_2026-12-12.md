# Plan · Rediseño de Leogin con «El pase» (todo menos el menú digital)

**Fecha:** 2026-12-12 · **Estado:** propuesta, sin aprobar · **Rama:** `docs/plan-rediseno-el-pase`

El dueño aprobó la maqueta «El pase» para el panel de Pedidos
(`docs/diseno/MAQUETA_PEDIDOS_REDISENO_2026-12-12.html`; todavía sin commitear,
la trae el PR del piloto) y quiere llevar ese enfoque a todo Leogin, **menos el
menú digital / carta pública**. Este plan revisa cada área en el código, dice cómo
se traduce «El pase» en cada una, cuenta toques, propone cómo aislar el sistema
nuevo sin romper el viejo y ordena el trabajo en olas.

Reglas que mandan sobre este plan:

- **Nada saturado** ([`GUIA_DISENO_NADA_SATURADO.md`](../guias/GUIA_DISENO_NADA_SATURADO.md)):
  ponerse en el papel de quien usa la pantalla, contar toques, maqueta antes y
  propuesta para todo cambio visual, comprobar en PC (1280 px) y teléfono (390 px)
  antes de decir «listo».
- **Para este rediseño no se usa la skill `leogin-diseno`** (decisión del dueño).
  Se usan `impeccable`, `emil-design-eng` y la familia `better-*`.
- Git según [`CLAUDE.md`](../../CLAUDE.md): rama y PR por ola, nunca a `main`.
- **Pedidos (Ahora · Mesas · Cocina) es la ola piloto** y lo implementa otra
  sesión. Este plan no lo toca; solo se apoya en lo que el piloto deje.

---

## 1. La gramática de «El pase»

La maqueta de Pedidos no es solo una paleta: son siete reglas que se pueden
llevar a cualquier pantalla. Cada área de la sección 4 se traduce con estas
mismas reglas.

| # | Regla | En Pedidos | Fuera de Pedidos |
|---|-------|-----------|------------------|
| R1 | **Papel y tinta.** Fondo papel cálido `#F3EFE6`, tarjetas `#FFFDF8`, tinta `#1C1A16`. Sólido, sin vidrio ni translúcidos. | Todo el tablero | Todo el panel, Superadmin y Mi cuenta |
| R2 | **El color es un estado, nunca un adorno.** Cuatro estados y nada más: cobalto = nuevo / por atender, azafrán = en proceso / atención, verde = listo / bien, tomate = tarde / problema. | Nuevo, En cocina, Listo, Tarde | Factura por pagar / vence pronto / pagada / vencida; existencia bien / por acabarse / agotada; etc. |
| R3 | **La acción principal es de tinta.** «Nuevo pedido» es un botón negro. El botón de un objeto toma el color de *su* estado. El coral de marca queda en el logo. | `btn-ink`, `.go.nuevo` | «Agregar platillo», «Cerrar turno», «Pagar» |
| R4 | **Un objeto = una comanda.** Nombre grande, de quién es, reloj o fecha, barra de edad si hay tiempo de por medio, y **un solo botón con el siguiente paso**. | Ticket con muescas | Turno de caja, asunto del Superadmin, entrega del repartidor, factura |
| R5 | **Lo de vez en cuando, en una hoja.** Tres puntos → hoja desde abajo (teléfono) o lateral (PC). Lo destructivo al final, en tomate. | Cancelar, reimprimir, dividir | Editar, duplicar, borrar, exportar |
| R6 | **El tiempo se ve, no se calcula.** Riel o barra de edad donde importa quién espera más; nada parpadea. | Riel y barra de edad | Hoy (riel del día), Caja (turno), Superadmin (días sin resolver), Repartidor |
| R7 | **La escena decide claro u oscuro.** Claro por defecto (luz de día, mostrador, oficina). Oscuro solo donde se mira a distancia o con calor: cocina. | Cocina en oscuro | KDS de Desktop; nada más por ahora |

**Letras:** Bricolage Grotesque (títulos, nombres grandes, cifras) e Instrument
Sans (interfaz, cuerpo), números tabulares siempre.

**Movimiento** (`emil-design-eng`): `cubic-bezier(.16,1,.3,1)`, presión
`scale(.97)` al tocar, transiciones de vista al avanzar un objeto de estado y
`prefers-reduced-motion` respetado.

### 1.1 Contraste: tres ajustes antes de usar la paleta fuera de Pedidos

Medido con la fórmula WCAG sobre los valores de la maqueta:

| Par | Contraste | Qué hacer |
|-----|-----------|-----------|
| `--cocina #A35F00` sobre `--cocina-t #FBEFD9` (texto pequeño) | **4,40:1** (falla AA por poco) | Oscurecer el texto de azafrán a ~`#965700` o usarlo solo ≥ 18 px |
| `--ink-3 #8A8478` sobre papel `#F3EFE6` | **3,24:1** | Solo para cosas decorativas o texto grande; las ayudas de texto van en `--ink-2` (6,35:1) |
| Tachado del KDS `#6F6858` sobre `#221F18` | **2,97:1** | Subir a ~`#8C8472`: el platillo tachado se sigue leyendo |

Los demás pares pasan: cobalto sobre su tinte 5,57; verde 5,07; tomate 4,63;
blanco sobre cobalto 6,63; tinta sobre azafrán 7,2.

---

## 2. Cómo se aísla el sistema nuevo

Hoy toda el área de personal comparte un mismo sistema: el layout raíz
(`plataforma/src/app/layout.tsx`) marca `<html data-admin-area data-scheme="light|dark">`
(cookie `admin-theme`), y `globals.css` define ahí los tokens `--adm-*`, `--u-*`,
`--brand-*`, `--admin-panel-*` y `--admin-content-*`. Las primitivas de
`components/ui/*` (Section, List, Button, Dialog, HojaOperativa…) los consumen como
utilidades Tailwind (`bg-adm-card`, `text-adm-text-2`…). La web pública lleva
`data-platform` y el menú del comensal no lleva ninguno de los dos: con eso el
menú digital queda fuera sin hacer nada.

### 2.1 Dos capas

1. **Capa de tokens (reviste sin tocar componentes).** Un archivo nuevo,
   `plataforma/src/app/pase.css`, con:
   - los tokens propios `--pase-*` (papel, tinta, los cuatro estados con su
     tinte, radios, sombra, curva, letras);
   - el **remapeo** de los tokens viejos dentro del alcance:
     `--adm-bg`, `--adm-card`, `--adm-border*`, `--u-text*`, `--brand-bg`,
     `--brand-text`, `--c-ok` → verde, `--c-warn` → azafrán,
     `--c-danger` → tomate, `--adm-info` → cobalto, y el acento
     `--adm-accent-*` → tinta (R3). Las superficies `glass` pasan a sólidas.

   Así, una pantalla vieja que cae dentro del alcance ya se ve en papel y tinta
   sin cambiar una línea; las primitivas de `components/ui` se revisten solas.
2. **Capa de estructura (por área).** Componentes nuevos en
   `plataforma/src/components/pase/`: `Comanda`, `Reloj`, `BarraEdad`,
   `BotonSiguiente`, `Riel`, `EtiquetaEstado`, `HojaAcciones`, `Cifra`. Cada ola
   reescribe sus pantallas con ellos (R4–R6). Ninguna pantalla fuera de la ola los
   recibe.

### 2.2 El alcance: un atributo en `<html>`, no un `div`

El alcance va en `<html data-mundo="pase">`, no en un contenedor de la pantalla.
**Por qué:** los diálogos, menús y hojas se montan en `<body>`, fuera de
`.admin-main` (lo advierte un comentario en `globals.css`); con el alcance en un
`div`, cada hoja que se abre saldría con el sistema viejo.

- **Una sola lista de rutas:** `plataforma/src/lib/mundo-pase.ts` exporta
  `mundoDeRuta(pathname): 'pase' | null` con los prefijos ya migrados
  (`/admin/pedidos`, `/admin/mesas`, `/admin/cocina`… y lo que sume cada ola).
- **Primer pintado sin salto:** el layout raíz ya lee `x-pathname`; en la rama
  del área de personal añade `data-mundo={mundoDeRuta(path)}`.
- **Navegación del lado del cliente:** el layout raíz no se vuelve a pintar al
  cambiar de ruta dentro del panel. Un componente cliente pequeño en `AdminShell`
  (`<MundoDeRuta />`, con `usePathname()`) pone y quita el atributo con la misma
  función. Sin esto, entrar a Pedidos y volver a Hoy dejaría Hoy con el sistema
  equivocado.
- **Especificidad:** los bloques viejos son
  `html[data-admin-area][data-scheme="light"]` (0,2,1). El nuevo va como
  `html[data-admin-area][data-mundo="pase"]` y, para no depender del orden de
  carga, `html[data-admin-area][data-mundo="pase"][data-scheme]` (0,3,1).
  Superadmin y `/central` usan el mismo `data-admin-area`; Mi cuenta y la web
  pública usan `data-platform`, y ahí el selector es
  `html[data-platform][data-mundo="pase"]`.
- **Carga:** `pase.css` se importa junto a `admin.css` (layouts de admin, super y
  central) y en el layout de Mi cuenta. **Nunca** desde una ruta del comensal:
  `admin.css` se separó de `globals.css` en 2026-09-25 justo para no cargarle CSS
  del panel a quien escanea el QR.
- **Letras:** Bricolage Grotesque e Instrument Sans con `next/font/google`
  (alojadas, `display: swap`, solo los pesos de la maqueta: 500/700/800 y
  400/500/600/700) y sus variables puestas **solo** en las ramas «área de
  personal» y «plataforma» del layout raíz. El menú no las descarga.
- **Retirada del sistema viejo:** cuando todas las rutas de un layout estén en
  la lista, `mundoDeRuta` devuelve `'pase'` para todo el prefijo y los bloques
  viejos de ese ámbito se borran en un PR de limpieza, con capturas de antes y
  después.

### 2.3 Encaje con el piloto

El piloto de Pedidos puede llegar con sus propios tokens dentro de su pantalla.
**La Ola 1 adopta lo que el piloto haya dejado** y lo sube a `pase.css` y a
`components/pase/`; no lo duplica. Si el piloto pone el alcance en un `div`,
la Ola 1 lo mueve a `<html>` (2.2) en un commit propio y comprueba que las hojas
de Pedidos sigan en papel y tinta.

### 2.4 Trampas conocidas que aplican

- `animation` sin nombre en el atajo: LightningCSS pierde el *fill-mode*
  (memoria de 2026-10). En `pase.css` se escribe `animation-name` explícito.
- El servidor de desarrollo puede servir un *bundle* viejo: reiniciar antes de
  capturar.
- La cookie `admin-theme` (claro u oscuro) existe hoy. Ver decisión D1.

---

## 3. Mapa de áreas y escenas

| Área | Rutas | Quién la usa | Escena | Claro u oscuro |
|------|-------|--------------|--------|----------------|
| **Pedidos** *(piloto, otra sesión)* | `/admin/pedidos`, `/admin/mesas`, `/admin/cocina` | Mostrador, mesero, cocina | Hora pico, de pie | Claro; cocina oscura |
| Marco del panel | `AdminShell`: barra lateral, superior, inferior móvil, «Más» | Todos | Siempre | Claro |
| Hoy | `/admin` | Dueño, encargado | Abre el día; teléfono en la mañana, PC en el mostrador | Claro |
| Tomar pedidos | `/admin/mesero` | Mesero | En el salón, teléfono en una mano | Claro |
| Menú y editor | `/admin/menu`, `/categorias`, `/encargos`, `/menu/productos/*`, `/menu/importar` | Dueño | Mañana tranquila en la PC; cambios rápidos en el teléfono | Claro |
| Inventario | `/admin/inventario`, `/ingredientes`, `/compras`, `/proveedores` | Encargado, cocinero | Bodega o cámara, teléfono, manos ocupadas, luz pobre | Claro de alto contraste |
| Caja | `/admin/caja` (+ Finanzas, Facturación) | Cajero, dueño | Cierre del turno en el mostrador, contando billetes, cansado | Claro |
| Negocio | `/admin/metricas`, `/analitica`, `/finanzas` | Dueño | Oficina o casa, semanal | Claro |
| Clientes y Atrae | `/admin/clientes`, `/qr`, `/lealtad`, `/cupones`, `/encuestas`, `/reservaciones`, `/lista-espera` | Dueño | Ratos libres de la tarde, teléfono | Claro |
| Ajustes | `/admin/ajustes/*`, `/perfil`, `/personalizacion`, `/mi-pc`, `/suscripcion`, `/modulos`, `/respaldo`, `/ayuda` | Dueño | Pocas veces, PC | Claro |
| Equipo | `/admin/personal`, login por PIN, `/admin/login` | Dueño, encargado, cada empleado al entrar | Alta de alguien nuevo en el local; entrada de turno | Claro |
| Repartidor | `/repartidor` | Repartidor | En la calle, a pleno sol, en moto | Claro de alto contraste |
| Mi cuenta y grupo | `/mi-cuenta/*`, `/central` | Dueño (uno o varios locales) | Una vez al mes: pagar, comprobantes, seguridad | Claro |
| Superadmin | `/super/*` | Equipo de Leogin | Oficina, PC, todo el día con la cola | Claro |
| Web pública | `/portada`, `/planes`, `/vende-en-linea`, `/descargas`, `/registro`, `/login`, legales | Dueño que todavía no es cliente | Teléfono, curioseando | Claro (ya lo es) |
| Leogin Desktop | `leogin-desktop/ui/*.html`, bandeja | PC del local | Encendida todo el día | Claro; `kds.html` oscuro |
| Documentos PDF/Excel | `src/lib/documents/` | Dueño, contador | Impresos o enviados | Papel (claro) |

**Fuera de alcance:** menú digital y todo lo del comensal (carta, checkout,
«Mis pedidos», seguimiento, billetera, encargo, `/kiosko`, `/preview`).

---

## 4. Área por área

Convenciones de esta sección:

- **Toques hoy:** solo los que se derivan del menú del panel
  (`lib/admin-nav.ts`) y del código. Los pasos dentro de cada tarea están
  marcados «por medir»: se miden en la app al hacer la maqueta de la ola, como
  hizo la maqueta de Pedidos. No se inventan.
- **Toques propuesta:** la meta que la maqueta de la ola tiene que cumplir.
- **Tamaño:** S = un PR chico · M = un PR · L = 2–3 PR · XL = 4 o más.
- **Prioridad:** P1 se usa a diario y en la operación; P2 semanal; P3 rara vez.

### 4.0 Pedidos — ola piloto (no se toca aquí)

Ahora · Mesas · Cocina con riel, comandas y cocina oscura. Lo implementa otra
sesión. Para este plan es la referencia viva: cuando se fusione, su tabla de
toques medidos y sus componentes son la base de la Ola 1.

### 4.1 Marco del panel (shell)

- **Hoy en el código:** `components/admin/shell.tsx` y `admin.css`
  (`.admin-sidebar` de 244 px, `.admin-topbar`, `.admin-subbar` con
  pestañas, `.admin-fab`, barra inferior con `--adm-nav-h`). Seis grupos
  (Hoy, Pedidos, Menú, Clientes, Negocio, Ajustes) con pestañas dentro.
  Interruptor claro/oscuro (`theme-toggle.tsx`), buscador de comandos,
  tarjeta de usuario y cambio de restaurante.
- **Qué satura:** la barra lateral carga marca, buscador, seis grupos, tarjeta
  de usuario e interruptor de tema; en el teléfono las pestañas del grupo se
  desbordan en horizontal. El coral marca el destino activo del menú
  (`.admin-navlink[data-active]`), así que compite con los colores de estado.
- **Con «El pase»:** papel y tinta; el grupo activo en tinta, no en coral.
  Barra inferior del teléfono como en la maqueta (Ahora · Mesas · «+» · Cocina ·
  Caja, según permisos); en la PC, barra lateral delgada y pestañas como el
  segmentado de la maqueta (`.seg`). El interruptor de tema sale del primer plano
  (D1). Usuario, restaurante y salir en la hoja de la cuenta.
- **Toques:** cambiar de sección = 1 (igual). Nuevo pedido desde cualquier
  pantalla en el teléfono = 1 (el «+»).
- **Prioridad / tamaño:** P1 · **M**. Va primero porque enmarca todo lo demás.

### 4.2 Hoy

- **Hoy en el código:** `app/admin/(protected)/page.tsx` (713 líneas) arma la
  portada por etapa del día (`nuevo`, servicio, `cerrado`): `Atender`,
  `DineroHoy`, `HoyToca` (versión móvil y PC), `ServicioHoy`, `StockWidget`,
  «Esta semana», «Mejora tu carta», `HitoTarjeta`, tendencia de ventas, top del
  día con `TuDiaTira` y `CompartirPlato`, `OnlineWidget`, `RatingsWidget`,
  además de `FiestaPrimerPedido`, `PrimerPedido` y `EnlaceCarta` para el
  restaurante nuevo. Hasta **doce bloques** en dos columnas.
- **Quién y dónde:** el dueño al abrir, con el teléfono; el encargado en la PC
  del mostrador entre pedidos.
- **Qué satura:** doce bloques del mismo peso visual; lo urgente (`Atender`,
  existencias por acabarse) compite con lo que se celebra (hitos, tendencia,
  plato estrella). En el teléfono todo queda en una columna larga.
- **Con «El pase»:**
  - Arriba, un **riel del día** (R6): antes de abrir → servicio → cierre, con
    la hora actual y lo que falta (usa `ritmo-del-dia.ts`).
  - Debajo, **«Atender»** como pila de comandas (R4): cada asunto (pedido sin
    revisar, mesa que pidió la cuenta, existencia agotada, pago del plan) con su
    color de estado y un solo botón.
  - **Dinero de hoy en una línea**, con cifras en Bricolage.
  - Hitos, tendencia, plato estrella, opiniones y «Mejora tu carta» bajan a
    **«Ver más del día»** (hoja) o se quedan en Negocio. Nada se borra; sale
    del primer plano (regla de la guía).
- **Toques:**

  | Tarea | Hoy | Propuesta |
  |-------|-----|-----------|
  | Saber qué tengo que atender ya | 0 (leer bloques) | 0 · la primera comanda es la más urgente |
  | Ir a lo urgente | 1 | 1 · el botón de la comanda |
  | Ver ventas de hoy | 0 | 0 |
  | Ver tendencia o plato estrella | 0 (más abajo) | 1 · «Ver más del día» |

- **Prioridad / tamaño:** P1 · **M**.

### 4.3 Tomar pedidos (mesero)

- **Hoy en el código:** `/admin/mesero` con `components/admin/servicio/*`
  (`servicio-panel.tsx` de 2 338 líneas, `carta`, `comanda`, `salon`,
  `hojas`, `hoja-cobro`, `hoja-revisar`) y `components/admin/waiter/*`
  (`table-cycle.tsx` de 1 089 líneas).
- **Relación con el piloto:** el «+ Nuevo pedido» de la maqueta abre esta
  pantalla. **Confirmar con la sesión de Pedidos** si Tomar pedidos entra en su
  alcance; si no, va en la Ola 1.
- **Con «El pase»:** la comanda que se está armando es un ticket (R4) con un solo
  botón «Revisar pedido» (se queda, decisión vigente); la carta en tarjetas de
  papel; descuentos, notas y dividir, en hojas.
- **Toques:** por medir; la meta es igual o menos que hoy.
- **Prioridad / tamaño:** P1 · **L**.

### 4.4 Menú y editor

- **Hoy en el código:** `catalog-panel.tsx` (592 líneas: buscador, «Nuevo
  platillo», filtros y orden, cambio de precio en lote con vista previa, mover
  de categoría), `product-form.tsx` (697 líneas: «Lo básico», categoría
  nueva, ícono, sellos, opciones, receta), `categories-panel`,
  `encargos-panel`, `importar-carta`, `hoja-agotar`, `duplicar-platillo`.
- **Quién y dónde:** el dueño con calma en la PC; en el teléfono, cambios
  sueltos (agotar, precio) en pleno servicio.
- **Qué satura:** la lista mezcla buscador, filtros, lote y alta en la misma
  franja; la ficha del platillo enseña todas las secciones a la vez.
- **Con «El pase»:**
  - Cada platillo, una fila de papel con **estado por color**: verde a la venta,
    tomate agotado hoy, tinta tenue oculto, cobalto borrador o recién
    importado. Un solo botón por fila: **«Agotar» o «Reponer»**, que es lo que
    se toca en servicio. Editar, duplicar, mover y borrar, en la hoja.
  - Cambios en lote: aparece una barra al seleccionar, no antes.
  - Ficha del platillo: «Lo básico» arriba; opciones, receta, sellos e idiomas
    como secciones que se abren. Un solo «Guardar» fijo (`save-bar`).
- **Toques:**

  | Tarea | Hoy | Propuesta |
  |-------|-----|-----------|
  | Llegar a la lista de platillos | 1 (Menú) | 1 |
  | Agotar un platillo en servicio | por medir | 2 · Menú → «Agotar» |
  | Cambiar un precio | por medir | 3 · fila → precio → Guardar |
  | Agregar un platillo | 2 (Menú → «Nuevo platillo») + formulario | 2 + formulario corto |

- **Prioridad / tamaño:** P1 · **L** (lista, ficha, categorías, encargos,
  importar).

### 4.5 Inventario (con Ingredientes, Compras y Proveedores)

- **Hoy en el código:** `inventory-panel.tsx` (582 líneas) con «Por revisar» y
  «Contados», ± con motivo, «Contar existencias»; `ingredient-panel`,
  `ingrediente-agotado`, `compras-panel` (lista de compras, fusionada el
  10-dic), `proveedores-panel`, `recepcion-comun`.
- **Quién y dónde:** encargado o cocinero en bodega, con el teléfono en una
  mano y la otra ocupada; luz pobre.
- **Qué satura:** buscador, filtro, dos grupos y botones ± por fila; el motivo
  del ajuste es un formulario aparte.
- **Con «El pase»:** cada existencia con **estado por color** (tomate se acabó,
  azafrán por acabarse, verde bien, cobalto por revisar o recién recibido),
  ordenadas por urgencia como la lista del teléfono de la maqueta. Cifra grande
  en Bricolage; ± grandes para el pulgar; el motivo en una hoja de una sola
  pregunta. La lista de compras es una comanda por proveedor con un botón
  «Recibí».
- **Toques:**

  | Tarea | Hoy | Propuesta |
  |-------|-----|-----------|
  | Llegar a Inventario | 2 (Menú → pestaña Inventario) | 2, o 1 desde la comanda de Hoy cuando algo se acaba |
  | Restar uno con motivo | por medir | 2 · «−» → motivo |
  | Contar existencias | por medir | 1 + cifras |
  | Recibir una compra | por medir | 2 · comanda del proveedor → «Recibí» |

- **Prioridad / tamaño:** P1 · **L**.

### 4.6 Caja (con Finanzas y Facturación)

- **Hoy en el código:** `components/admin/caja/` — `cash-close.tsx`
  (**1 408 líneas**: datos del turno, resumen del cuadre, billetes y monedas,
  gastos con concepto, monto y quién pagó, observaciones, efectivo esperado),
  `cobros-del-turno`, `correccion-cobro`, `traspaso-caja`,
  `firma-encargado`, `use-borrador-caja`. Vive en Negocio → Caja, y en el
  aparato de caja abre a pantalla completa («modo servicio» de `shell.tsx`,
  igual que Cocina y Tomar pedidos).
- **Quién y dónde:** cajero o dueño al cerrar el turno, de pie en el mostrador,
  contando billetes, cansado y con prisa.
- **Qué satura:** todo el cierre en una pantalla: denominaciones, gastos,
  observaciones y resumen compiten; las mismas cinco cifras (cobrado en
  efectivo, devuelto, gastos, fondo inicial, esperado) salen dos veces.
- **Con «El pase»:**
  - **El turno es una comanda** (R4): reloj desde la apertura, quién lo abrió y
    un solo botón según su estado — cobalto «Abrir turno», azafrán «Contar
    caja», verde «Cuadra · cerrar» o tomate «Falta Q 35 · revisar».
  - Contar billetes en una hoja paso a paso: denominaciones con cifras grandes y
    total que corre.
  - Gastos, correcciones, traspaso y firma, en la hoja de tres puntos.
  - El resumen del cuadre se muestra una sola vez.
- **Toques:**

  | Tarea | Hoy | Propuesta |
  |-------|-----|-----------|
  | Llegar a Caja | 2 (Negocio → Caja) | 1 · «Caja» en la barra inferior (maqueta) |
  | Cerrar el turno | por medir | 3 + conteo · «Contar caja» → billetes → «Cerrar» |
  | Anotar un gasto | por medir | 2 · tres puntos → «Gasto» |

- **Prioridad / tamaño:** P1 · **L**. El riesgo es el dinero: no se cambia
  ninguna regla de cálculo, solo cómo se ve.

### 4.7 Negocio (Resumen, Analítica, Finanzas)

- **Hoy en el código:** `/admin/metricas`, `/analitica`, `/finanzas`
  (`finanzas-tarjetas`, `sales-widgets`, `platillos-analitica`,
  `selector-periodo`, `negocio.module.css`). Ya pasó por «nada saturado» el
  18-nov.
- **Con «El pase»:** gráficas en tinta; el color solo marca un estado (tomate si
  bajó contra la semana pasada, verde si subió). Cifras en Bricolage. Es sobre
  todo la capa de tokens.
- **Toques:** sin cambio.
- **Prioridad / tamaño:** P2 · **S–M**.

### 4.8 Clientes y Atrae (con Lealtad, Cupones, Encuestas, Reservaciones, Lista de espera)

- **Hoy en el código:** `clientes/page.tsx` (322 líneas, filtros y
  exportar), `qr/atrae-redes.tsx` (640 líneas: «¿Qué quieres publicar?»,
  sugerido hoy, más pedidos, formato, estilo, color, fotos, precio, puntos),
  `loyalty-panel` (881 líneas), `te-extranamos`, `cupones-panel`,
  `encuestas-panel`, `reservaciones-panel`, `waitlist-panel`. Atrae se rehízo
  en dos pasos en #260.
- **Quién y dónde:** el dueño en ratos libres, con el teléfono, pensando en
  vender más.
- **Qué satura:** Lealtad junta reglas, recompensas y movimientos en una
  pantalla; en Atrae, el paso de estilo abre siete controles a la vez.
- **Con «El pase»:**
  - Cliente con estado: cobalto nuevo, verde regresa, azafrán «te extrañamos»,
    tomate se fue. Un solo botón: **«Escribirle»** (WhatsApp).
  - Atrae: se respeta el flujo de dos pasos. El paso 2 enseña la vista previa
    grande y un solo «Compartir»; formato, estilo y color van en una hoja.
  - Reservaciones y lista de espera son operación: comandas con reloj, como
    Pedidos.
- **Toques:** Llegar a Atrae = 2 hoy (Clientes → Atrae clientes), igual
  después. Publicar = por medir; meta 3 (elegir → vista previa → Compartir).
- **Prioridad / tamaño:** P2 · **L**.

### 4.9 Ajustes

- **Hoy en el código:** portada con listas (`ajustes/page.tsx`, 286 líneas,
  `index: true` en el menú) y buscador (`ajustes-buscador`); hasta catorce
  destinos: Perfil, Horarios, Salón, Zona de entrega, Pedidos y cobro,
  Repartidores, WhatsApp, Personalizar el sitio, La PC del local, Personal y
  permisos, Mi suscripción, Funciones, Exportar, Ayuda.
- **Quién y dónde:** el dueño pocas veces, en la PC.
- **Qué satura:** catorce filas del mismo peso.
- **Con «El pase»:** portada agrupada por pregunta («Tu negocio», «Cómo
  vendes», «Tu equipo y tus aparatos», «Tu cuenta»); cada fila con un **punto
  de estado** solo cuando hace falta algo (azafrán «falta configurar», tomate
  «la impresora no responde»). Cada subpantalla con un solo «Guardar» fijo.
- **Toques:** llegar a cualquier ajuste = 2 (igual). Encontrar uno sin
  saber dónde está = 2 con el buscador (igual).
- **Prioridad / tamaño:** P3 · **L** por la cantidad de subpantallas, casi
  todas solo capa de tokens. El editor del plano del salón
  (`floor-plan-editor`) y el mapa de entrega reciben solo tokens.

### 4.10 Equipo (Personal y permisos, entrada por PIN, login)

- **Hoy en el código:** `staff-panel.tsx` (751 líneas: lista, «Sin personal
  todavía», actividad reciente con filtro por persona, ficha con «¿Qué trabajo
  hace?», «¿Cómo entra?», «Qué puede hacer» y «Así verá…»),
  `invitations-panel`, `trusted-devices-panel`, `staff-pin-login`,
  `entry-pin-card`, `/admin/login`.
- **Quién y dónde:** el dueño da de alta a alguien nuevo en el local, con el
  teléfono y la persona enfrente; cada empleado escribe su PIN al entrar al
  turno.
- **Qué satura:** lista, actividad y ficha comparten pantalla; la ficha es
  larga.
- **Con «El pase»:** cada persona con estado (verde en turno, cobalto invitada
  sin entrar, tinta tenue sin turno, tomate bloqueada) y un solo botón según el
  estado («Reenviar invitación», «Ver»). Alta en tres pasos en una hoja (puesto
  → cómo entra → listo); permisos finos en «Ajustar». La actividad pasa a su
  propia pestaña. El teclado de PIN, en papel con cifras grandes en Bricolage.
- **Toques:** agregar a alguien = por medir; meta 4 (Agregar → puesto → cómo
  entra → Listo). Entrar con PIN = 4 dígitos + 1.
- **Prioridad / tamaño:** P2 · **M**.

### 4.11 Repartidor

- **Hoy en el código:** `/repartidor` (fuera del panel a propósito),
  `driver-board`, `order-location-map`.
- **Quién y dónde:** repartidor en la calle, a pleno sol, con guantes.
- **Con «El pase»:** cada entrega es una comanda: dirección grande, reloj desde
  que salió y un solo botón («Salí», «Entregado»). Claro de alto contraste;
  objetivos de al menos 56 px.
- **Toques:** marcar entregado = 1.
- **Prioridad / tamaño:** P1 · **S**. Encaja casi tal cual con la maqueta.

### 4.12 Mi cuenta y panel de grupo

- **Hoy en el código:** `app/mi-cuenta/(panel)/` (resumen, pagos, finanzas,
  comparativa, seguridad; `mi-cuenta-nav`), `/mi-cuenta/nuevo`,
  `/central/[[...ruta]]`. Pasó por «nada saturado» el 18-nov. Va con
  `data-platform`, no con `data-admin-area`.
- **Quién y dónde:** el dueño una vez al mes, en la PC o el teléfono.
- **Con «El pase»:** cada factura es una comanda con estado (cobalto por pagar,
  azafrán vence pronto, verde pagada, tomate vencida) y un botón («Pagar» o
  «Subir comprobante»). Cada restaurante del grupo, una tarjeta con su
  estado del día.
- **Toques:** pagar el plan = por medir; meta 2 desde que entra.
- **Prioridad / tamaño:** P2 · **M**.

### 4.13 Superadmin

- **Hoy en el código:** `app/super/*` (unas 25 pantallas) y
  `components/super/*` (28 componentes, unas 6 400 líneas). El inicio ya es
  una **cola por tipo** (servicio afectado, cobranza, activación, seguimiento)
  con asuntos que se posponen o resuelven (migración 187, maqueta del 18-nov).
  Ficha del restaurante con siete pestañas, cuentas, grupos, cobros, finanzas,
  métricas y configuración.
- **Quién y dónde:** el equipo de Leogin, en la oficina, con la cola abierta
  todo el día.
- **Qué satura:** las fichas de restaurante y de cuenta, con muchas pestañas y
  formularios largos.
- **Con «El pase»:** **la cola es el pase de Leogin.** Cada asunto es una
  comanda con días sin resolver como barra de edad y un solo botón según el
  tipo («Llamar», «Cobrar», «Activar»). Arriba, un riel de quién lleva más
  días esperando. En la ficha, las acciones peligrosas
  (`account-danger`, `account-rescue`) van en hoja, en tomate y al final.
- **Toques:** resolver un asunto = 1–2 (igual o menos que hoy, por medir).
- **Prioridad / tamaño:** P2 · **L**.

### 4.14 Web pública de marketing

- **Hoy en el código:** la portada «La comanda viva»
  (`components/propuesta/*`, `propuesta.css`, PR #242) **ya** usa papel
  `#f5f0e6`, ticket `#fffcf5`, tinta y coral, con Unbounded e Instrument Serif.
  `/planes`, `/vende-en-linea`, `/descargas`, `/registro` y `/login` usan el
  sistema `data-platform`.
- **Antecedente:** en noviembre y diciembre el dueño aprobó el rediseño de carta
  y web tal como quedó, y pidió que ahí **solo se corrijan errores o se sume**
  (memoria del 10-dic).
- **Con «El pase»:** la portada ya habla el mismo idioma. Lo que quedaría es
  alinear lo de alrededor (planes, registro, login, descargas, legales) con la
  portada y llevar la tinta y los estados del pase al registro, que es la
  entrada al panel.
- **Toques:** registro hasta el primer platillo = por medir; sin cambiar el
  flujo.
- **Prioridad / tamaño:** P3 · **M**. **Pendiente de la decisión D3.**

### 4.15 Leogin Desktop

- **Hoy en el código:** `leogin-desktop/ui/` — `index.html` (178 líneas,
  configuración inicial), `offline.html` (sin conexión, estado del hub),
  `toast.html` (actualización lista), `kds.html` (ventana de cocina); bandeja
  con punto verde, amarillo y rojo. La ventana principal **es** la web, así que
  hereda el panel sin hacer nada.
- **Con «El pase»:** las cuatro páginas locales en papel y tinta (`kds.html` en
  oscuro, R7); el punto de la bandeja con los mismos colores de estado (verde,
  azafrán, tomate). Las letras van incrustadas en el instalador: no se piden a
  Google sin conexión.
- **Toques:** sin cambio.
- **Prioridad / tamaño:** P3 · **S**. Lleva versión propia (`desktop-vX.Y.Z`).

### 4.16 Lo demás que aplica

- **Ayuda y Leo** (`/admin/ayuda`, `components/asistente-leo`): hereda tokens
  con la Ola 1; la burbuja de Leo en papel. **S**.
- **Documentos PDF/Excel** (`src/lib/documents/`, ya dibuja la marca sin
  cargar Bricolage): encabezado en tinta, estados con los cuatro colores. P3 ·
  **S**.
- **Pantallas «sin internet» y «La PC del local»** (`/admin/sin-internet`,
  `/admin/mi-pc`): estados verde, azafrán y tomate con la misma lógica que la
  bandeja de Desktop. Van con Ajustes.

---

## 5. Orden en olas

Cada ola sigue el mismo ciclo: **maqueta antes/propuesta**
(`docs/diseno/MAQUETA_PASE_<AREA>_AAAA-MM-DD.html`) → aprobación del dueño →
rama y PR → capturas en 1280 y 390 → tabla de toques medidos → revisión con
`better-interface` → fusión cuando el dueño la pida.

| Ola | Nombre | Contenido | Por qué en este orden | Tamaño |
|-----|--------|-----------|-----------------------|--------|
| **0** | **Piloto** | **Pedidos: Ahora · Mesas · Cocina** *(otra sesión)* | Ya aprobado y en curso | — |
| 1 | El marco | Base técnica (`pase.css`, letras, `mundo-pase.ts`, `components/pase/`, ajustes de contraste) · Marco del panel · Hoy · Tomar pedidos si no entró en el piloto · `GUIA_EL_PASE.md` | Hoy es la primera pantalla y el marco envuelve todo; sin la base, cada ola inventaría la suya | L |
| 2 | El turno | Caja · Inventario (con Ingredientes y Compras) · Repartidor · `kds.html` de Desktop | Lo que se toca a diario en la operación, donde la comanda y el estado rinden más | L–XL |
| 3 | La carta y la gente | Menú y editor · Clientes y Atrae (con Lealtad y Cupones) · Equipo | Se usa a diario, pero con calma; flujos ya aprobados que solo cambian de piel y de jerarquía | XL |
| 4 | La oficina | Ajustes · Negocio · Mi cuenta y grupo · Superadmin | Uso semanal o mensual; mucha capa de tokens y poca estructura nueva | XL |
| 5 | La vitrina | Web pública (si D3 lo aprueba) · páginas locales de Desktop · documentos PDF/Excel · limpieza del sistema viejo | Lo que ve quien todavía no es cliente, y retirar lo viejo al final | M–L |

**Capa de tokens para todo el panel.** Al cerrar la Ola 1, `mundoDeRuta`
puede devolver `'pase'` para todo `/admin` (solo capa de tokens), y así no queda
un panel con dos pieles mientras avanzan las olas 2–4. Antes de prenderlo se
hace un barrido de capturas de todas las rutas del panel (390 y 1280) para
encontrar contrastes rotos. Si el barrido no sale limpio, se mantiene por
rutas. **El dueño decide (D5).**

**Versiones:** cada ola cierra con `CHANGELOG.md` y una propuesta de etiqueta
`vMAYOR.MENOR.PARCHE`. Desktop lleva `desktop-vX.Y.Z` en la Ola 5.

---

## 6. Decisiones para el dueño

| # | Pregunta | Recomendación |
|---|----------|---------------|
| D1 | El panel tiene hoy interruptor claro/oscuro (cookie `admin-theme`). En «El pase» la escena decide. ¿Se retira el interruptor? | Retirarlo en las áreas en papel: salón y oficina en claro, cocina siempre en oscuro. Si alguien trabaja de noche, estudiar después un «papel de noche». |
| D2 | El coral de marca deja de ser el color de acción. | Coral solo en el logo; acciones en tinta y estados con sus cuatro colores. |
| D3 | La web pública se aprobó como quedó («solo errores o sumar»). ¿Entra al rediseño? | Solo alinear planes, registro, login y descargas con la portada, que ya es papel y ticket. No tocar la portada. |
| D4 | La skill `leogin-diseno` describe el sistema viejo. | Al cerrar la Ola 1, escribir `GUIA_EL_PASE.md` y, con permiso, una skill nueva para el sistema; la vieja queda para lo que no se haya migrado. |
| D5 | ¿Capa de tokens para todo el panel al cerrar la Ola 1, o ruta por ruta? | Todo el panel, si el barrido de capturas sale limpio. |
| D6 | Letras: Bricolage + Instrument Sans reemplazan a Geist en el área de personal. Unbounded sigue en el logo y la portada. | Sí. |

---

## 7. Riesgos

- **Hojas y diálogos con el sistema viejo** si el alcance se pone en un `div`
  (2.2). Se comprueba abriendo una hoja en cada captura.
- **Dos pieles a la vez** mientras avanzan las olas: se mitiga con D5.
- **Caja e Inventario tocan dinero y existencias:** las olas cambian solo la
  vista; cualquier cambio de cálculo es otro PR.
- **Contraste** de azafrán y de la tinta tenue (1.1): se corrige en la base, no
  pantalla por pantalla.
- **Peso de letras nuevas:** dos familias más en el área de personal; se mide
  el LCP de Hoy antes y después en la Ola 1.
- **Toques «por medir»:** ninguna ola se aprueba con la columna «Hoy» vacía; se
  mide en la app al hacer su maqueta.

---

## 8. Estado

- [x] Plan escrito (este documento).
- [ ] Ola 0 · Pedidos (piloto, otra sesión).
- [ ] Decisiones D1–D6.
- [ ] Ola 1 · El marco.
- [ ] Ola 2 · El turno.
- [ ] Ola 3 · La carta y la gente.
- [ ] Ola 4 · La oficina.
- [ ] Ola 5 · La vitrina.
