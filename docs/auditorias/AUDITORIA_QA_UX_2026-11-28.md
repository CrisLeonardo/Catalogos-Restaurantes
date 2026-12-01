# Auditoría QA/UX del 28 de noviembre de 2026 — registro de correcciones

Fuente: backlog «Leogin (distleogin.com) — Auditoría QA/UX completa y lista de correcciones», hecho sobre producción el 28-nov con la cuenta demo. Rama `fix/auditoria-qa-2026-11-28`, **sin migraciones**.

Estado de cada punto: **Hecho** (cambio en código), **Verificado** (ya funcionaba; se documenta), **Pendiente** (no se hizo en esta rama, con el motivo) o **Decisión** (necesita al dueño). Las decisiones de negocio de la §6 no se tocaron.

## Qué tiene que hacer Leonardo fuera del código

| Qué | Para | Dónde |
|---|---|---|
| `NEXT_PUBLIC_CONTACT_EMAIL` (correo de dominio) y `NEXT_PUBLIC_CONTACT_WHATSAPP` (solo dígitos, con 502, **sin «+»**; configurado el 29-nov) | P0-06: con número, la cabecera del sitio muestra el botón de WhatsApp y todo «Escríbenos» abre WhatsApp | Render → variables de entorno |
| **Decidido el 29-nov: Resend** (pendiente de configurar). `AUTH_RECOVERY_VIA_SUPABASE` queda apagada: el correo propio de Supabase solo entrega al equipo. Mientras, «Olvidé mi contraseña» sigue con el contacto humano. Opción descartada por ahora: elegir **una** vía de correo para recuperar la contraseña: `RESEND_API_KEY` + dominio verificado, **o** `AUTH_RECOVERY_VIA_SUPABASE=1` con SMTP propio en Supabase, la plantilla `plataforma/supabase/templates/recovery.html` en «Reset password» y `https://distleogin.com/admin/auth/recuperar` en Redirect URLs | P0-03 | Render + panel de Supabase |
| `LEOGIN_HUB_DOMAIN` ya configurado → ahora también entra en la CSP | SEC-01 | — |
| Proveedor de cobro de la suscripción (hoy transferencia con comprobante; textos marcados `TODO(leonardo)`) | P0-05, PLAN-03 | `components/admin/cambiar-plan.tsx`, `app/planes/page.tsx` |

## P0

| ID | Estado | Qué se hizo |
|---|---|---|
| P0-01 | Hecho | Tocar una pestaña solo cambia la vista. Cada manera se guarda con la barra «Guardar / Descartar»; «Por zonas» no se guarda sin zonas (cliente y servidor); pasar a «A cualquier dirección» pide confirmación. Prueba e2e. |
| P0-02 | Hecho | La confirmación ya no abre WhatsApp. Queda «¿Dudas? Escríbele al restaurante»; mandar el pedido por WhatsApp es una opción de Ajustes › Pedidos, apagada por omisión. |
| P0-03 | Hecho | El flujo por correo existía con Resend; se agregó la vía de Supabase Auth (`AUTH_RECOVERY_VIA_SUPABASE=1`). Comprobado en local con Mailpit: el enlace llega, el canje lleva a «nueva contraseña» y la respuesta es idéntica exista o no el correo. Falta configurar producción (tabla de arriba). |
| P0-04 | Hecho | Una mesa libre con llamada cuenta como alarma en Mesas (antes «Te necesitan 0») y la tarjeta flotante dice si piden la cuenta o necesitan algo. El cliente ve «Avisamos al mesero» y «Ya viene» solo al atenderla. Cerrar o soltar la mesa resuelve sus llamadas. Prueba e2e. |
| P0-05 | Hecho | La confirmación de un plan de pago dice mensualidad, primer cobro («hoy» si es hoy) y cómo se paga; las tarjetas terminan en «Elegir este plan»; nueva sección Mi cuenta › Pagos; se quitó «sin comprobar». Pruebas unitaria y e2e. |
| P0-06 | Hecho | `lib/contacto.ts` es la única fuente del correo y el WhatsApp; el correo personal queda solo ahí como respaldo `TODO(leonardo)`. Botón de WhatsApp en la cabecera cuando hay número. |
| P0-07 | Hecho | `impresionCopy()` / `primerPlanConImpresion()` desde `PLANS`: landing, FAQ, demo y /descargas dicen «desde Estándar». |
| P0-08 | Hecho | `configAsistidaCopy()` desde la tarifa vigente: «Te ayudamos a configurarlo sin costo». |

## P1

### Checkout y carta

| ID | Estado | Nota |
|---|---|---|
| CHK-01 | Hecho | Baja al primer campo con error y lo enfoca. |
| CHK-02 | Hecho | Borrador por restaurante (`lib/checkout-borrador.ts`), caduca en un día, nunca en kiosko. |
| CHK-03 | Hecho | «Exacto» y dos billetes redondos; `<label>` real. |
| CHK-04 | Hecho | `mensajeDeValidacion()` traduce los errores de Zod; prueba unitaria. |
| CHK-05 | Hecho | El aviso usa el nombre de la carta. |
| CHK-06 | Hecho en parte | Tiempo estimado por tipo en Ajustes › Pedidos (0 = no se dice, respeta la decisión del 9-nov). «Recoger a las…» **no** se reintrodujo: los encargos se quitaron a propósito en la migración 153. |
| CHK-07 | Hecho | La encuesta sale en el seguimiento al entregar. |
| CHK-08 | Hecho | Motivo específico del cupón (`diagnosticarCupon`). |
| CHK-09 | Hecho | «#118» en confirmación y seguimiento. |
| CHK-10 | Hecho | «…cuando lo acepte y pase a cocina». |
| CHK-11 | Hecho | Promoción de puntos solo con premios activos; «doble» solo una vez por teléfono. |
| MENU-01 | Hecho | Píldoras de categoría pegajosas. El resaltado por scroll ya existía en el modo «secciones»; en el modo filtro no aplica. |
| MENU-02 | Hecho en parte | La cabecera dice los tiempos estimados si el dueño los puso. «Abierto ahora» sigue callado por la decisión CV-13; envío y mínimo no se muestran porque la tarifa depende de la zona. |
| MENU-03 | Hecho | «desde Q10» cuando hay opciones con recargo. |
| MENU-04 | Hecho | Nota para cocina por platillo (140 letras); el servidor y la comanda ya la soportaban. |
| MENU-05 | Verificado, sin cambio | «Alérgenos sin indicar» se mantiene por la decisión M08: callar se lee como «no contiene». |
| MENU-06 | Hecho | «Quitaste X · Deshacer» 4 s. |
| MENU-07 | Hecho en parte | Un pedido de mesa por QR no entra a cocina ni se confirma solo hasta que alguien lo acepta. El QR con token rotativo obligaría a reimprimir los QR: se propone no hacerlo (decisión del dueño, maqueta del 29-nov). |
| MENU-08 | Decisión | Mover el QR de mesa al subdominio toca el arreglo de PWA del 2026-07-29; se propone hacerlo junto con ROUTE-01 (maqueta del 29-nov, «Decisiones»). |
| MENU-09 | Hecho | «Puntos». |
| DEMO-01 | Hecho (29-nov) | Bloque 5b de `seed_demo_rincon502.sql`, idempotente: pizzas con «Tamaño» (sin «(mediana)»), término y extras en tres hamburguesas y «Combo Rincón» con bebida a elegir. Probado dos veces en local. **Falta correrlo en producción** (solo ese bloque o el script completo). |

### Pedidos, cocina, mesero, caja

| ID | Estado | Nota |
|---|---|---|
| KDS-01 | Hecho | Solo se avisa la anulación de lo que se aceptó. |
| KDS-02 | Hecho | Las canceladas confirmadas salen del tablero, lo vivo va primero y «Confirmar todas». |
| MES-01 | Hecho | «Listo para llevar» en chip, plano y paleta. |
| MES-02 | Hecho | «2 partes de Q35.00» en vivo. |
| MES-03 | Hecho (29-nov) | Maqueta aprobada. Servir varios de un toque lo trae «Servir todo» de la auditoría de error humano (PR #202, EH); el «Servir los N listos» de esta rama se quitó al integrarla para no tener dos botones. Interruptor «Paso de limpieza» en Ajustes › Salón: apagado, la mesa pagada y entregada se libera de un toque («Liberar mesa»). Encendido en los que ya existen; los nuevos nacen apagado. Sin migración. Comprobado en local con las mesas 7 y 9. |
| MES-04 | Hecho | «Cerrar panel». |
| MES-05 | Hecho | «Sin pedido todavía». |
| MES-06 | Hecho (29-nov) | Se perdían: el botón iba a pedir sin sentar. Ahora sienta con las personas y el mesero elegidos y luego abre la toma del pedido. Comprobado en local («Sentada · 2 pers»). |
| PED-01 | Hecho | En PC: Por enviar → En cocina → Listos. |
| PED-02 | Hecho (29-nov) | «Enviar los N a cocina» y, por debajo de 1024 px, un renglón por pedido con su acción principal; se abre al tocarlo y lo que necesita atención no se pliega. El espacio del «+» pasó al final de la pantalla. Comprobado en local a 390 px. |
| PED-03 | Hecho | El título vuelve aunque otro aviso lo leyera parpadeando. |
| PED-04 | Verificado | La «×» abre el diálogo de anulación con motivo: no borra por error. |
| CAJA-01 | Hecho | La hoja de cobro avisa si no hay turno y deja abrirlo con su fondo. |
| ROUTE-01 | Decisión | Unificar `/admin/*` bajo `/panel/{slug}` es una mudanza de unas 80 rutas con su propio plan y PR; se pide decisión (maqueta del 29-nov). |
| LOG-01 | Hecho | Frases para las acciones de cocina. |

### Alta, menú, ajustes, suscripción

| ID | Estado | Nota |
|---|---|---|
| ONB-01 | Hecho (29-nov) | Renglón «Abres» en el resumen final del alta (lunes a sábado, 11:00 a 21:00, con «Cambiar»); se guarda en `restaurants.hours`. Básico no lo lleva. Comprobado en local creando un restaurante. |
| ONB-02 | Hecho | Todos los platillos se revisan juntos y se avisa si se quitó un signo. |
| ONB-03 | Hecho | Error bajo el campo. |
| ONB-04 | Hecho | Guía de Básico sin «probar un pedido». |
| CAT-01 | Verificado + Hecho | Borrar ya existía (pide a dónde pasan los platillos); la ayuda de flechas se oculta con una categoría. |
| CAT-02 | Hecho | Un solo ícono al editar. |
| AGOT-01 | Hecho | Agotar optimista; avisos por encima de la barra. |
| SUSC-01 | Hecho | «Lo que ganas al subir a …» con hasta cinco beneficios. |
| FIN-01 | Decisión | Qué de Finanzas es gratis o de pago es la §6.3; no se cambió lógica. |
| ENTREGA-01 | Hecho (29-nov) | Hasta cuatro tramos en «Por distancia» (`deliveryFeeTiers`, `lib/envio-por-distancia.ts`); el servidor cobra con la distancia de `check_delivery_coverage` y el checkout lo enseña bajo el mapa. Sin migración. Guardado comprobado en local; el cobro de un pedido real a domicilio queda para la prueba en producción. |
| CUP-01 | Hecho | Vencido > Agotado > Pausado > Programado > Activo. |
| PWA-01 | Hecho | Tarjeta sin fondo, después de la primera acción. |

### Web pública

| ID | Estado | Nota |
|---|---|---|
| LAND-01 | Hecho | Prueba de 14 días bajo los botones. |
| LAND-02 | Decisión | La sección ya existe: sale sola en la portada al guardar testimonios desde el Super (WEB-02). Faltan los tres pilotos reales, con permiso. |
| LAND-03 | Hecho | Cada tarjeta dice a dónde lleva. |
| LAND-04 | Hecho | Enlace a crear cuenta, ojo y ayuda del equipo plegada. |
| LAND-05 | Hecho | Errores juntos y bajo cada campo. |
| PLAN-01 | Hecho (29-nov) | Se conserva la tarjeta única aprobada el 18-nov; cada renglón lleva al alta con su plan y el botón dice «Iniciar prueba de <plan>». En PC la comparativa llega abierta con nombre y precio fijos al bajar. «El más elegido» no se puso: falta el dato real. |
| PLAN-02 | Hecho | «Lo que solo trae Premium». |
| PLAN-03 | Hecho | «¿Cómo pago mi plan?»; el pago anual es la §6.4. |
| DESK-01 | Hecho | «Leogin Escritorio». |

### Seguridad, rendimiento y técnica

| ID | Estado | Nota |
|---|---|---|
| SEC-01 | Hecho | `poweredByHeader: false`. `localhost` se queda (http/ws) porque es el hub en la misma PC; se agregó `*.LEOGIN_HUB_DOMAIN`, que la CSP bloqueaba. |
| SEC-02 | Hecho | `/api/qr` solo para dominios de Leogin (`lib/qr-permitido.ts`, con prueba). |
| SEC-03 | Verificado + prueba | `computeTotals` toma la tarifa de la zona o del tema; nunca la del cliente. Prueba e2e con zona de Q15. |
| SEC-04 | Hecho (29-nov) | `tests/e2e/pedidos.spec.ts` prueba con el JWT de A que no lee, cambia, borra ni inserta productos, clientes ni caja de B, con un control de que A sí ve lo suyo. Verde en local. |
| SEC-05 | Verificado | Llave por IP (30/min) y por teléfono (6/min), `lib/limite-pedidos.ts`. |
| SEC-06 | Hecho | El dueño activa la verificación en dos pasos desde Mi cuenta › Seguridad. |
| SEC-07 | Verificado + Hecho | Bloqueo de 5 min tras 5 intentos ya existía; ahora queda en la bitácora. |
| PERF-01 | Hecho | Con Realtime vivo, pedidos y cocina refrescan cada 2 min en vez de 25 s, y nunca con la pestaña oculta. |
| PERF-02 | Hecho en parte (29-nov) | La portada bajaba la carta entera con Supabase y Realtime (~110 KB de 875 KB medidos en producción): ahora la carta, la demo y «la carta no cargó» van por `islas-de-la-raiz`. Lo demás es React y Next; la meta de <300 KB decodificados no se alcanza sin quitar React. |
| PERF-03 | Verificado | Los datos de la carta ya van en `unstable_cache` con `revalidateTag(menu:<id>)` al editar (`lib/db/menu.ts`). La página sigue siendo dinámica (mesa, sesión, pausa); hacerla estática es otro cambio. |
| TECH-01 | Hecho | Horas formateadas con zona fija (en Render el servidor corre en UTC). |
| A11Y-01 | Hecho (29-nov) | Puestos de Personal, pines de los mapas y efectivo del checkout. `tests/e2e/accesibilidad.spec.ts` corre axe en el CI (portada, /planes, carta, checkout y Pedidos); encontró y se corrigió el contraste de las pestañas bloqueadas por plan. |

## P2

| ID | Estado |
|---|---|
| UI-02, UI-03 | Hecho: ícono propio por pantalla. |
| UI-04 | Hecho: «Agotado» en la insignia, cuándo vuelve bajo el precio. |
| UI-05 | Hecho: lema en dos líneas. |
| UI-07 | Hecho: sin la «x» nativa. |
| UI-13 | Hecho: 14 px en tinta de texto. |
| UI-14 | Hecho: 44 px. |
| UI-16 | Hecho: «Crear restaurante». |
| UI-17 | Hecho: «Ilimitados». |
| UI-01 | Hecho (29-nov): el precio del platillo se escribe con punto (antes `type=number` lo pintaba «10,00»); /planes sin monoespaciada. El panel sigue con su cifra monoespaciada y la carta con «Q52» (CV-18). |
| UI-06 | Hecho (29-nov): fondo sólido con el tono de la marca y el ícono mientras carga la foto, en la tarjeta y en el detalle. |
| UI-08 | Hecho (29-nov): «Favorito» solo en los tres primeros platillos (`limitarFavoritos`) y leyenda de los íconos de dieta al final de la carta. |
| UI-09 | Hecho (29-nov): doce íconos de comida que elige el nombre del platillo o de su categoría; también en el formulario del platillo. |
| UI-10 | Hecho (29-nov): la ficha de Personal mide las barras pegadas antes de desplazarse. |
| UI-11 | Hecho (29-nov): en el teléfono el paso de navegación del tour señala «Más». No se vio el tour en local (en desarrollo no arranca con la guía de primeros pasos a la vista); se comprobó el objetivo. |
| UI-12 | Hecho (29-nov): el botón de reproducir va abajo, junto a la etiqueta. |
| UI-15 | Hecho (29-nov): en PC el plan va bajo la descripción y el destino al pie, alineado en las tres. |
| UI-18 | Hecho (29-nov): la columna derecha de la demo de mesas tiene «Abrir la Mesa 4». |
| UI-19 | Hecho (29-nov): el aviso se reiniciaba con cada render; ahora se cierra a los 2 s. |

## Pruebas

- Unitarias nuevas: mensajes de validación, nombre en el aviso de precio, cupones, mesa libre con llamada, bitácora de cocina, `qrPermitido`, «sin comprobar». `vitest` completo en verde; `eslint` sin errores.
- E2E nuevas en `tests/e2e/auditoria-qa-28nov.spec.ts` (P0-01, P0-04, P0-05, SEC-03). No se corrieron en local porque falta el navegador de esta versión de Playwright; corren en el CI.
- Comprobado en pantalla: zona de entrega (pestañas, «Descartar», resumen en Ajustes), llamada al mesero entre carta y Mesas, carta móvil con categorías pegajosas, portada y confirmación de cambio de plan.

## Segunda pasada (29-nov, rama `fix/pendientes-qa-2026-11-28`)

- Maqueta de lo que cambia pantallas: [`MAQUETA_PENDIENTES_QA_2026-11-29.html`](../diseno/MAQUETA_PENDIENTES_QA_2026-11-29.html) (ONB-01, MES-03, PED-02 compacto, ENTREGA-01, PLAN-01), **aprobada por el dueño el 29-nov** y construida. Sus decisiones: horario lunes a sábado 11:00–21:00; paso de limpieza encendido en los existentes y apagado en los nuevos; sin «El más elegido» hasta tener datos. Siguen abiertas FIN-01, LAND-02, ROUTE-01, MENU-07 y MENU-08.
- Resend (P0-03) se dejó fuera a pedido del dueño.
- Comprobado en pantalla en local (390 y 1280 px): portada (video y tarjetas), demo de mesas a 1024 px, ficha de Personal, carta con fotos cargando, Mesas con personas, tour en el teléfono, /planes, alta con horario, Pedidos compactos, «Liberar mesa» y tramos de envío.
- Pruebas: unitarias de íconos y favoritos; E2E de aislamiento (SEC-04) y axe (A11Y-01) verdes en local con el Chromium instalado; `tsc` y `eslint` sin errores.
