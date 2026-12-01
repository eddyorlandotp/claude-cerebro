---
name: tienda-online-y-productos
description: Buscar productos para vender en línea (dropshipping, Shopify) con margen real calculado, y diseñar la tienda con vista previa antes de publicar. Usa con dropshipping, Shopify, producto ganador, margen, tienda online.
disable-model-invocation: true
arana: suspendida
---

# Tienda online: elegir productos y armar la tienda

Lo que corrige: Claude declara "producto ganador" con margen ×3 calculado solo contra el precio del proveedor (sin
anuncios, envío ni devoluciones), inventa pruebas de venta, publica cambios en la tienda en vivo sin preguntar y
llena la página con reseñas o urgencia falsas.

Antes de invertir, pasa la idea por `validar-idea`. Para textos de venta en español MX usa `copy-espanol-mx`;
para anuncios en video, `videos-con-ia-generativa`.

## Reglas duras

1. **No publiques nada en la tienda sin un "publícala" explícito.** Trabaja en un tema no publicado (borrador) de
   Shopify y comparte la vista previa. Los cambios en la tienda en vivo, precios y productos activos requieren
   confirmación.
2. **Nada de reseñas, contadores de "quedan 3" ni "X personas viendo" inventados.** Es publicidad engañosa y Meta
   rechaza anuncios con apoyos no autorizados.
3. **No uses fotos, nombres ni marcas de otro vendedor** sin permiso. Fotos propias o generadas a partir del producto
   real (ver `videos-con-ia-generativa`).
4. **Tiempos de entrega reales** en la página. Con proveedor extranjero suelen ser semanas: dilo.
5. **Devoluciones y derechos del consumidor**: en México la venta a distancia tiene reglas de PROFECO (derecho de
   cancelación, información obligatoria). Consulta el texto vigente de la Ley Federal de Protección al Consumidor en
   una fuente oficial antes de redactar la política; no afirmes plazos de memoria.
6. Productos con regulación (suplementos, cosméticos, dispositivos médicos, juguetes para bebé, electrónicos con
   batería) necesitan permisos o etiquetado: márcalos como riesgo alto y díselo al usuario.

## Criterios de producto (pídelos así en la búsqueda)

| Criterio | Cómo se comprueba (evidencia, no opinión) |
|---|---|
| Resuelve un problema concreto | Se explica en una frase sin adjetivos ("quita el dolor de espalda al cargar la mochila") |
| Poca competencia en tiendas locales | Búsqueda en Mercado Libre/Amazon MX y tiendas físicas de la zona: cuántos lo venden y a qué precio |
| Margen real ≥ 3× sobre costo puesto en casa del cliente | Ver fórmula abajo |
| Ya se vende | Anuncios activos en la Biblioteca de anuncios de Meta, número de ventas o reseñas en marketplaces, tendencia en Google Trends. Guarda el enlace de cada prueba |

Adapta el nicho ("salud y fitness", "mascotas", "hogar") al que el usuario elija. Si conectas un proveedor por MCP o
conector (por ejemplo AutoDS u otro), usa sus datos de costo y envío, **no** estimaciones.

## Margen real (calcúlalo siempre así)

```
costo_puesto = costo_producto + envío_al_cliente + comisión_pasarela + comisión_plataforma
utilidad_por_venta = precio_venta - costo_puesto - costo_por_venta_en_anuncios - reserva_devoluciones
```

- `costo_por_venta_en_anuncios` (CPA): si no hay datos propios, **no inventes un número**; pon un rango y marca la
  fila como "sin validar". Es lo que más cambia el resultado.
- `reserva_devoluciones`: un % del precio que el usuario decide; dilo explícito.
- Comisiones más IVA cuando aplique. Usa las tarifas vigentes de la pasarela (ver `cobros-y-suscripciones`).
- Un margen ×3 sobre el costo del proveedor puede quedar en pérdida después de anuncios. Muestra ambas cifras.

## Entregable de la búsqueda

Archivo `productos/<nicho>-<fecha>.md` con una tabla por producto:

| Producto | Problema | Costo puesto | Precio sugerido | Margen × | Utilidad tras CPA (rango) | Pruebas de venta (enlaces) | Riesgo |
|---|---|---|---|---|---|---|---|

Al final: cuántos revisaste, cuántos pasan los 4 criterios, la mediana del margen y los 3 que recomiendas probar
primero con el porqué. Si un dato no se pudo comprobar, escribe "sin dato" en vez de llenarlo.

## Armar la tienda (Shopify)

1. El usuario crea la tienda y sube el producto; tú pides el enlace y confirmas que es la tienda correcta.
2. Pocas preguntas: país de venta, idioma, moneda, packs o variantes, tono de marca.
3. Diseña en un **tema no publicado**: portada, página de producto (beneficios, cómo se usa, medidas, envío, garantía,
   preguntas frecuentes) y páginas legales (envíos, devoluciones, privacidad, contacto).
4. Comparte la vista previa. A nov 2026 Shopify permite previsualizar cualquier tema no publicado y compartir un
   enlace de vista previa (el de visitante caduca a los 2 días).
5. Publica solo cuando el usuario diga "publícala". Haz primero una compra de prueba en modo prueba de la pasarela.

## Vender (tráfico)

- Empieza con contenido orgánico o un presupuesto de anuncios chico y fijo que el usuario acepte perder. Define antes
  la exposición mínima y qué cuenta como éxito (ver `validar-idea`).
- 3 variantes de anuncio (demostración, problema → solución, montaje rápido) con el mismo producto; cambia una sola
  variable a la vez.
- Mide: costo por clic, tasa de agregar al carrito, costo por venta. Pausa lo que supere el CPA máximo calculado arriba.

## Verifica antes de confiar

Comisiones, reglas de anuncios, funciones de Shopify y de los conectores de proveedores cambian. Confirma con Context7
(si está instalado) o WebFetch a la doc oficial antes de afirmarlo o de escribir código contra su API. Al terminar, dile
al usuario cómo comprobarlo: abrir la vista previa en el celular, revisar que precio, envío y tiempos coinciden con el
proveedor, y hacer la compra de prueba.

## Fuentes (verificado nov 2026)

- Shopify, vista previa y temas no publicados: https://help.shopify.com/en/manual/online-store/themes/adding-themes
- Meta, prácticas comerciales prohibidas en anuncios: https://transparency.meta.com/es-la/policies/ad-standards/deceptive-content/prohibited-commercial-practices/
- PROFECO: https://www.gob.mx/profeco (el texto de la LFPC está en https://www.diputados.gob.mx/LeyesBiblio/ ; no
  verificado en esta revisión: confírmalo antes de citar plazos)
- Criterios de producto (problema, poca competencia, margen ×3, ya se vende): recursos públicos de skilio.com (resumido;
  aquí se agrega el cálculo de margen real y las reglas de publicidad)
