---
name: comunicacion-profesional
description: Escribir mensajes de negocio a clientes, proveedores y socios (WhatsApp, correo, chat de Amazon, cotizaciones, quejas, cobranza, inglés de negocios con proveedores chinos) - tono profesional, claro y sin emojis. Usa con mensaje a cliente, correo, responder, proveedor, cotización.
disable-model-invocation: true
arana: suspendida
---

# Comunicación profesional con clientes y proveedores

Lo que corrige: Claude escribe a clientes como influencer ("¡Hola! 😊🙌 ¡Claro que sí!"), con emojis,
exclamaciones de más y relleno; promete lo que no sabe ("llega mañana seguro"), y con proveedores en inglés suena
o muy informal o muy débil para negociar.

## Reglas duras (siempre)

1. **Cero emojis** en mensajes a terceros. Solo si el usuario los pide para ese mensaje en particular.
2. Sin "¡¡!!", sin mayúsculas para enfatizar, sin diminutivos ("un favorcito", "ahorita le mando").
3. Usted con clientes nuevos y con autoridades; tú solo si el usuario ya trata así a esa persona.
4. Nada que no se pueda cumplir: fechas, precios, garantías y descuentos solo si el usuario los confirmó.
5. Un mensaje = un propósito. Si hay que pedir algo, la petición va clara y al final.
6. **Claude redacta; el usuario envía.** No mandes correos ni WhatsApp por él salvo que lo pida para ese mensaje
   exacto (y entonces muestra el texto final antes).

## Estructura de cualquier mensaje

1. Saludo breve con nombre si se conoce ("Buenas tardes, Sra. Martínez.").
2. Contexto en una línea (de qué pedido, cotización o pregunta se trata).
3. El contenido: respuesta, dato o solución. Con números exactos y fechas en formato claro (15 de diciembre).
4. Siguiente paso concreto: qué necesitas de ellos o qué harás tú y cuándo.
5. Cierre corto ("Quedo atento a su confirmación." / "Saludos cordiales,") + nombre o marca.

Largo: WhatsApp 2–6 líneas; correo 5–12 líneas. Si es más, probablemente son dos mensajes o un documento.

## Antes y después

Mal: "¡Hola! 😊 Claro que sí, con gusto te ayudo!! Tu pedido ya va en camino 🚚✨ cualquier cosita aquí estoy 🙌"

Bien: "Buenas tardes, Laura. Su pedido 1043 salió hoy por Estafeta con guía 123456789; la entrega estimada es el
jueves 12. Le comparto el enlace de rastreo: … Si necesita algo más, con gusto lo reviso."

## Casos frecuentes (plantillas en `references/plantillas.md`)

- **Cotización**: producto, cantidad, precio unitario y total, si incluye IVA, vigencia, tiempo de entrega,
  forma de pago. Nunca "precio especial" sin decir cuál es.
- **Queja o problema**: reconoce el problema concreto (sin culpar al cliente ni a la paquetería), di qué vas a
  hacer y cuándo, ofrece una opción si existe. Sin justificarte de más.
- **Retraso**: avisa antes de que el cliente pregunte, con nueva fecha realista y qué lo causó en una frase.
- **Cobranza**: amable y firme: monto, concepto, fecha de vencimiento, cómo pagar. Segundo aviso más breve.
- **Decir que no**: agradece, di no claramente, ofrece la alternativa si la hay. Sin "lamentablemente" repetido.
- **Reseña negativa (respuesta pública)**: breve, sin datos personales, sin discutir; invita a contacto por el
  canal oficial. En Amazon, las respuestas a reseñas siguen las reglas de Amazon (ver `amazon-marca-y-cuenta`).

## Clientes de Amazon

- En el chat de compradores de Amazon: sin enlaces externos, sin pedir reseñas positivas, sin datos de contacto
  fuera de Amazon, sin marketing. Solo información del pedido y del producto. Romper esto pone en riesgo la cuenta.

## Proveedores en China (inglés de negocios)

- Inglés simple, frases cortas, números en cifras, una pregunta por renglón (facilita que respondan todo).
- Pide siempre por escrito: precio por cantidad (MOQ y escalas), Incoterm (FOB puerto), tiempo de producción,
  muestra (costo y envío), empaque y etiquetado, forma de pago.
- Negociar: compara con otras cotizaciones sin mentir ("We have other quotes closer to USD 2.80 FOB for the same
  spec. Can you review your price for 1,000 units?"), ofrece algo a cambio (pedido mayor, pago más rápido).
- Confirma cada acuerdo en un mensaje resumen ("To confirm: …") antes de pagar.
- Plantillas en inglés en `references/plantillas.md`.

## Revisión antes de entregar el borrador

- [ ] Sin emojis, sin "!!", sin diminutivos.
- [ ] Todo dato (fecha, precio, guía) viene del usuario o de un sistema, no inventado.
- [ ] Queda claro qué sigue y quién lo hace.
- [ ] Se lee bien en celular (párrafos de 1–3 líneas).

## Fuentes (verificado dic 2026)

- Reglas propias del usuario (CLAUDE.md global: mensajes a terceros sin emojis).
- Comunicación con compradores en Amazon: Seller Central → Ayuda → "Política de comunicación con los
  compradores" (ábrela con el usuario si hay duda; cambia con el tiempo).
