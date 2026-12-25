# Pagos: cómo cobra Leogin sus mensualidades

> Vigente desde el 2026-12-23 (migración 224). Antes este documento era el plan; ahora describe lo que hay.

El dueño entra a **Mi suscripción** (o a **Mi cuenta › Pagos** si está en pausa) y tiene dos caminos:

| Camino | Quién confirma | Qué cuesta |
|---|---|---|
| **Pagar** en la página de [Recurrente](https://recurrente.com), con tarjeta o transferencia | Se confirma solo | Tarjeta: 4.5% + Q2 por pago con cuenta comercial (5.25% + Q2 con cuenta personal). Transferencia: sin comisión. Tarifas vistas el 2026-12-23 |
| **Transferir directo a la cuenta de Leogin** con su código y subir el comprobante | El Super Admin, en Cobros › Por revisar | Nada |

Leogin absorbe la comisión: el dueño paga lo mismo por cualquiera de los dos. No hay cuotas ni cobro automático: cada mes lo paga el dueño con un toque. El número de tarjeta se escribe en la página de Recurrente y nunca pasa por Leogin.

## Encenderlo

1. Aplicar la migración `224_pago_en_linea.sql`.
2. En Recurrente, **Configuración › Desarrolladores y API**: copiar la llave secreta (`sk_live_…`).
3. Ahí mismo, **Webhooks**: agregar `https://distleogin.com/api/recurrente/webhook` con los eventos `intent.succeeded`, `intent.pending` e `intent.failed`, y copiar su secreto (`whsec_…`).
4. En Render, **Environment**: `RECURRENTE_SECRET_KEY` y `RECURRENTE_WEBHOOK_SECRET`. Nunca en la base, en el repositorio ni en un chat.
5. En **Super › Ajustes › Cómo te pagan**, «Cobro en línea con Recurrente» debe decir **Conectado**.
6. Hacer un pago real pequeño y ver que el cobro aparece como pagado.

Para apagarlo basta con quitar `RECURRENTE_SECRET_KEY`: el botón desaparece y queda la transferencia directa. Los textos de la web, los correos y la suscripción cambian solos según esté o no la llave. Si hay pagos en camino, conviene esperar a que terminen: sin la llave no se pueden confirmar.

**Cuenta sin verificar.** Recurrente limita a Q500 en total lo que cobra una cuenta sin verificar. Al pasarse no deja abrir más pagos; Leogin le avisa al Super Admin y el dueño ve que puede transferir directo.

## Cómo funciona

```
Dueño toca «Pagar» ─► pagos_en_linea (uno en curso por restaurante) ─► página de Recurrente
                                                                              │
     aviso firmado /api/recurrente/webhook ─┐                                 │ paga
     el dueño regresa (?pago=<id>)         ─┼─► se le pregunta a Recurrente ◄─┘
     repaso de cada hora (salud-clientes)  ─┘            │
                                                         ▼
                        leogin_confirmar_pago_en_linea ─► cobros pagados y restaurante reactivado
```

- **Nunca se cree en el aviso.** Solo dice qué pago mirar; si está pagado y por cuánto se le pregunta a Recurrente.
- **Una sola vez.** Los tres caminos pueden llegar juntos: Postgres lo registra una vez, con candado.
- **Sin cobro doble.** Hay una página en curso por restaurante. Si cambia lo que debe, la vieja se cierra. Con un comprobante en revisión no se abre ninguna.
- **Llave de prueba.** `sk_test_…` solo vale en `localhost`. En producción es como no tenerla, porque cualquiera saldaría su mensualidad con la tarjeta de prueba.

| Estado (`pagos_en_linea.status`) | Qué significa |
|---|---|
| `ABIERTO` | Tiene su página de pago |
| `EN_CAMINO` | Ya pagó y falta que el banco lo acredite |
| `PAGADO` | Confirmado, con sus cobros marcados |
| `POR_REVISAR` | El dinero entró, pero no cuadra con lo pendiente |
| `VENCIDO` | La página caducó o se cambió por otra |

## Lo que se hace a mano

- **Pago por revisar.** Aparece en Super › Cobros › Por revisar con el número para buscarlo en Recurrente, y llega un aviso al teléfono. Se devuelve allá y se toca «Ya lo resolví», que no mueve dinero.
- **Reembolsos y contracargos.** Se atienden en Recurrente. Si hay que volver a cobrar, se crea el cobro desde la ficha del restaurante.

## Dónde está

| Qué | Archivo |
|---|---|
| Cliente de la API y firma del aviso | `src/lib/recurrente/` |
| Abrir el pago y ver cómo va | `src/lib/actions/pago-en-linea.ts` |
| Confirmar y repasar | `src/lib/db/pagos-en-linea.ts` |
| Aviso de Recurrente | `src/app/api/recurrente/webhook/route.ts` |
| Pruebas contra Postgres | `tests/integration/pago-en-linea.test.ts` |

Para ensayar sin internet, `RECURRENTE_API_URL` apunta a un servidor local que imite la API; solo se lee en `localhost`.

## Las llaves de API de Leogin son otra cosa

`api_keys` (migración 051) es para que un tercero use la API de Leogin. Se emiten desde Super › Ajustes › Llaves para conectar, se guardan con hash y se verifican con `verifyApiKey()`. Las de Recurrente van en variables de entorno.
