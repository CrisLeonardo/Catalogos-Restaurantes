# Auditoría de Pedidos: Ahora, Mesas, Cocina y Tomar pedido

**Fecha:** 2026-12-12
**Base auditada:** `main` en `84cceabe` (después de #280 y #281). Copia de lectura en `../Catalogos-Restaurantes-auditoria-pedidos`, compilada con `next build` y servida con `next start` sobre el Supabase local.
**Estado:** aprobada el 2026-12-12. Se implementa por bloques; el avance está al final del §6.
**Maqueta:** [`docs/diseno/MAQUETA_PEDIDOS_PROFESIONAL_2026-12-12.html`](../diseno/MAQUETA_PEDIDOS_PROFESIONAL_2026-12-12.html), con cuatro láminas (antes y propuesta).

Cómo se hizo: cinco subagentes en paralelo (uno por módulo y uno transversal de rendimiento y datos) leyeron el código con evidencia de archivo y línea. Además:
- Medí en el navegador las cuatro pantallas en 1440, 1024 y 390 px: carga, saltos de diseño (CLS), peticiones y el tiempo de «Listo» y «Confirmar salida».
- Corrí `EXPLAIN ANALYZE` sobre la base local, dentro de `BEGIN … ROLLBACK`.
- Medí con `curl` la latencia real de producción, sin credenciales.

Las rutas de archivo son relativas a `plataforma/src/`. **Medido** significa que tiene número tomado hoy. **Estimado** significa idas en serie × latencia medida. **Sin verificar** significa que sale de leer el código y no se comprobó en pantalla.

---

## 1. Veredicto: ¿es Leogin o es la infraestructura?

**Son las dos cosas, multiplicadas: sobre todo Leogin.** La base de datos no es el problema.

| Medición | Valor | Fuente |
|---|---|---|
| Consulta típica del panel en Postgres | 0,05–2 ms | `EXPLAIN ANALYZE`, medido |
| UPDATE a «servido» con todos sus disparadores | 2,5–7 ms (el más pesado: `registro_caja_pedido`, 0,7–2,6 ms) | Medido, con ROLLBACK |
| Costo de las reglas de acceso por fila (RLS) | +0,8 ms en pedidos de 14 días. El panel casi no lo paga: lee con la llave de servicio | Medido |
| **Una ida del servidor de producción a Supabase** | **≈ 65 ms** (57,6 / 60,3 / 66,4 / 69,0 / 74,5) | Medido: `/api/health/deep` menos `/api/health` |
| Región del servidor y de la base | Render responde desde `gcp-us-west1` (Oregón); Supabase resuelve a `2600:1f18:…` (Virginia, us-east-1) | DNS, medido. Contradice el cierre de REN-01 (2026-10-04) |
| «Marcar listo» en Ahora: del toque a que la comanda cambia de columna | **5,0 s**, con la base local a ~0 ms | Medido en navegador |
| — de eso, espera fija antes de enviar | **4,03 s** (`ESPERA_DESHACER_MS = 4000`) | Medido y `components/admin/order-card.tsx:457,488` |
| — la acción en el servidor | 927 ms aun con la base local | Medido |
| — peticiones que dispara **un** toque | **30**: la acción, 2 refrescos de la página y **2 precargas de las 9 rutas del menú lateral** | Medido |
| «Confirmar salida» en Cocina | Cambio visual a los 13 ms; la acción tarda 323 ms en local; **30 peticiones** en 2,6 s | Medido |
| JavaScript descargado por pantalla | Pedidos 1.330 KB, Mesas 1.386 KB, Cocina 1.232 KB, Tomar pedido 1.367 KB (≈ 384–436 KB comprimido) | Medido |

**Cuánto tarda cada cosa en producción (estimado: idas en serie × 65 ms medidos)**

| Pantalla o acción | Idas en serie | Hoy | Con Render en Virginia | Parte de Leogin |
|---|---|---|---|---|
| Ahora (carga o refresco) | 7–8 | ≈ 0,5 s + red | ≈ 0,05 s | Cuántas idas hay |
| Mesas | 5 | ≈ 0,33 s | ≈ 0,04 s | Cuántas idas hay |
| Cocina | 9–10 | ≈ 0,65 s | ≈ 0,07 s | Repite lo que el layout ya leyó |
| Tomar pedido | 8–9 | ≈ 0,55 s | ≈ 0,06 s | Ídem |
| **Servido desde Ahora** | 4 s fijos + 15–16 | **≈ 5,1 s**, y luego un refresco repetido | ≈ 4,2 s | **≈ 80 %: la espera de 4 s** |
| Servido de un platillo en Tomar pedido | ≈ 19 | ≈ 2,3 s (hasta ≈ 3,9 s si coincide con el «latido» de sesión) | ≈ 0,4 s | Latidos e idas |
| «Listo» en Cocina | ≈ 17 | ≈ 1,1 s, más un refresco repetido | ≈ 0,15 s | Idas y refrescos |

Lo que más pesa, en orden:
1. La espera fija de 4 s en Ahora.
2. Las acciones que esperan al servidor sin actualización optimista (la pantalla no cambia hasta que vuelve la respuesta).
3. Que cada acción vuelva a pintar la pantalla entera dos o más veces e invalide la caché del navegador, lo que obliga a precargar otra vez todo el menú.
4. Entre 5 y 20 idas a Supabase en serie por pantalla o acción.
5. La distancia Oregón ↔ Virginia, que multiplica todo por unos 65 ms.

---

## 2. Hallazgos P0: críticos

| # | Hallazgo | Evidencia | Impacto | Solución | Esf. |
|---|---|---|---|---|---|
| **P0-1** | **Ahora espera 4 s antes de enviar cualquier avance, incluido «Servido».** La comanda se mueve a los 5 s. | `components/admin/order-card.tsx:457` `ESPERA_DESHACER_MS = 4000`; `:488` `setTimeout(enviar, …)`. **Medido: 4,03 s + 0,93 s.** Viene de EH-09 («deshacer 4 s», 29-nov). | Caja y encargado: con 10 platos son ≥ 40 s de espera y se vuelve a tocar porque «no pasó nada». | Mover la comanda **al instante**, con estado optimista. El «Deshacer» pasa a una franja que no bloquea. NEW→PREP, PREP→READY y READY→SERVED se envían ya y se deshacen con una acción inversa, como `undoServeTable` en Mesas. DELIVERED (factura y cobro) conserva la espera, pero sin bloquear la vista. **Lo decides tú (§7).** | M |
| **P0-2** | **Ninguna acción es optimista y cada una vuelve a pintar la pantalla entera 2 o más veces.** | `lib/salon-cache.ts:22-30` invalida 7 rutas. Después de cada acción, `orders-panel.tsx:160-168`, `kitchen-display.tsx:191-198,290-306` y `use-salon-live.ts:53-61` llaman a `router.refresh()`; el evento en vivo **ignora el dato que ya trae** (`orders-panel.tsx:336,347`). **Medido: 30 peticiones por toque**, con 2 precargas de las 9 rutas del menú. | Con 5 aparatos abiertos, un solo «servir» provoca unos 6 repintados de ≈ 7 idas cada uno. | (1) `useOptimistic` o estado local por id en Ahora, Mesas, Cocina y la comanda. (2) Aplicar `payload.new` del evento en vivo al estado local. (3) Quitar `revalidatePath` de las acciones calientes, o pasar a `revalidateTag` sobre lecturas cacheadas. (4) `router.refresh()` solo como respaldo cada 2 min. | L |
| **P0-3** | **Los «latidos» de sesión vuelven a pintar la pantalla y bloquean las demás acciones.** | `lib/auth/session-activity.ts:118-137` (llamado por `lib/actions/session-activity.ts`) y `lib/auth/operator-session.ts:52` escriben una cookie desde una acción de servidor, y eso obliga a Next a volver a pintar todo. El navegador ejecuta las acciones **de una en una** (`next/…/app-router-instance.js:112-170`). | El toque en «Servido» queda en cola detrás del latido (≈ 0,7–0,8 s cada uno; dos con sesión de PIN). Explica por qué a veces tarda más de lo normal. | Renovar la cookie en `proxy.ts`, que ya corre en cada petición, o en una ruta API con `fetch(…, {keepalive:true})`. | S |
| **P0-4** | **Render en Oregón y la base en Virginia: unos 65 ms por cada ida.** | Medición de arriba; DNS `gcp-us-west1-1.origin.onrender.com`. `render.yaml` nombra un servicio (`menuvivo`) que responde «no-server». | Multiplica por unas 8 veces el costo de cada ida (estimado). | **Confírmalo en Render › Settings › Region.** Si está en Oregón: crear el servicio en Virginia (us-east), cambiar el DNS en Cloudflare (pasos en `AUDITORIA_2026-09-25.md` §I-1) y corregir `render.yaml`. **No cambia de plan.** | S (lo haces tú) |
| **P0-5** | **Saltos de diseño en cada carga y estado falso al abrir.** | Medido: CLS **0,083** en Ahora (`orders-grid`, a los 606 ms), **0,058** en Mesas (`salon-card`, 798 ms), **0,024** en Cocina. Causas: `compacto` empieza en `false` (`orders-panel.tsx:456-464`); `now = null` en el servidor, así que el riel y la barra de edad aparecen tarde (`:136-141`, `pase/riel.tsx:42,61`, `order-card.tsx:648`); `enVivo=false` muestra «Actualización de respaldo · Sin incidencias» y un segundo después «4 pedidos requieren atención» (**visto en pantalla**); Cocina, igual (`kitchen-display.tsx:144,455`). La vista de Mesas y el tamaño se leen de localStorage después de pintar (`salon-canvas.tsx:58-66`, `servicio-panel.tsx:343`). | El botón se mueve justo cuando se toca. Es buena parte de la sensación de «no profesional». | Decidir el modo compacto con CSS (`@container`), sin JS. Iniciar el reloj con la hora del servidor. Reservar la altura. El estado de conexión pasa a ser un punto junto al título y «conectando» no muestra nada. La vista preferida, en cookie leída en el servidor. | M |
| **P0-6** | **Cocina se queda sin sonido si cae la conexión en vivo.** | El sonido solo sale desde el canal en vivo (`kitchen-display.tsx:245-262`). El respaldo de 25 s trae pedidos sin sonar (`:168-174,207-212`) y la alerta general está silenciada en Cocina (`shell.tsx:507` `muteChime={isKitchen}`). | Con wifi inestable, una comanda llega en silencio: el pedido que nadie ve. | Hacer sonar todo id nuevo de `initialOrders`, venga por donde venga. Recordatorio cada 30–60 s mientras haya algo en «Nuevos» con retraso. | S |
| **P0-7** | **En Cocina, los toques seguidos se pierden sin aviso.** | `kitchen-display.tsx:288` `if (!online \|\| enCurso.current.has(pedido.id)) return;`; toda la tarjeta queda bloqueada (`:542`). | Para marcar 4 platos hay que esperar 4 rondas completas. «Toco y no pasa nada». | Una cola por pedido, o juntar las líneas en una llamada a los 300 ms. Bloquear solo la línea en camino, con cambio optimista. | S–M |
| **P0-8** | **Mesas: la cuenta puede quedarse en «Cargando la cuenta…» para siempre y el total puede estar viejo.** | `components/admin/salon-board.tsx:154-177`: `if (billFor.current === sel) return;` junto con `vivo=false`, que descarta la respuesta **antes** de `setBillLoading(false)`. Basta un tic del reloj de 30 s o un refresco con la hoja abierta. «Cobrar Qxx» usa el total viejo (`bill-panel.tsx:285`). | Caja ve el total equivocado o una hoja que no carga. | Guardar la cuenta por mesa y versión (`occ.total` + número de platos), volver a pedirla cuando cambie y usar `AbortController`. | S |
| **P0-9** | **Mesas: un solo «en curso» para todo el salón y acciones sin `try/catch`.** | `salon-board.tsx:179` (`pendiente: number \| null`); `conMesa` en `210-217` y `hacer` en `262-286` no capturan errores. | Doble envío entre mesas. Con la red caída, el botón se queda en «Un momento…» o se cae la pantalla entera. | Estado en curso por mesa (`Set`), `try/catch/finally` y aviso de error. | S |
| **P0-10** | **No hay camino de regreso: las pestañas Ahora · Mesas · Cocina desaparecen y `volver=salon` no lo lee nadie.** | `shell.tsx:444-445` (`showTabs = … && !pantallaDeTrabajo`). El arreglo `d277608f` se revirtió en `35448b1d`. `salon-board.tsx:183-190` envía `volver=salon`, pero **ningún archivo lo lee**; `ir=agregar` se ignora (`servicio-panel.tsx:423-425`). **Visto:** Cocina en 1024 px no tiene pestañas ni botón para volver. | «No hay forma de regresar»: tu queja 2. | Pestañas fijas en las tres pantallas. «← Pedidos» de 48 px en la barra de Cocina, también a pantalla completa. Leer `volver=` y mostrar «← Mesas». `vista=carta` en lugar de `ir=agregar`. Atrás de Android cierra la hoja (reutilizar `use-hoja-en-historial`, que hoy solo está en `components/menu/`). | S–M |
| **P0-11** | **En PC no existe la entrada «Tomar pedido» y el módulo exige elegir mesa primero.** | `app/admin.css:218` `.admin-fab{display:none}` (solo vuelve por debajo de 820 px). `shell.tsx:643-654` solo dibuja el botón oculto en modo secciones. `lib/admin-nav.ts:131-132` la llama «Mesas». El alias de Ctrl K apunta a una clave que no existe (`command-search.tsx:36`). Sin mesa no hay carta (`servicio-panel.tsx:713,1595,2051-2063`), y cada pedido para llevar vuelve a abrir la hoja (`:961-963,1456-1470`). | Tu queja 7: con razón concluyes que «en PC no se puede». | **Modo POS de escritorio** (§5) y botón «Nuevo pedido» (tecla N) en Ahora. | M–L |
| **P0-12** | **Mesas pinta la misma mesa con dos reglas distintas.** | `salon-board.tsx:106-123` calcula a la vez `buildSalonTables` (`lib/table-state.ts`) y `mesasDeServicio` (`lib/servicio/estado.ts`). Cambian quién atiende (`pieces.tsx:144` frente a `estado.ts:236`), las personas, los umbrales y los colores (`admin.css:1342-1355` frente a `pase.css:236-299`). **Visto:** la mesa 3 dice «Servida» en Mesas y «Por cobrar» en Tomar pedido; Ahora dice «4 requieren atención» y Mesas «Te necesitan 0». | La misma mesa cambia de color, de mesero y de urgencia según la vista. Rompe la confianza. | Una sola regla (`mesasDeServicio` con los umbrales) y un solo dibujo para Fichas, Lista y Plano; leyenda siempre visible. | L |

## 3. Hallazgos P1: altos

**Rendimiento y datos**

| # | Hallazgo | Evidencia | Solución | Esf. |
|---|---|---|---|---|
| P1-1 | `getUser()` va a Supabase Auth 4 veces por acción. `cache()` de React no sirve dentro de acciones. | `proxy.ts:571`, `lib/supabase/server.ts:124`, `lib/auth/table-access.ts:60-104` → `membership.ts:34`, `admin.ts:41` | Pedir el usuario una vez y pasarlo hacia abajo; `getClaims()` con llaves JWT asimétricas. | S–M |
| P1-2 | `assertTableAccess` hace 6–7 idas en serie y comprueba lo caro antes que lo barato (`canActOnGroupBranch` antes de `isMember`). | `table-access.ts:66-88`, `actions/orders.ts:1466-1475` | Reordenar la comprobación, usar `Promise.all`, o validar el acceso dentro de la RPC `leogin_operar_pedido` (de 7 idas a 1–2). | S→M |
| P1-3 | Lecturas en «paralelo» que salen en serie: el navegador encola las acciones de servidor, incluidos los sondeos de 6, 12, 45 y 60 s. | `servicio-panel.tsx:493-500`; `new-orders-alert`, `waiter-calls-alert`, `liberador-programados` | Lecturas por rutas GET (`/api/...`) y lectura de la mesa en una sola llamada. | M |
| P1-4 | Las suscripciones en vivo no se filtran por restaurante: 6 de 7 en Cocina; 8 vínculos en Pedidos y 14 en Mesas y Tomar pedido. | `use-salon-live.ts:83-87`, `new-orders-alert.tsx:288,315`, `notifications.tsx:306,340`, `orders-panel.tsx:326,340`, `waiter-calls-alert.tsx:190,199` | `filter: restaurant_id=eq.<id>` (Cocina ya lo usa) y **un solo canal por pestaña** en el armazón del panel. | S–M |
| P1-5 | Ahora lee de más: `getOrderStats` trae 14 días y los platillos de hoy para mostrar una cifra; 150 cerrados con todos sus platillos aunque la sección esté plegada; `ORDER_SELECT = '*, items(*), voids(*)…'` son ≈ 4,3 KB por pedido (medido). | `lib/db/orders.ts:28-29,83,91,459-545`; `orders-panel.tsx:538,693` | `count` con `head:true`, cerrados bajo demanda, columnas explícitas. | M |
| P1-6 | Tomar pedido envía la carta con `select('*')`: **incluye `cost` (tu margen) en el navegador del mesero** y los productos inactivos, y la vuelve a enviar en cada refresco. | `lib/db/menu.ts:224`, `mesero/page.tsx:132` | Lista de columnas, solo productos activos, y sacar la carta del árbol que se refresca. | M |
| P1-7 | Cocina repite consultas: estaciones 2 veces, perfil, restaurante y tema ya leídos por el layout, y 8–10 idas en serie. `NewOrdersAlert` no excluye Cocina y la refresca dos veces. | `cocina/page.tsx:16-52`, `print-stations.ts:215`, `(kitchen)/layout.tsx:118-202`, `new-orders-alert.tsx:138,163` | Un `getPanelContext()` compartido y cacheado; añadir Cocina a la exclusión. | M |
| P1-8 | Mesas trae hasta 2.000 filas en cada carga y refresco para una cifra que solo aparece en la hoja de opciones. | `lib/db/orders.ts:403`, `salon-board.tsx:582-588` | Pedirla al abrir la hoja, o con un `count`. | S |
| P1-9 | Sin `loading.tsx` en Cocina ni en Tomar pedido. El esqueleto genérico de Ahora y Mesas (3 tarjetas) no se parece a la pantalla. Tomar pedido vuelve a montar todo el armazón y sus canales al cambiar de grupo de rutas. | `(protected)/loading.tsx:9`, `page-skeleton.tsx:63-80`, `(waiter)/layout.tsx:132` | Esqueletos con la forma real; a medio plazo, un layout compartido para las tres pantallas. | S/M |
| P1-10 | **Riesgo de pedido duplicado:** se busca y luego se inserta; el error 23505 llega crudo, el cliente devuelve las líneas y el reintento usa un **UUID nuevo**. La cola es por restaurante, no por pestaña. | `actions/orders.ts:910-917,989,1022-1023`; `servicio-panel.tsx:871,976-979`; `lib/order-queue.ts:42-53` | Ante el error 23505, releer por `client_id` y devolver éxito; `navigator.locks` para la cola. | S |
| P1-11 | Los errores se tragan: si falla una consulta, el salón se ve **vacío** (todas las mesas libres); Cocina cae en la página de error genérica; `assignDriver` devuelve `void`. | `lib/db/orders.ts:252-258`, `table-sessions.ts:136,248`, `orders.ts:178,181`, `drivers.ts:141-169` | Devolver `{data, error}`, mostrar «No se pudo leer · Reintentar» y añadir `(kitchen)/error.tsx`. | S |

**Interacción, navegación y diseño**

| # | Hallazgo | Evidencia | Solución | Esf. |
|---|---|---|---|---|
| P1-12 | Toques sin respuesta: casi no hay `:active` (3 en todo Tomar pedido); «Aceptar» de programados sin `disabled` (doble toque); el botón muestra «…» y cambia de ancho; enlaces sin indicador de carga. | `admin.css:2647,2775,3418`; `orders-panel.tsx:594-598`; `order-card.tsx:919`; `section-tabs.tsx:80-91` | Clase `.press` común de 90 ms, `touch-action: manipulation`, textos en gerundio («Sirviendo…») y `NavPending`. No hay retardo de 300 ms: el viewport ya es `device-width` (`app/layout.tsx:137-146`). | S |
| P1-13 | **Medido en 390 px: 30 de 66 controles miden menos de 44 px.** «Anular» (destructivo) **22×22**; puntos del riel 14×14; pestañas de 32 px de alto; filtros de 40; «Recibo» de 36; «Deshacer» de 36 en Mesas y Cocina. | Medido; `pase.css:101,154,212`; `admin.css:1303,3836`; `kitchen-display.module.css:199,785` | Mínimo de 44 px, 48 px en Cocina, y «Anular» detrás de «⋯» con confirmación. | S |
| P1-14 | La tarjeta de Ahora es igual en todas las etapas y está saturada: precio, pago y teléfono en «En cocina»; notas de plato a **11 px**; 60 estilos en línea. | `order-card.tsx:731-744,814-830` | Densidad por etapa (Nuevos: qué y cuánto; En cocina: platos y notas grandes; Listos: a quién, dónde y el cobro). Notas a 14 px o más. | M |
| P1-15 | «Servidos, mesa abierta» es un callejón sin salida: solo Recibo o Copia; cobrar la mesa cuesta 5–6 toques y cambiar de pantalla. | `lib/order-status.ts:113-115`, `order-card.tsx:376-378,998-1040` | Botón «Cobrar mesa N» que abre `HojaCobro` ahí mismo. | M |
| P1-16 | Seis cortes de pantalla en una sola vista (640, 767,98, 768, 820, 1023,98, 1279/1280). Entre 1024 y 1279 px queda un modo híbrido de unos 732 px. En Cocina a 1024 px la barra lateral se come 244 px y caben 2 columnas (visto). | `admin.css:861-862`, `module.css:197`, `pase.css:96` | `@container` en `.orders-board`, el salón y Cocina. Modo de trabajo sin barra lateral para tablet. | M |
| P1-17 | Triple aviso de la misma urgencia: bloque de estado, «N pasados de tiempo» en el riel y aro rojo. | `orders-panel.tsx:483-533`, `riel.tsx:75`, `pase.css:180` | Una sola señal: un chip «N tarde» que filtra. | S/M |
| P1-18 | Cocina no está hecha para leerse a 1–2 m: plato y cantidad a 16 px, reloj a 16 px, **alergias a 12 px**; en «Listos» el tono siempre es verde; el reloj se reinicia en cada etapa. | `kitchen-display.module.css:470,580,593,610-622`; `kitchen-display.tsx:61-62,609` | Escala propia (cantidad 22–24 px, reloj 24–28 px), alergia en banda roja, umbral en Listos, tiempo total junto al de etapa. | S–M |
| P1-19 | Cocina: la pantalla se apaga (no hay `wakeLock` en ningún sitio) y la estación no se recuerda (`useState(PASE)`); las salidas de la última hora ensucian «Todas». | `kitchen-display.tsx:135,329-342`; `lib/db/orders.ts:173` | Wake Lock, estación por aparato y «Recientes» aparte. | S |
| P1-20 | Mesas: desde el Plano y desde la hoja no se puede Atender ni Llevar a la mesa; «Por limpiar» ofrece «Tomar el pedido»; el permiso «Mesas» no deja ver la cuenta («No autorizado.»); el contador de personas hace un viaje al servidor por cada «+». | `bill-panel.tsx:167-171,257-308`; `lib/table-state.ts:288,663`; `actions/orders.ts:1779` | Acción principal en la hoja, «Marcar limpia», `'mesas'` en `getTableBill`, contador local con guardado diferido. | S |
| P1-21 | Accesibilidad AA: | | | S–M |
| | • En el Plano mínimo el estado se distingue **solo por color** y no hay leyenda. | `servicio/salon.tsx:228` | Leyenda y glifo por estado. | |
| | • Texto secundario de unos 3,8:1 a 10,5–11 px. | `pase.css:287-289` | Subir el contraste a AA. | |
| | • En Cocina, en tema oscuro, blanco sobre `#c85233` da 4,46, `#2f965c` da 3,72 y `#d94b3d` da 4,18. | `kitchen-display.module.css:84,91,101` | Que `--k-*` sean alias de los tokens del panel en tono 700. | |
| | • «Deshacer» con `aria-live` anuncia cada segundo. | `order-card.tsx:582,899` | Anunciar una sola vez. | |
| | • No hay región viva para los pedidos nuevos en Ahora. | | Agregarla. | |
| | • En las hojas de Tomar pedido el foco no queda atrapado ni vuelve al cerrar. | `servicio/pieces.tsx:149-204` | `<dialog>.showModal()` o trampa de foco con `inert`. | |
| | • Hay un `div role=button` con botones dentro. | `carta.tsx:272-286` | Separar el control de los botones internos. | |
| | • La paleta no es un combobox. | `paleta.tsx:149-188` | Darle el rol y la navegación de combobox. | |
| | • `tablist` sin `tabpanel`. | `salon-board.tsx:371-386` | Completar el patrón de pestañas. | |

## 4. Hallazgos P2: medios (resumen)

- **Re-renderizados.** `OrderCard` y `TarjetaCocina` sin `memo`; `cardProps` nuevos en cada render; dos relojes en Ahora (15 s y 30 s) y un `setInterval` de 1 s por tarjeta en Cocina; cada ficha de Mesas se dibuja dos veces en el DOM (`pieces.tsx:385-472`).
- **Cinco sistemas de estilo** en una pantalla: Tailwind, CSS module, `admin.css`, `pase.css` y 60–99 estilos en línea por archivo. 11 tamaños de letra, 8–10 radios, `!important` en `pase.css:106`, `#fff` fijo.
- **CSS muerto.** `::view-transition-group(*)` en `pase.css:228-233` sin `startViewTransition`; `data-al-fin` nunca se asigna (`kitchen-display.module.css:147-153`).
- **Dos h1** («Pedidos» y «Pedidos ahora»); el distintivo «En vivo» depende de la ruta, no de la conexión (`shell.tsx:463,851-857`).
- **Avisos.** Uno solo a la vez y los errores se ven igual que los éxitos (Mesas). En Cocina no se cierran solos y «Prueba de sonido reproducida.» se queda fija.
- **Componentes duplicados.** `OfflineSupport` montado dos veces en Cocina, más un tercer aviso sin conexión.
- **Componentes del navegador que importan `@/lib/db/orders`** (servidor) por una función pura (`servicio-panel.tsx:85`). `servicio-panel.tsx` tiene 2.340 líneas y todas las hojas se cargan desde el inicio.
- **Teclado en Tomar pedido.** Sin flechas; «2pep» sin espacio no funciona (`lib/servicio/comanda.ts:275`); Alt+1..9 usa `e.key` (falla en Mac); con la carta visible, la paleta no busca platos (`servicio-panel.tsx:2324`).
- **Estados vacíos sin acción.** Ahora no ofrece nada. La carta dice «Esta categoría no tiene platillos» con «Todos» elegido y sin enlace a Menú. Con 0 mesas configuradas se esconden las que tienen consumo (`salon-board.tsx:317`).
- **La guía de bienvenida** salió sobre Cocina y Tomar pedido en cada entrada de la sesión de prueba (visto). Hay que comprobar que «Omitir» se recuerde.
- **Índices.** Tres consultas recorren todo el historial: activos (3.037 filas leídas para 6), rotación de hoy (2.843 para 3) y Cocina recientes (3.024 para 0). Hoy cuestan 1,5–10 ms, pero crecen con el historial. Migración en §6.

---

## 5. Propuesta de diseño: qué cambiaría y por qué

**Principio:** se conservan los colores y la letra del panel (tu decisión del 12-dic, después de rechazar el crema y la tinta negra). Cambian **la forma, el orden y la velocidad**. Un sistema profesional se nota primero en que responde al instante y nunca miente sobre su estado; el adorno viene después.

1. **Todo responde en menos de 100 ms.** Actualización optimista con vuelta atrás si falla, en las cuatro pantallas. El «Deshacer» pasa a una franja inferior que no bloquea (Ctrl Z en PC). Las comandas viajan de columna con View Transitions, respetando «reducir movimiento».
2. **Tres pantallas, un armazón.** Pestañas Ahora · Mesas · Cocina **siempre** visibles, con contadores. El estado de conexión es un punto junto al título. «+ Nuevo pedido» (tecla N) va en la cabecera de PC.
3. **Ahora: la comanda muestra lo que su etapa necesita.** Nuevos: qué y cuánto. En cocina: platos y notas grandes, sin dinero. Listos: a quién y dónde. «Mesas abiertas» con «Cobrar mesa N» en la misma tarjeta. Una sola señal de urgencia: un chip «3 tarde» que filtra.
4. **Mesas: una sola regla y un solo dibujo.** Arriba, una franja «Te necesitan» con 3–5 mesas y su único verbo (Atender, Llevar, Cobrar). Sentar en 4 toques (botones 1–8 + mesero). Cobrar y agregar platos **sin salir de Mesas**. `?mesa=N` en la URL para los avisos y para el botón Atrás.
5. **Cocina como un KDS de verdad.**
   - Columnas Nuevos | En preparación | Listos, con la tarjeta entera tocable para avanzar y «Recuperar» para corregir.
   - Cabecera de cada comanda con el color de la urgencia; alergias en banda roja; letra para leer a 2 m.
   - Columna «Faltan hoy» (all-day) a la derecha.
   - Estación recordada por aparato y pantalla siempre encendida.
   - «← Pedidos» de 48 px y sin barra lateral en tablet.
6. **Tomar pedido en PC: modo POS «Mostrador».** Misma ruta, tercera vista «Salón | Mostrador», que se recuerda por aparato. Tres zonas: categorías con Alt 1–9; buscador siempre con el foco, rejilla y favoritos 1–9; ticket fijo de 360–400 px.

   | Tecla | Acción |
   |---|---|
   | Escribir | Busca |
   | ↑ ↓ ← → | Mueven por la rejilla |
   | ⏎ | Agrega |
   | Shift ⏎ | Opciones y nota |
   | + / − | Cambian la cantidad |
   | Alt N | Nota |
   | Supr | Quita la línea |
   | Alt M | Mesa |
   | Alt L | Ticket nuevo |
   | Ctrl ⏎ | Revisar y enviar |
   | Alt C | Cobrar |
   | Esc | Funciona por capas y **nunca** borra el ticket |
   | ? | Ayuda de atajos |

   Sin teclas F. Para llevar 2 platos: de **7 clics a 4 teclas**. Mesa con 3 platos, opción y nota: de **11 clics a 8 teclas**. Se conserva la hoja «Revisar pedido».
7. **Teléfono.** El primer pedido aparece arriba: hoy hay unos 470 px de cabeceras antes de él. Filas de un toque con botones de 48 px al alcance del pulgar. Las hojas se cierran con Atrás. Ningún control mide menos de 44 px.
8. **Un solo sistema de estilo para estas pantallas.** Clases en lugar de estilos en línea, escala de letra y radios del panel, y estados `:active`, `:focus-visible` y `[aria-busy]` comunes.

### Toques por tarea: hoy y con la propuesta

| Tarea | Hoy | Propuesto |
|---|---|---|
| Servir en mesa (Ahora) | 1 toque + 4 s fijos + ~1 s | 1 toque, al instante |
| Cobrar una mesa servida desde Ahora | 5–6 y cambio de pantalla | 2–3 en la misma tarjeta |
| Ciclo completo «para llevar» (Ahora) | 4–6 toques, ≥ 8 s de espera fija | 3–4 toques, 0 s |
| Atender una llamada desde el Plano | ~4 | 2 |
| Sentar 4 personas con mesero | 9 | 4 |
| Cambiar las personas de 2 a 5 | 4 toques y 3 viajes con el botón apagado | 2, guardado en segundo plano |
| Cocina: llega → listo → salida | 3–4 + N, con 3 o más esperas | 1–2 sin esperas; la estación ya está guardada |
| PC: para llevar de 2 platos | 7 clics + la hoja | 4 teclas |

---

## 6. Plan de implementación por bloques

Cada bloque es una rama y un PR con capturas en 1440, 1024, 768 y 390. Criterio de «listo»: cero errores de consola, respuesta visual en menos de 100 ms, CLS de 0 y botón de regreso en todas las vistas.

| Bloque | Contenido | Hallazgos | Esf. |
|---|---|---|---|
| **0 · Infra (tú)** | Confirmar la región en Render; si es Oregón, moverla a Virginia y corregir `render.yaml`. | P0-4 | S |
| **1 · Rendimiento** | 1a: optimista y franja de Deshacer en Ahora; sin refrescos dobles; aplicar el dato del evento en vivo. 1b: latidos fuera de las acciones (`proxy.ts`). 1c: `getUser` una vez y acceso en una RPC. 1d: un canal por pestaña, filtrado. 1e: lecturas ligeras (stats, cerrados, columnas, carta sin `cost`). 1f: `getPanelContext` compartido. 1g: migración **219** de índices. | P0-1/2/3, P1-1 a P1-8 | L |
| **2 · Robustez** | Sonido de Cocina por cualquier vía, cola de toques, cuenta de Mesas, `try/catch` por mesa, errores visibles, pedido duplicado, `error.tsx`. | P0-6/7/8/9, P1-10/11 | M |
| **3 · Navegación** | Pestañas fijas, «← Pedidos», `volver=`, `vista=carta`, Atrás que cierra hojas, `?mesa=N`, «Nuevo pedido» en PC, alias de Ctrl K. | P0-10, P0-11 (entrada) | S–M |
| **4 · Estabilidad visual** | Esqueletos con la forma real, CLS de 0, estado de conexión sin bloque, `@container`, `:active`, objetivos de toque. | P0-5, P1-9/12/13/16 | M |
| **5 · Rediseño por módulo** (maqueta aprobada antes de cada uno) | 5a Ahora (densidad por etapa, Mesas abiertas con cobro, chip «tarde»). 5b Mesas (una regla, franja «Te necesitan», cobro dentro, sentar en 4). 5c Cocina KDS. 5d **Modo POS de escritorio**. | P0-11, P0-12, P1-14/15/17–21 | L |
| **6 · Accesibilidad y limpieza** | AA completo, un solo sistema de estilo, CSS muerto, `memo`. | P1-21, P2 | M |

**Migración propuesta (sin aplicar): `219_indices_pedidos_vivos.sql`.** La 218 es la última en el repositorio y en los remotos. Va con `create index concurrently` fuera de transacción, porque producción aplica las migraciones a mano. No depende del orden del despliegue.

```sql
create index concurrently if not exists orders_vivos_idx
  on public.orders (restaurant_id, created_at) where status not in ('DELIVERED','CANCEL');
create index concurrently if not exists orders_entregados_idx
  on public.orders (restaurant_id, delivered_at) where status = 'DELIVERED';
create index concurrently if not exists orders_cocina_salida_idx
  on public.orders (restaurant_id, cocina_salida_at) where cocina_salida_at is not null;
create index concurrently if not exists orders_anulados_idx
  on public.orders (restaurant_id, cancelled_at) where status = 'CANCEL';
```

### Avance

**Bloque 1 · parte 1** (rama `fix/pedidos-rendimiento`, 2026-12-12). Medido en local con `next start`, igual que la auditoría:

| Qué | Antes | Ahora |
|---|---|---|
| «Marcar listo» en Ahora: la comanda cambia de columna | 5.015 ms | **34 ms** (el servidor se entera a los 4 s, como antes) |
| Peticiones por ese toque | 30 | **1** (la acción, 182 ms; antes 927 ms) |
| «Deshacer» | Antes de que saliera | Igual: deshecho, **0 peticiones** |
| Un toque en Cocina | 30 peticiones, 323 ms | **10** peticiones, 183 ms |
| Latido de sesión | Server Action en la fila de los toques | Ruta `POST /api/sesion/latido` (204) |
| Costo del platillo en la página del mesero | Sí | No |
| Pedidos activos en Postgres | 3.049 filas leídas | **Índice**: 6 filas (migración 219) |

**Bloque 1 · parte 2** (misma rama, 2026-12-13):

| Qué | Antes | Ahora |
|---|---|---|
| «Llevar a la mesa» en Mesas | 29 peticiones | **2** |
| Un toque en Cocina | 10 peticiones | **3** |
| Precargas del menú al abrir una pantalla | 9 | **0** (se precarga al acercar el dedo o el puntero) |

- Los enlaces del menú y de las pestañas precargan por intención (`components/admin/link-intencion.tsx`), no tras cada refresco.
- Mesas y Tomar pedido no releen la pantalla con el eco en vivo que llega mientras su acción está en curso: la respuesta de la acción ya la trae.
- Todas las suscripciones en vivo van filtradas por restaurante en el servidor.
- Ahora cuenta «pedidos hoy» con una lectura ligera, en vez de 14 días de pedidos y los platillos de hoy.
- La alerta de pedidos nuevos ya no refresca Cocina, que se lee sola.

Hecho: P0-1, P0-2, P0-3, P1-4 (filtro), P1-5 (cifra de hoy), P1-6 (costo), P1-7 (doble refresco en Cocina) e índices (§4).
Queda, de menor impacto con Render y Supabase en la misma región: un solo canal por pestaña, `getUser` una vez por acción con el acceso dentro de la RPC, `getPanelContext` compartido, columnas explícitas en `ORDER_SELECT` y los cerrados bajo demanda. En Mesas queda un refresco cuando el eco en vivo llega después de la respuesta.

**Bloque 2 · robustez** (rama `fix/pedidos-robustez`, 2026-12-14). Comprobado en local con `next start`:

| Qué | Antes | Ahora |
|---|---|---|
| Tres platos tocados seguidos en Cocina (en 120 ms) | se guardaba el primero; los otros dos se perdían sin aviso | **los tres** se ven marcados al instante y se guardan en orden |
| Comanda nueva con el canal en vivo caído | llegaba a los 25 s **sin sonar** | suena y avisa al llegar (15 s en la prueba) |
| Comanda nueva que nadie acepta | un solo aviso | se recuerda cada 45 s pasado el primer minuto |
| Cuenta de Mesas cuando cambia el total | se quedaba con el total viejo o en «Cargando la cuenta…» | se vuelve a pedir (Q24 → Q36 en 1 s) |
| Acción de Mesas sin red | botón en «Un momento…» o pantalla caída; un solo «en curso» para todo el salón | aviso «no se pudo guardar», botón libre; «en curso» por mesa |
| Dos envíos del mismo pedido del mesero | error crudo, la comanda volvía al carrito y al reenviarla salía duplicada | el segundo devuelve el pedido que ya existe |
| Falla la lectura de mesas | salón vacío, todas las mesas libres | «No se pudo abrir esta pantalla · Intentar de nuevo»; Cocina y Tomar pedido tienen su pantalla de error |

Hecho: P0-6, P0-7, P0-8, P0-9, P1-10 y P1-11 (salón, Cocina y Tomar pedido). Asignar repartidor ahora dice si no se guardó y vuelve al repartidor anterior, sin cambiar el aspecto de la tarjeta. Queda `navigator.locks` en la cola del aparato, que ya no hace falta porque el servidor es idempotente por `client_id`.

**Bloque 3 · navegación** (misma rama y PR #285, 2026-12-14). Comprobado en local con `next start` a 1280 px y a 375 px:

| Qué | Antes | Ahora |
|---|---|---|
| Pestañas Ahora · Mesas · Cocina en Tomar pedido y Cocina | no estaban | **están**, y Tomar pedido sigue cabiendo en pantalla sin desplazarse |
| Salir de Cocina a pantalla completa | no había botón | «← Pedidos» de 48 px, primero de la barra; sale del modo servicio y abre Ahora |
| «Agregar» desde una mesa del tablero | abría el salón de Tomar pedido (`ir=agregar` lo ignoraba) | abre la **carta de esa mesa** (`vista=carta`) |
| `volver=salon` | nadie lo leía y se borraba de la URL | Tomar pedido lo conserva y muestra «← Mesas» |
| Atrás con una hoja abierta (Mesas en el teléfono, «Para llevar», «Más») | salía de la pantalla | **cierra la hoja** y se queda |
| Entrar a Tomar pedido desde Ahora en la PC | no había entrada | «+ Nuevo pedido» con la tecla **N** (llega en 124 ms); oculto en el teléfono, donde está el «+» |
| Ctrl K «nuevo pedido» | el alias apuntaba a una clave que no existe | encuentra Tomar pedido |

Con las pestañas a la vista, Cocina no repite «← Pedidos»: solo aparece a pantalla completa. En el teléfono, con «← Mesas» delante, «Para llevar» se acorta a «Llevar» para que la fila quepa (se salía 27 px). `replaceState` de Tomar pedido conserva el estado de la entrada (el de Next y la marca de la hoja).

Hecho: P0-10 y la entrada de P0-11. «Nuevo pedido» lleva a Tomar pedido hasta que exista el modo POS de escritorio (bloque 5d). La tecla N no actúa mientras se escribe ni con una hoja abierta, y el botón solo aparece con el plan que trae Tomar pedido y el permiso `servicio`.

**Bloque 4 · estabilidad visual** (rama `fix/pedidos-estabilidad`, 2026-12-14). Medido en local con `next start`, con un pedido activo con incidencia. CLS de la carga, medido con `PerformanceObserver` 4 s después de abrir:

| Pantalla | 1440 antes → ahora | 1024 | 768 | 390 antes → ahora |
|---|---|---|---|---|
| Ahora | 0,0002 → **0,0001** | **0** | 0,0008 | 0 → **0** |
| Mesas | 0 → **0** | **0** | 0,0008 | 0 → **0** |
| Tomar pedido | 0,0017 → **0** | **0** | **0** | 0 → **0** |
| Cocina | **0,022 → 0** | **0** | **0** | 0 → **0** |
| Cocina en modo cocina guardado | 0,0287 → **0** | | | |

Lo que queda (0,0001–0,0008) es la barra lateral o la de abajo, que se completa al montar; no es de Pedidos.

| Qué | Antes | Ahora |
|---|---|---|
| Aviso de conexión | bloque «Actualización de respaldo» que desaparecía al conectar y movía el tablero 54 px | punto «En vivo» junto a la hora; «conectando» no muestra nada y el aviso sale solo pasados 10 s sin conexión |
| Reloj, edad y riel | vacíos en el HTML del servidor; aparecían al montar | salen con la hora del servidor |
| Forma compacta de Ahora, vista y cifra de Mesas, vista y ancho de Tomar pedido, modo cocina | se leían de localStorage después de pintar | cookies del aparato leídas en el servidor (`lib/preferencias-aparato*.ts`); la primera visita se deduce del navegador |
| Ancho de Tomar pedido guardado en otro tamaño de ventana | CLS **0,18** al abrir a 1024 px tras usarlo en el teléfono | se guarda como «ventana x módulo» y solo se usa con la misma ventana |
| Atajos de teclado y favoritos de Tomar pedido en la PC | aparecían al montar («Ctrl K» ensanchaba el buscador) | el servidor sabe si hay ratón y si la tecla es ⌘ o Ctrl |
| Esqueleto al cambiar de pantalla | 3 tarjetas genéricas; Cocina y Tomar pedido sin esqueleto | la forma real de cada una (`esqueleto-pedidos.tsx`), 93 ms después del toque |
| Columnas del tablero de Ahora | `@media (min-width: 1280px)` sobre la ventana | `@container pedidos (inline-size >= 960px)` sobre el ancho del tablero |
| Controles de menos de 44 px a 390 px con el dedo | Ahora 12, Mesas 10, Tomar pedido 8, Cocina 19 bajo 48 | **0** en las cuatro (48 px en Cocina) |
| Respuesta al presionar | 3 reglas `:active` en Tomar pedido | Tomar pedido y Mesas encogen un 3 % al presionar y quitan la espera del doble toque; las pestañas muestran una raya mientras abren |
| «Aceptar» de un programado | dos toques mandaban dos aceptaciones | bloqueado mientras se guarda, sin cambiar de ancho |

Los tamaños de dedo van solo con puntero táctil (`pointer: coarse`): con ratón el panel conserva su densidad. La comanda de Ahora no cambia de aspecto: «Anular» y los puntos del riel crecen con un área de toque invisible (`tap44`, `::after`).

Hecho: P0-5, P1-9 (esqueletos; el layout compartido queda para el bloque 5), P1-12, P1-13 («Anular» no pasa detrás de «⋯»: la comanda de Ahora no se toca; crece su área de toque) y P1-16 en el tablero de Ahora. Queda para el bloque 5c el modo sin barra lateral de Cocina en tableta y el `@container` del salón y de Cocina.

---

## 7. Decisiones que necesito de ti

1. **El «Deshacer» de 4 s (EH-09).** ¿Se mueve la comanda al instante y se envía ya (deshacer = acción inversa), o se mantiene el envío diferido pero sin bloquear la vista? Recomiendo enviar ya en PREP, READY y SERVED, y mantener la espera solo en DELIVERED y los cobros.
2. **Pestañas en Cocina.** Las quitaste al revertir `d277608f`. ¿Las vuelvo a poner fuera de pantalla completa, o basta con «← Pedidos»?
3. **Región de Render.** ¿Confirmas en el panel de Render dónde está el servicio?
4. **Modo POS.** ¿Para qué planes? Hoy Básico, En línea y Estándar no tienen toma de pedido por personal (`lib/plans.ts:99,132,154`). ¿Cobrar en mostrador antes de enviar a cocina? Choca con tu regla «entregar ≠ cobrar».
5. **Colores.** La maqueta mantiene los colores del panel. Me pediste ignorar `leogin-diseno`, pero el 12-dic rechazaste una paleta propia para Pedidos. ¿Mantengo el panel o quieres que proponga otra paleta?

**Lo que decidiste (2026-12-12):**
- Se empieza por el bloque 1 (rendimiento).
- **La comanda de Ahora se queda como está**, en diseño y en funcionamiento: columnas Nuevos · En cocina · Listos, tarjeta, botón de etapa, «⋯» y «Deshacer». La lámina 1 de la maqueta no se aplica a la tarjeta; el bloque 5a se replantea antes de tocarla.
- «Deshacer» conserva su regla (EH-09: deshecho, no salió nada), pero ya no bloquea: la comanda pasa a su columna al instante con el botón puesto y el servidor se entera a los 4 s. Así un «Deshacer» nunca deja una comanda impresa, un WhatsApp o una factura sin vuelta.

**Segunda ronda (2026-12-13):** pediste aplicar lo recomendado en lo pendiente.
- **Colores (5):** se quedan los del panel. El fondo blanco te gusta, y el coral o naranja («Más», los botones de acción) es el distintivo de Leogin. Cambiar la paleta aquí obligaría a cambiar todo Leogin. No se propone otra.
- **Región (3):** Render ya está en **Virginia**, junto a Supabase. P0-4 no aplica. Los ≈ 65 ms medidos entre `/api/health/deep` y `/api/health` salen de otra parte (más de una consulta, o la conexión en frío) y hay que volver a medirlos después de desplegar.
- **Pestañas en Cocina (2), lo recomendado:** las pestañas Ahora · Mesas · Cocina vuelven fuera de pantalla completa, y en pantalla completa queda «← Pedidos» de 48 px. Va en el bloque 3.
- **Modo POS (4), lo recomendado:** en los mismos planes que ya traen Tomar pedido (`hasWaiterPanel`). Cobrar antes de enviar a cocina es opcional y solo en «Para llevar», con el cobro que ya existe (`cobrarPedidoParaLlevar`). Cobrar no cierra ni entrega el pedido, así que no choca con «entregar ≠ cobrar». Va en el bloque 5d, con maqueta antes.
