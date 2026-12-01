---
name: empresa-internacional
description: Vender o comprar entre países e idiomas - qué averiguar antes de entrar a un país, impuestos, aduana, pagos, monedas, localización, contratos, zonas horarias. Usa con vender al extranjero, exportar, USA, Latam, Europa, international, FX.
disable-model-invocation: true
arana: suspendida
---

# Empresa internacional (primero las preguntas, después las respuestas)

Lo que corrige: Claude afirma con seguridad reglas de impuestos, aduana o consumidor de otro país (que cambian y
dependen del producto), asume que "todo funciona como en México", traduce en lugar de adaptar, fija precios con
un tipo de cambio de hoy como si fuera permanente y firma contratos mentalmente sin ley aplicable. Esta skill no
da datos de países: da la lista de preguntas, quién las valida y cómo registrar la respuesta con fuente y fecha.

Datos del proyecto: copia `datos/checklist-pais.json` a `datos/pais-<codigo>.json`. Cada ítem tiene `valor`,
`fuente`, `fecha` y `estado` vacíos: se llenan solo con lo confirmado en fuente oficial o por un profesional.
Consulta rápida: `arana biblioteca buscar "checklist pais" --tipo dato`.

## Antes de empezar: qué se pregunta

1. ¿Qué vendes (producto físico, digital, servicio) y desde qué país opera tu negocio?
2. ¿A qué país(es) quieres vender y en qué idioma? ¿A consumidores o a empresas?
3. ¿Cómo entregas (envío desde México, bodega local, marketplace internacional, entrega digital)?
4. ¿Cuánto vale probar? Un máximo de gasto y un plazo; si no hay, propón hacerlo como experimento
   (`experimentos-de-negocio`).

## Qué averiguar antes de entrar a un país (usar el checklist)

Recorre las áreas en este orden; cada pregunta del JSON tiene quién la valida:
1. **Entidad legal**: ¿se puede vender sin entidad local? ¿Hace falta un representante?
2. **Impuestos a las ventas (IVA/VAT/GST/sales tax)**: ¿hay que registrarse, desde qué monto de ventas, y quién
   cobra el impuesto (vendedor, plataforma o importador)? Retenciones y tratados para evitar doble tributación.
3. **Importación**: código arancelario del producto, aranceles e impuestos, restricciones, permisos, normas
   técnicas y etiquetado, y si existe valor mínimo para envíos pequeños (cambia con frecuencia).
4. **Consumidor**: derechos mínimos (devolución, garantía), información obligatoria, idioma de términos y avisos.
5. **Pagos**: métodos que el cliente usa de verdad, comisiones totales, días para recibir el dinero, contracargos.
6. **Moneda**: cobrar en moneda local o propia, controles de divisas, quién asume la variación.
7. **Datos personales y publicidad**: leyes de privacidad que aplican a clientes de ese país aunque estés fuera,
   cookies, correo comercial.
8. **Logística y propiedad intelectual**: paqueterías y devoluciones; marca registrable.
Regla de trabajo: si una respuesta cambia el precio, la legalidad o el riesgo, necesita validación de un
profesional del tema (contador, agente aduanal, abogado local) antes de gastar. Claude lista la pregunta y la
fuente a consultar; no la contesta de memoria.

## Precios en varias monedas

- Define la moneda de la base de costos y calcula el margen en esa moneda; luego fija el precio en la moneda del
  cliente con un tipo de cambio de referencia y una fecha anotada.
- Añade un colchón por variación cambiaria y por comisión de conversión; decide la regla de revisión (por ejemplo,
  cada mes o si el tipo de cambio se mueve más de X%, con X fijado por el dueño).
- Cuida el precio psicológico local (terminaciones, impuestos incluidos o no en el precio mostrado según
  costumbre/ley del país: pregunta).
- No fijes el precio solo convirtiendo el de México: revisa el precio de competidores locales y los costos
  adicionales (impuestos, envío, devoluciones) en ese mercado.
- Calcula utilidad con todos los costos del país (ver `finanzas-del-negocio` y, para Amazon, `amazon-costos-y-margen`).

## Localización vs traducción

- Traducción: pasar el texto a otro idioma. Localización: adaptar todo lo que el cliente ve y espera: variante
  del idioma, ejemplos, medidas y unidades, formato de fecha, número, dirección y teléfono, tallas, imágenes,
  métodos de pago, tono, días festivos y horarios.
- Texto de venta, términos legales y soporte se revisan con un hablante nativo del mercado objetivo. Una traducción
  automática sin revisión no se publica en textos legales ni en lo que mueve dinero.
- Decide el idioma de soporte antes de abrir la venta: si no puedes atender en ese idioma, no lo ofrezcas.
- Mantén un glosario (marca, términos del producto) para que todos los idiomas usen las mismas palabras.

## Zonas horarias y contratos

- Zonas horarias: anota el horario de atención en la hora del cliente, evita fechas ambiguas (usa AAAA-MM-DD),
  y considera que el horario de verano cambia entre países en fechas distintas.
- Contratos internacionales: define moneda, plazo y forma de pago, ley aplicable, dónde se resuelven las disputas
  (tribunal o arbitraje), idioma que prevalece, confidencialidad, propiedad intelectual, y qué pasa si una parte
  incumple. Lo redacta o revisa un abogado con experiencia en el tema; Claude prepara la lista de puntos y un
  borrador para discutir, no un contrato final.
- Incoterms (quién paga transporte, seguro, aduana e impuestos en cada tramo): ver `importar-china-a-mexico`
  para el caso de importar a México; el mismo concepto aplica a exportar. Verifica la versión vigente de la regla
  en la fuente oficial antes de citarla en un contrato.

## Ejemplos de trabajo: preguntas por destino (no son datos)

**México a EE. UU.** - ¿Mi producto requiere alguna norma o etiquetado para venderse allá? ¿Vendo por marketplace
(que puede manejar impuestos) o por tienda propia? ¿En qué estados tengo obligación de cobrar impuesto a las
ventas según mi volumen? ¿Quién paga arancel e impuestos de importación? ¿Cómo recibo el dinero y con qué comisión?
¿Qué devoluciones esperan los clientes y dónde las reciben?

**México a Latinoamérica** - ¿Qué país primero y por qué (idioma común, logística, pagos)? ¿Los métodos de pago
más usados allá (transferencia local, efectivo, billeteras) existen en mi procesador? ¿Hay controles cambiarios o
restricciones para sacar dinero? ¿Cuánto tardan y cuestan los envíos y las devoluciones entre países? ¿Existe
algún acuerdo comercial que reduzca aranceles y qué documentos de origen pide?

**México a la Unión Europea** - ¿Mi producto necesita marcado o certificación para venderse? ¿Cómo se maneja el IVA
al vender a consumidores en distintos países de la Unión y quién lo declara? ¿Qué obligaciones de protección de
datos aplican a mis clientes de allá? ¿Qué derecho de desistimiento tiene el consumidor y en qué plazo? ¿Necesito
un representante local? Cada pregunta se responde con la fuente oficial vigente y un contador o abogado local.

## Escala y país

- **Micro**: no abras varios países. Elige uno, valida las 8 áreas del checklist con ayuda profesional puntual,
  empieza por marketplace o por una prueba pequeña con tope de gasto y fecha de decisión.
- **Pyme**: entidad o representante local, asesores por país, pagos y contabilidad en moneda local, proceso de
  localización continuo, monitoreo de cambios legales.
- **Grande / corporativo**: estructura societaria y precios de transferencia, cumplimiento (sanciones,
  anticorrupción, exportaciones controladas), privacidad global, tesorería y coberturas cambiarias. Estos temas los
  lleva el equipo legal y financiero; esta skill ordena las preguntas.
- **Otros países e idiomas**: este método no asume México como origen ni español como idioma. Pregunta el país de
  origen del negocio, del cliente y del proveedor, y adapta el checklist; el origen cambia los impuestos, la
  moneda y los trámites de salida.

## Qué NO hacer

- No afirmar tasas, umbrales, plazos ni requisitos de ningún país sin fuente oficial consultada hoy y fecha anotada.
- No registrar empresas, abrir cuentas de pagos o de impuestos, ni enviar documentos a autoridades: lo hace el
  usuario o su profesional.
- No firmar ni enviar contratos; no cobrar ni mover dinero.
- No publicar páginas en otro idioma sin revisión nativa en textos legales y de pago.
- No dar asesoría legal o fiscal: prepara preguntas y borradores para el profesional.
- No dejar `estado: validado` en el checklist sin que un profesional lo haya confirmado.

## Fuentes (verificado dic 2026)

- Estructura del checklist y método de preguntas: práctica estándar de expansión internacional; no contiene
  cifras ni requisitos de países.
- Para cada ítem, la fuente la aporta el proyecto: autoridad fiscal, aduanera y de protección al consumidor del
  país, y reglas vigentes de la plataforma de venta o pagos.
- Incoterms: reglas de la Cámara de Comercio Internacional (ICC); consulta la versión vigente en su sitio oficial
  antes de usarla en un contrato.
