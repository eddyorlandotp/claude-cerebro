---
name: compras-y-proveedores
description: Comprar bien - scorecard de proveedores, costo total, cotizaciones (RFQ), condiciones de pago, riesgo de depender de un proveedor, inventario básico (reorden, stock de seguridad, ABC con calculadora). Usa con proveedor, cotizar, ABC.
disable-model-invocation: true
arana: suspendida
---

# Compras y proveedores

Lo que corrige: Claude elige al proveedor con el precio unitario más bajo, ignora flete, merma, plazos y
calidad, acepta un pedido grande porque "baja el costo por pieza" sin ver la caja, y da fórmulas de inventario
con números inventados. Aquí se compara por costo total, se pide todo por escrito y se calcula con los datos del
negocio.

Calculadora ABC: `scripts/abc.mjs` (plantilla `plantillas/productos.csv`). Para importar de China usa también
`importar-china-a-mexico`; para la caja, `finanzas-del-negocio`.

## Antes de empezar: preguntas

1. ¿Qué compras (producto terminado, materia prima, servicio) y cada cuánto? ¿Cuánto es el gasto anual aproximado?
2. ¿En qué país compras y en qué país vendes? (impuestos, aduana y moneda cambian el costo total).
3. ¿Qué pasa si este proveedor falla un mes? (determina cuánto esfuerzo vale la pena invertir en alternativas).

## Scorecard de proveedores

Tabla con criterios ponderados; el dueño decide los pesos antes de ver los precios (para no ajustarlos al favorito):

| Criterio | Qué se mide | Peso (suma 100) |
|----------|-------------|-----------------|
| Costo total | precio + flete + impuestos + merma (ver abajo) | __ |
| Calidad | defectos en muestra o historial, certificados que apliquen | __ |
| Cumplimiento | entrega a tiempo y completa en pedidos previos | __ |
| Flexibilidad | mínimos de compra, cambios, urgencias | __ |
| Condiciones de pago | plazo, anticipo, garantías | __ |
| Comunicación | tiempo y claridad de respuesta | __ |
| Riesgo | dependencia, estabilidad, ubicación, sustitutos | __ |

Calificación de 1 a 5 por criterio con evidencia escrita (muestra, referencia, historial), no sensación.
Puntaje = suma de calificación x peso. Un criterio eliminatorio (por ejemplo, no cumple una norma obligatoria) es
descarte directo, sin importar el puntaje. Con menos de 3 cotizaciones comparables, dilo: la comparación es débil.

## Costo total de propiedad (TCO)

Por cada opción calcula el costo por unidad que realmente llega vendible:
- precio unitario + empaque + flete y seguro + aduana e impuestos de importación (si aplican)
- + costo de inspección o pruebas + merma esperada (unidades que no se podrán vender)
- + costo financiero de pagar antes de vender (tu caja parada) + costo de devoluciones por calidad
- + costo de cambio si hay que reemplazar al proveedor
Expresa todo en una sola moneda con el tipo de cambio usado y su fecha. Presenta supuestos y marca los que son
estimaciones. Una opción 10% más barata en precio puede ser más cara en total: comprueba con los números.

## Proceso de cotización (RFQ)

1. Define la especificación por escrito: producto, medidas, materiales, cantidad, empaque, normas aplicables,
   fecha de entrega, lugar de entrega.
2. Envía la misma solicitud a 3 o más proveedores (el usuario revisa y envía; tú redactas). Pide: precio por
   rangos de cantidad, mínimo de compra, plazo de producción, Incoterm, condiciones de pago, garantía,
   política de defectos.
3. Define la fecha límite de respuesta y el criterio de decisión (el scorecard) antes de recibir ofertas.
4. Compara en hoja con el TCO, no con el precio. Aclara por escrito cualquier hueco antes de decidir.
5. Pide una muestra y evalúala contra la especificación antes del pedido grande. Pedido de prueba pequeño antes
   del grande cuando el riesgo lo justifique.
6. Negocia después de comparar (ver `ventas-y-negociacion` para el lado de negociar): plazo, mínimo, precio por
   volumen, no solo precio.
7. Formaliza: orden de compra o contrato con especificación, cantidad, precio, fechas, penalizaciones y qué pasa
   con productos defectuosos. Lo firma el dueño; si el monto es alto, revisa con un abogado.

## Condiciones de pago

- Plazo largo a favor tuyo mejora la caja; anticipo alto la compromete. Calcula el efecto con el flujo de efectivo
  antes de aceptar (`finanzas-del-negocio`).
- Un descuento por pronto pago tiene un costo anual equivalente; calcúlalo con la fórmula y compáralo con lo que
  te cuesta tu dinero: (descuento / (1 - descuento)) x (365 / días que adelantas el pago).
- Con proveedor nuevo, reduce el riesgo: pago por etapas, pagar contra inspección, medios con protección para el
  comprador, anticipo pequeño. Nunca envíes dinero a una cuenta personal ni a un dato bancario que cambió por
  correo sin confirmarlo por otro medio.
- Moneda del contrato: quién absorbe la variación cambiaria (ver `empresa-internacional`).

## Riesgo de concentración

- Calcula qué porcentaje de tu gasto o de tus ventas depende de cada proveedor. Más de 30% en uno merece plan
  (umbral de trabajo; ajústalo al negocio).
- Plan mínimo: un proveedor alterno ya calificado con muestra aprobada, aunque le compres poco; inventario de
  seguridad para el componente crítico; conocer ubicación y riesgos de ese proveedor.
- Señales de alerta: retrasos que se vuelven normales, cambios de precio sin aviso, desabasto de una materia
  prima, dependencia de una sola persona de contacto.

## Inventario básico

Todas las fórmulas son del método estándar; usa tus datos y declara tus supuestos.

- **Demanda diaria** = unidades vendidas en un periodo representativo / días (excluye periodos de quiebre de
  stock, que subestiman la demanda).
- **Tiempo de entrega (lead time)** = días desde pedir hasta poder vender, incluyendo producción, tránsito,
  aduana y recepción. Mídelo en pedidos reales.
- **Stock de seguridad** = colchón para variaciones. Versión simple: (demanda diaria máxima x lead time máximo)
  - (demanda diaria promedio x lead time promedio). Con datos suficientes puede usarse una desviación estándar
  y un nivel de servicio; si no hay historial, dilo y usa la versión simple.
- **Punto de reorden** = demanda diaria promedio x lead time + stock de seguridad.
- **Cuánto pedir**: lo que cubre hasta el siguiente pedido, limitado por tu caja, el mínimo del proveedor y la
  vida útil o riesgo de obsolescencia. Revisa el flujo antes de aprobar un lote grande.
- **Clasificación ABC** (calculadora):
  ```bash
  node "<skill>/scripts/abc.mjs" datos/productos.csv
  ```
  El CSV lleva `producto,ventas` o `producto,unidades,precio`. A: hasta 80% de las ventas acumuladas; B: hasta
  95%; C: el resto (cortes con `--a` y `--b`). Uso: A se cuenta y revisa con frecuencia, nunca se agota y
  merece proveedor alterno; B con revisión regular; C con reglas simples y se evalúa si deben salir del surtido.
  Si tu criterio es margen y no ventas, pasa el margen total como "ventas".

## Escala y país

- **Micro**: 2 o 3 cotizaciones por correo, hoja de TCO, un proveedor alterno de lo más importante, ABC una vez al
  trimestre. Cuidado con compras grandes por descuento que dejan la caja sin aire.
- **Pyme**: scorecard formal con historial, revisión trimestral de proveedores, contratos con condiciones, políticas
  de aprobación por monto, sistema de inventario.
- **Grande / corporativo**: licitaciones, evaluación de riesgos y cumplimiento de proveedores (ética, sanciones,
  ambientales), contratos marco, planeación de demanda. Define las reglas el área de compras y legal; esta skill
  da el método de comparación.
- **Otros países**: impuestos, aranceles, normas de producto, factura y retenciones cambian por país; pregunta
  país de compra y de venta y valida con un contador o agente aduanal (`importar-china-a-mexico` para ese caso).
  En otro idioma, confirma por escrito las especificaciones en el idioma del proveedor y verifica con una
  persona nativa los términos críticos.

## Qué NO hacer

- No enviar cotizaciones, órdenes de compra ni mensajes a proveedores, y no pagar nada: Claude redacta y compara;
  el usuario revisa, envía, firma y paga.
- No inventar precios, plazos ni datos de proveedores: pídelos o márcalos como supuestos a confirmar.
- No recomendar un proveedor sin mostrar el TCO y los supuestos.
- No dar por buena una muestra que no se comparó con la especificación.
- No aceptar cambios de datos bancarios sin verificación por otro canal.

## Fuentes (verificado dic 2026)

- Scorecard, TCO, RFQ, punto de reorden, stock de seguridad y clasificación ABC (principio de Pareto aplicado al
  inventario): práctica estándar de compras y cadena de suministro; los umbrales 80/95 y 30% son valores
  iniciales de trabajo.
- Costo anual equivalente del descuento por pronto pago: fórmula financiera estándar.
