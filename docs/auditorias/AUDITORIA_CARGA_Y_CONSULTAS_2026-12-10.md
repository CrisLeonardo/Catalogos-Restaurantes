# Carga de la carta y del panel · 10 de diciembre de 2026

## Método y punto de partida

Base: `origin/main` en `8c610950`. Navegación de lectura en producción con
Edge sin interfaz, ventana de 390 × 844, sin limitar CPU ni red. Sesión de
personal solo para abrir Hoy, Pedidos y Catálogo. No se enviaron pedidos,
cobros ni cambios de configuración. Las credenciales y capturas de producción
quedan fuera del repositorio.

Son muestras pequeñas de esta computadora y esta conexión, con caché del
navegador habilitada. «Primera» y «repetida» describen la visita en el contexto
de prueba; no garantizan que las cachés del servidor o de la CDN estuvieran
frías. TTFB es el tiempo desde el inicio de la navegación hasta el primer byte;
FCP, hasta el primer contenido pintado. No son tiempos de completar una acción.

| Superficie | Muestra | TTFB | FCP |
|---|---|---:|---:|
| Carta de Rincón 502 | Primera | 1,602 ms | 2,380 ms |
| Carta de Rincón 502 | Repetida | 1,273 ms | 1,432 ms |
| Portada comercial | Primera | 237 ms | 1,132 ms |
| Portada comercial | Repetida | 202 ms | 396 ms |
| Hoy | Sesión iniciada | 456 ms | 708 ms |
| Pedidos | Sesión iniciada | 462 ms | 748 ms |
| Catálogo del panel | Sesión iniciada | 469 ms | 680 ms |

La carta tuvo la espera inicial mayor en estas muestras. Cuatro imágenes
de producto tardaron entre 853 y 963 ms en su primera descarga. El navegador
no registró errores de JavaScript. Esto localiza esperas, pero por sí solo
no atribuye todos esos milisegundos a una consulta o a la infraestructura.

## Esperas corregidas en el código

1. **Carta y metadatos:** `getMenuDataCached` y `getMasPedidosSemanaCached`
   comparten resultado/promesa dentro del render mediante `React.cache`,
   además de mantener la caché persistente existente. La página y la tarjeta
   para compartir pueden solicitar los mismos datos simultáneamente.
2. **Restaurante y tema públicos:** la lectura al faltar la entrada de caché
   pasa de dos peticiones sucesivas a una relación de PostgREST. El control
   del estado público sigue leyéndose en vivo antes de usar la fila cacheada;
   se conservan la suspensión manual y la carta sin pedidos por impago.
3. **Extras de la carta:** puntos, cupones, zonas y conexión con la PC local
   comienzan al conocer el restaurante, junto con los platillos. Antes
   esperaban a que terminara la carta. Se conservan los valores de respaldo
   ante fallos y el mensaje cuando la lectura de platillos falla.
4. **Campo de cupón:** configuración y cupones vigentes en una petición,
   frente a dos sucesivas. Fechas y restaurante se filtran en SQL; los usos,
   el plan, los pedidos habilitados y el módulo se siguen comprobando.
   No se cambia la validación del descuento al confirmar un pedido.
5. **Armazón del panel:** aparato, precios y membresías se esperan juntos
   después del control de acceso. Antes la consulta del aparato esperaba a
   los precios y las membresías.
6. **Pedidos:** reutiliza el restaurante y tema ya leídos por el contexto de
   esta petición, evitando dos consultas por carga/refresco en el recorrido
   normal. La impresora se lee junto con pedidos, estadísticas y repartidores.
   El pase de soporte resuelve su propio restaurante; se conserva un respaldo
   de lectura si el contexto no pudo obtenerlo.
7. **Catálogo:** reutiliza la fila del restaurante de esta petición cuando
   coincide su identificador, evitando una consulta. Soporte conserva el
   respaldo anterior.

No se agregan cachés entre usuarios a datos privados, no se amplían los TTL
ni se modifican RLS, sesiones, precios, cálculos o el diseño. Son reducciones
de peticiones y de dependencias de espera comprobables en el código; aún
no equivalen a una reducción porcentual medida en producción.

## Validación

- Relaciones nuevas ejecutadas contra Supabase local: tema y cupones sin
  errores de PostgREST; la consulta de cupones encontró siete filas vigentes
  por fecha en el restaurante local de prueba.
- Pruebas de cupones: acceso por plan/módulo, vigencia, usos agotados,
  combinación con otro cupón válido y ausencia/error de restaurante.
- Pruebas de restaurante: relación como objeto o lista, tema ausente,
  suspensión manual, impago y fila no encontrada.
- Suite completa: **2,214 pasan, una omitida**, 180 archivos. Se ejecutó con
  `npm test -- --maxWorkers=2`; el intento sin límite junto al build saturó
  la memoria del equipo y se detuvo. Sus fallos por tiempo no se usaron como
  diagnóstico del producto.
- `npm run typecheck` y build de producción correctos. Para limitar los
  procesos del segundo build local se usó `CIRCLE_NODE_TOTAL=2`.
- ESLint sin errores; tres avisos previos en `intro-html.ts` de ambas
  introducciones y en el efecto de `checkout-form.tsx`.
- `node scripts/audit-dependencias.mjs`: sin avisos altos ni críticos fuera
  de las excepciones que ya documenta el repositorio.
- Navegación y revisión de la carta, Pedidos y Catálogo con el build local:
  390 y 1280 px; panel claro y oscuro, sin desbordamiento horizontal. En la
  carta se filtró Hamburguesas, se abrió Rincón Clásica, se eligió término,
  se agregó al carrito y se abrió el checkout. Cupón y zonas de entrega
  presentes, total Q52, cero errores de JavaScript; no se confirmó el pedido.
  No comparar tiempos de localhost con producción: tienen redes, cachés,
  recursos y cantidad de productos diferentes.

## Pendientes para cerrar la mejora en producción

- Fusionar y desplegar solo cuando lo autorice el dueño y el CI esté en verde;
  repetir las mismas navegaciones y ampliar la muestra para mediana y p95.
- Medir LCP e interacción en teléfono físico y red móvil, con y sin caché;
  separar latencia de consultas y de imágenes antes de decidir otra mejora.
- Medir carga concurrente y acciones de enviar, cobrar e imprimir en un
  entorno de prueba con dispositivos reales. Esta revisión no las ejecutó.
- Realtime por restaurante sigue pendiente: en un ensayo local se suscribieron
  canales generales y filtrados, pero ninguno recibió los INSERT/UPDATE de
  prueba. Se limpiaron las filas. El resultado es inconcluso, por lo que no se
  cambiaron las suscripciones de Caja o Servicio.
- La mejora del heartbeat de impresión está separada en el
  [PR #272](https://github.com/CrisLeonardo/Catalogos-Restaurantes/pull/272).
  Este trabajo no la duplica ni la despliega.

No se afirma que todo Leogin sea instantáneo: esta rama corrige esperas
concretas y deja una referencia para medir su efecto después del despliegue.
