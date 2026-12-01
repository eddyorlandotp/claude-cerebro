---
name: amazon-ppc
description: Anuncios de Amazon (Sponsored Products y Brands) en México o EUA - estructura de campañas, pujas, ACOS y TACOS, negativos y cosecha de palabras con analizador del reporte de términos. Usa con PPC, anuncios Amazon, ACOS, campañas, pujas, palabras negativas.
disable-model-invocation: true
arana: suspendida
---

# Anuncios en Amazon (PPC) sin quemar dinero

Lo que corrige: Claude sube pujas sin datos suficientes, recomienda "negativo amplio" (no existe en Sponsored
Products), mezcla todo en una campaña, mide solo ACOS sin ver ventas totales y propone cambios sin conocer el
margen del producto.

## Primero los números (sin margen no hay meta)

- **ACOS** = gasto en anuncios ÷ ventas por anuncios × 100. **TACOS** = gasto en anuncios ÷ ventas totales
  (anuncios + orgánicas) × 100: dice si los anuncios están haciendo crecer el orgánico.
- **ACOS de equilibrio** = margen antes de anuncios (sale de `amazon-costos-y-margen`, línea "ACOS de
  equilibrio"). Arriba de eso cada venta por anuncio pierde dinero.
- **ACOS meta** = equilibrio − margen neto que quiere el usuario. En lanzamiento se acepta pasar el equilibrio por
  un tiempo y presupuesto acordados (por escrito en `notas/decisiones.md`).
- **CPC máximo** = precio × ACOS meta × tasa de conversión. Si la puja sugerida por Amazon es mayor, dilo:
  aceptar pérdida de lanzamiento, subir precio o no pelear esa palabra.

## Estructura (una estrategia por campaña)

1. **Automática** (las 4 agrupaciones: coincidencia cercana, lejana, sustitutos, complementos) ~2 semanas para
   descubrir términos. Amazon lo recomienda así en su guía.
2. **Manual exacta** con 10–15 palabras probadas (de la investigación o de la automática).
3. **Manual amplia o de frase** para descubrir variaciones; **segmentación por producto (ASIN)** para competidores
   y complementarios.
- Presupuesto chico: automática + exacta primero; lo demás después de 1–2 semanas.
- Pujas: exacta > frase > amplia. Para empezar: exacta = mín(sugerida, CPC máximo); amplia ~70–80% de eso;
  automática ~50–70% [heurística, ajústala con datos].
- Estrategia de puja: "solo bajar" en automática/amplia; fija en exacta.

## Aislar el embudo (para que no compitan entre sí)

- Una palabra que pasa a exacta se agrega como **negativa exacta** en la automática y en la amplia.
- Cosecha: término con ≥ 2 pedidos y ACOS ≤ meta → exacta en manual (y negativa en la de origen).
- En campañas por ASIN, niega tu propio ASIN.
- Negativos en Sponsored Products: **exacta y frase** (no hay "amplia"). No bloquean sinónimos ni plurales
  automáticamente: agrégalos si hace falta.

## Ritmo de cambios (con datos, no con nervios)

- No cambies pujas de una palabra con < 20 clics (Amazon sugiere juzgar negativos tras ~20 clics).
- Cada 1–2 semanas, con ≥ 20 clics por palabra:
  - ACOS > 2× meta: baja 30–50% o pausa.
  - ACOS entre 1× y 2× meta: baja ~20%.
  - ACOS ±10% de la meta: deja igual.
  - ACOS < meta y con impresiones limitadas: sube 10–20%.
  (Escalera adaptada de nexscope-ai, MIT; es heurística, dilo así.)
- Gasta sin vender: ≥ 12–20 clics y 0 pedidos → candidato a negativo (frase o exacta).

## El analizador del reporte de términos

El usuario descarga en Amazon Ads: Informes → Sponsored Products → **Término de búsqueda** (CSV o Excel → guardar
como CSV). Luego:

```bash
node "<skill>/scripts/terminos.mjs" reporte.csv --acos-meta 25 --clics-min 15
```

Da tres listas: gastan sin vender (negativos), venden caro (bajar puja) y venden barato (pasar a exacta). Detecta
columnas en inglés o español. **No cambia nada en Amazon**: el usuario decide y aplica.

Explícale el resultado en 3 frases: cuánto se gastó sin vender, qué palabras proponer como negativas y cuáles
escalar, y cuánto ahorraría por semana con los negativos.

## Qué medir cada semana

Gasto, ventas por anuncios, ACOS, TACOS, ventas orgánicas, posición orgánica de las 3 palabras principales y
sesiones del listing. Si TACOS baja mientras las ventas totales suben, los anuncios están funcionando aunque el
ACOS sea alto.

## Qué NO hacer

- No crear, pausar, subir presupuesto ni cambiar pujas por el usuario: propone y él aplica (es su dinero).
- No pujar fuerte por marcas registradas de otros sin que el usuario lo decida (riesgo de reclamo).
- No recomendar Sponsored Brands sin Brand Registry (no se puede).
- No conectar herramientas o MCP de terceros con las credenciales de Amazon Ads del usuario sin revisar su
  código y permisos; las oficiales (Amazon Ads API, SP-API) requieren registro de desarrollador.

## Verifica antes de confiar

- Tipos de concordancia, agrupaciones y requisitos cambian: guía oficial de Amazon Ads México.
- Las cifras de esta skill (clics, %) son heurísticas de práctica, no reglas de Amazon.

## Fuentes (verificado dic 2026)

- Segmentación en Sponsored Products (es-MX): https://advertising.amazon.com/es-mx/library/guides/targeting-with-sponsored-products
- ACOS: https://advertising.amazon.com/es-mx/library/guides/acos-advertising-cost-of-sales
- Preguntas frecuentes Amazon Ads México: https://advertising.amazon.com/es-mx/resources/faq
- Estructura, fórmulas, escalera de pujas y aislamiento del embudo: nexscope-ai/Amazon-Skills (MIT), corrigiendo "negativo amplio".
