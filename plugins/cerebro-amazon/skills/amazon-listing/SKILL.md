---
name: amazon-listing
description: Escribir u optimizar un listing de Amazon en español MX - título, viñetas, descripción, palabras clave ocultas (backend), imágenes y A+ sin violar políticas. Usa con listing, título, bullets, viñetas, A+, keywords, imágenes de producto, SEO Amazon.
disable-model-invocation: true
arana: suspendida
---

# Listing de Amazon que vende y no rompe reglas

Lo que corrige: Claude rellena el título de palabras repetidas, mete "el mejor", "#1", "envío gratis" o marcas
de la competencia en las palabras clave, propone A+ con reseñas o urgencia (prohibido) y traduce del inglés en
vez de escribir como habla el cliente mexicano.

Para el tono del texto en español usa también `copy-espanol-mx` (cerebro-negocio).

## Antes de escribir

1. **Palabras del cliente**: sale de `amazon-investigar-producto` (paso 3, reseñas) y de la barra de búsqueda de
   Amazon México (lo que autocompleta al escribir la palabra principal + letras a–z, hecho a mano por el usuario
   o con herramienta con licencia; no con scripts de scraping).
2. **Agrupa** las palabras por intención (qué es, para qué, para quién, material, tamaño) y marca 1 principal,
   3–5 secundarias y el resto (long tail).
3. **Requisitos de la categoría**: Seller Central muestra límites y atributos obligatorios por categoría (la
   plantilla de la categoría manda sobre cualquier regla general de esta skill).

## Título

- Orden: **Marca + qué es (palabra principal) + 2 atributos clave + uso o variante**.
  Ej.: "Marca Termo de Acero Inoxidable 1 L, Doble Pared, Mantiene Frío 24 h, para Gimnasio y Oficina".
- Límites generales a 2025: ~200 caracteres con espacios, ninguna palabra más de 2 veces, sin símbolos raros
  (!, $, ?, _, {, }, ^, ¬, ¦) salvo que sean parte de la marca. [verifica en la guía de estilo de la categoría]
- Mayúscula inicial en palabras principales; nada todo en mayúsculas salvo la marca si así es.
- Prohibido: "mejor", "#1", "oferta", "envío gratis", "nuevo" como gancho, precios, marcas ajenas.
- Piensa en móvil: los primeros ~70 caracteres deben decir qué es y para qué.

## Viñetas (5)

- Una idea por viñeta, empezando por el **beneficio** y luego el dato: "Bebida fría todo el día: doble pared al
  vacío mantiene el frío hasta 24 h". Medidas y materiales con unidades (cm, L, g).
- Orden sugerido: beneficio principal → uso → material/calidad → qué incluye → garantía o soporte (solo si es real
  y cumplible; nada de "garantía de por vida" si no la hay).
- Una palabra secundaria por viñeta, natural; nunca listas de palabras.
- Sin afirmaciones de salud, médicas o "certificado por X" sin certificado real (COFEPRIS y Amazon lo castigan).

## Descripción y A+

- Si hay Brand Registry, A+ reemplaza a la descripción. Si no, descripción corta y clara.
- **A+ permitido**: comparación entre TUS productos, fotos de uso, medidas, cómo usar, historia de la marca.
- **A+ prohibido**: reseñas o testimonios, "más vendido", urgencia o escasez ("¡últimas piezas!"), precios,
  promociones, garantías no cumplibles, comparaciones con marcas de otros, datos de contacto o enlaces.

## Palabras clave ocultas (backend / términos de búsqueda)

- Límite: **menos de 250 bytes** (no caracteres): cada letra con acento o ñ ocupa 2 bytes. Cuenta con:
  `node -e "console.log(Buffer.byteLength(process.argv[1]))" "texto"`.
- **Separadas por espacios, sin comas**, sin repetir palabras que ya están en título o viñetas, sin artículos.
- Incluye sinónimos y formas regionales (termo, botella térmica, cilindro), errores comunes solo si son
  frecuentes de verdad, y la versión sin acentos.
- Prohibido: marcas ajenas o ASINs, "mejor", "barato", "oferta", "prime", "envío gratis", términos ofensivos.

## Imágenes

- **Principal**: fondo blanco puro (RGB 255,255,255), solo lo que el cliente recibe, producto ~85% del cuadro,
  sin texto, logos agregados ni marcos; mínimo 1000 px en el lado mayor (mejor 2000+ para zoom). [verifica la
  guía de imágenes de Amazon para la categoría]
- Secundarias: uso en contexto, medidas con referencia, detalles, qué incluye, comparación entre tus variantes;
  texto grande y legible en celular.
- **Imágenes con IA**: deben respetar forma, color, logo y texto reales del producto. Compara cada imagen final
  contra la muestra física; anota cuál es foto, composición o generada. Una imagen que no corresponde al producto
  genera devoluciones y reportes. Para generar, ver `videos-con-ia-generativa` (cotiza créditos antes).

## Entrega

- Texto final en un archivo del proyecto (`notas/listing-<producto>.md`) con: título, 5 viñetas, descripción o
  guion de A+, backend con su conteo de bytes, lista de imágenes, y una tabla de dónde quedó cada palabra clave.
- El usuario lo sube en Seller Central; Claude no publica ni edita listings por él.

## Verifica antes de confiar

- Límites de título, viñetas y backend cambian por categoría y con el tiempo: revisa la plantilla de la categoría
  en Seller Central y la guía de estilo vigente antes de dar números como definitivos.

## Fuentes (verificado dic 2026)

- Estructura de título/viñetas, niveles de palabras clave e imágenes con IA: ideas de nexscope-ai/Amazon-Skills
  (MIT), corrigiendo sus errores (backend con comas, palabras prohibidas y A+ con reseñas).
- Guías oficiales: Seller Central México → Ayuda → "Guía de estilo" y "Requisitos de imágenes de productos"
  (requieren sesión; ábrelas con el usuario).
