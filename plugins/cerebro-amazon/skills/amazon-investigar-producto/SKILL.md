---
name: amazon-investigar-producto
description: Investigar y validar un producto para vender en Amazon México o EUA - demanda, competencia, reseñas, precio, margen real, riesgos de importación y de modas, con puntaje y decisión escrita. Usa con producto ganador, nicho, qué vender en Amazon, investigar producto.
disable-model-invocation: true
arana: suspendida
---

# Investigar un producto para Amazon

Lo que corrige: Claude declara "producto ganador" por intuición, estima ventas con cifras de EUA para México,
ignora que las 3 marcas de arriba tienen miles de reseñas y no calcula margen con aranceles reales.

Para tiendas propias (Shopify, dropshipping) usa `tienda-online-y-productos` de cerebro-negocio; esta skill es
para Amazon con inventario propio (FBA, marca propia o reventa).

## Antes de buscar: criterios del usuario (5 minutos)

Pregunta y anota en `notas/decisiones.md` del proyecto (skill `negocio-amazon-proyecto`):
- Marketplace (Amazon.com.mx, .com o ambos) y presupuesto para el primer lote (incluye flete, aduana e IVA).
- Restricciones: nada con baterías, líquidos, COFEPRIS, frágil o > 2 kg para el primer producto (recomendado).
- Precio objetivo: en México suele convenir ≥ MXN 299 (la tarifa FBA y la comisión pesan menos), pero verifica
  con la calculadora; no lo des como regla de Amazon.

## Paso 1 — Demanda (que ya se vende)

- Busca la palabra clave principal en el marketplace elegido. Anota de los 10 primeros resultados orgánicos:
  precio, número de reseñas, calificación, si es FBA, si es marca conocida y "X compras el mes pasado" cuando
  Amazon lo muestra (es dato de Amazon, mejor que cualquier estimación).
- El BSR sirve para comparar entre productos de la misma categoría y marketplace, no para convertir a ventas
  con tablas de EUA. Si usas una herramienta externa (Helium 10, Jungle Scout, SmartScout), dilo y di su margen
  de error.
- Estacionalidad: Google Trends (México) a 5 años. Si el pico es una vez al año, planea llegar 2–3 meses antes.

## Paso 2 — Competencia (que se puede entrar)

Señales buenas: en los 10 primeros hay varios con < 300 reseñas o < 4.2★, productos genéricos sin marca fuerte,
huecos de precio, quejas repetidas en reseñas que tú puedes resolver.

Señales malas (cualquiera pide justificación fuerte):
- 3 o más resultados de marcas grandes con miles de reseñas cada una.
- Amazon mismo vende el producto (vendido por Amazon).
- Precio bajo (< MXN 200) con producto pesado: la comisión y FBA se comen todo.
- Patentes, marcas o diseños registrados (busca en IMPI y Google Patents antes de copiar un diseño).
- Moda: un solo pico viral, muchos copiando al mismo tiempo, sin ventaja funcional.

## Paso 3 — Reseñas: el mapa del producto mejorado

Lee las reseñas de 1★ y 3★ de los 3–5 competidores principales (no las de 5★). Resume en una tabla:
queja → cuántas veces aparece → ¿se puede resolver en fábrica? → costo extra estimado. Las palabras exactas de
los clientes sirven después para el listing (skill `amazon-listing`).

## Paso 4 — Números (sin esto no hay decisión)

Corre la calculadora de `amazon-costos-y-margen` con la cotización real del proveedor (o un rango de 2–3
cotizaciones) y con IGI de 0/20/35% hasta que el agente aduanal confirme la fracción. Muestra tres escenarios.

## Paso 5 — Puntaje y decisión

| Criterio | Peso | 1–10 | Por qué (dato, no opinión) |
|---|---|---|---|
| Demanda comprobada | 25 | | |
| Competencia vencible | 20 | | |
| Margen neto en escenario malo | 20 | | |
| Facilidad de importar (sin NOM especial, ligero) | 15 | | |
| Diferenciación posible (quejas que resuelves) | 10 | | |
| Estacionalidad y riesgo de moda | 10 | | |

Total ≥ 7: pedir muestras. 5–7: solo si el usuario acepta el riesgo anotado. < 5: descartar y anotar por qué.
El puntaje es una guía del proyecto, no de Amazon (pesos adaptados de nexscope-ai, MIT).

## Cómo entregar

- Tabla de 5–10 candidatos con: producto, precio, reseñas promedio top 10, margen escenario malo, puntaje,
  riesgo principal, siguiente paso.
- Agrega cada candidato a `datos/productos.csv` con fecha, aunque se descarte (con la razón).
- Recomienda **un** producto para pedir muestras, no cinco.

## Qué NO hacer

- No inventes cifras de ventas, BSR o búsquedas. Si no hay dato, escribe "sin dato" y cómo conseguirlo.
- No hagas scraping de Amazon con scripts ni identidades falsas de navegador (va contra sus condiciones); usa lo
  que el usuario ve en el navegador, herramientas con licencia o las APIs oficiales (SP-API, Brand Analytics).
- No recomiendes copiar el diseño de una marca registrada.

## Verifica antes de confiar

- Tarifas y comisiones: `amazon-costos-y-margen` (JSON fechado o página oficial).
- Cualquier "regla" de nicho (reseñas, BSR) es heurística: dilo como tal y adáptala con datos reales del usuario.

## Fuentes (verificado dic 2026)

- Tarifas Amazon México: https://vender.amazon.com.mx/precios
- Heurísticas de nicho, puntaje ponderado y lectura de reseñas: ideas de nexscope-ai/Amazon-Skills (MIT), adaptadas a México.
- Búsqueda de marcas en México: https://acervomarcas.impi.gob.mx (IMPI)
