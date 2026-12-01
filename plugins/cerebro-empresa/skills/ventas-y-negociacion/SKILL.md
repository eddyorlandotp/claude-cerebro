---
name: ventas-y-negociacion
description: Vender y negociar en un negocio chico - conversación de diagnóstico, objeciones, cotización con 3 opciones, seguimiento sin perseguir y negociar precio con clientes y proveedores sin regalar margen. Usa con vender, cerrar venta, cotizar, objeción, está caro, negociar, descuento, proveedor.
disable-model-invocation: true
arana: suspendida
---

# Ventas y negociación

Lo que corrige: Claude ofrece descuento al primer "está caro", responde objeciones con "sí, pero…", manda
cotizaciones sin saber qué le duele al cliente y negocia con proveedores aceptando la primera cifra. Para el tono
y las plantillas de mensajes: `comunicacion-profesional` (sin emojis).

## Antes de cotizar: entender (conversación de diagnóstico)

- El cliente habla más que tú (que tú hables menos de un tercio).
- Llega al problema concreto y a cuánto le cuesta: dinero, tiempo, riesgo. "Necesito 500 termos para un evento el
  15" vale más que "quiero termos".
- Califica con 4 preguntas (1–3 cada una): ¿qué le duele?, ¿quién decide?, ¿qué pasa si no lo resuelve?, ¿para
  cuándo? Con 8 o más, vale la pena; con menos de 6, no persigas.
- No empieces por el presupuesto; si pregunta precio de entrada: "Depende de cantidad y fecha; ¿cuántas piezas y
  para cuándo?".
- Anota sus palabras exactas. Manda un resumen en menos de 2 horas con lo acordado y el siguiente paso con fecha.
  Nunca cierres una conversación sin siguiente paso.

## Cotización: 3 opciones

- Empieza recordando su problema y lo que le cuesta; luego las opciones.
- Tres niveles: básico (~40–50% del completo), recomendado (~60–70%) y completo. Nombra cada uno por lo que logra.
- Siempre: precio unitario y total, si incluye IVA, tiempo de entrega, forma de pago y vigencia.
- Si piden menos precio, quita alcance (cantidad, extras, tiempos) antes que bajar el precio.
- Seguimiento: día 1 (¿llegó bien?), día 3 (dato útil), día 7 (pregunta concreta), día 14 (cierre amable: "¿lo
  dejamos para otro momento?"). Sin perseguir más.

## Objeciones: pedir información, no pelear

Método: reconoce → aclara con **una** pregunta → responde → confirma.
- "Está caro" → "¿Caro comparado con qué?" Luego compara contra el costo del problema o la alternativa real. Una
  objeción de precio es señal de interés.
- "Déjame pensarlo" → "Claro. ¿Qué te falta para decidir: precio, fecha o algo del producto?"
- "Mándame información" → "Con gusto. ¿Qué es lo que más te importa revisar?" (así mandas lo correcto).
- Nunca "sí, pero"; después de responder, calla. Nunca prometas algo que el producto no hace.
- Si la misma objeción sale en más de la mitad de las ventas, el problema es el precio o el posicionamiento, no la
  forma de contestar (ver `plan-de-marketing`).

## Negociar (con clientes y con proveedores)

Antes de sentarte, escribe: tu mínimo (el punto donde te levantas), qué puedes ceder en orden y qué pides a cambio.
Eso no se le dice a la otra parte ni se escribe en mensajes.

- Confirma que de verdad rechazó el precio antes de bajarlo. Pide su número primero.
- Antes de bajar precio, reacomoda: plazo de pago, entregas parciales, cantidad, alcance.
- **Toda concesión a cambio de algo** (más volumen, pago anticipado, contrato más largo) y cada vez más chica
  (7% → 3% → 1%). Una concesión por mensaje.
- Después de hacer tu oferta, silencio. No reacciones a los gestos de sorpresa. Plazos solo si son reales.
- Lo que se agrega después del acuerdo es precio nuevo. Todo acuerdo verbal se confirma por escrito en menos de
  24 horas.
- Con proveedores (China u otros): compara con cotizaciones reales sin inventar; ofrece algo a cambio; confirma
  especificación, precio, Incoterm, tiempos y pago en un resumen antes de pagar. Plantillas en inglés en
  `comunicacion-profesional/references/plantillas.md`.

## Qué NO hacer

- No mandar ni aceptar nada en nombre del usuario: Claude prepara la cotización, el mensaje o la estrategia; el
  usuario envía y decide.
- No inventar casos de éxito, testimonios ni "precio especial por hoy" falso.
- No descuentos mayores a 15–20% sin que el usuario lo decida explícitamente.

## Fuentes (verificado dic 2026)

- Diagnóstico, objeciones, cotización en 3 opciones, seguimiento y negociación: adaptado de TheCraigHewitt/skills
  (`sales/discovery-call`, `objection-handling`, `proposal-pricing`, `negotiation`; MIT), quitando lo de ventas
  corporativas y SaaS. Cifras de seguimiento y porcentajes son práctica común, no datos medidos.
