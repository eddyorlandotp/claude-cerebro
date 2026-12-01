---
name: amazon-fba-inventario
description: Preparar y mandar inventario a Amazon FBA y no quedarse sin stock - etiquetas FNSKU, empaque, plan de envío, punto de reorden con calculadora, almacenamiento caro de temporada y largo plazo. Usa con FBA, envío a Amazon, reabastecer, inventario, FNSKU, almacén.
disable-model-invocation: true
arana: suspendida
---

# Inventario FBA: preparar, mandar y reabastecer

Lo que corrige: Claude manda al usuario a crear un plan de envío sin revisar etiquetas ni empaque, calcula cuándo
reordenar sin contar el tiempo de aduana y la recepción de Amazon, y no avisa del almacén caro de oct–dic ni del
recargo de largo plazo.

## Preparar cada SKU (estado único por SKU)

Para cada SKU y para el envío completo usa un solo estado: **Listo / Corregir / Retener / Bloqueado**, con la
razón. (Idea de nexscope-ai, MIT.)

1. **Cada variante es su propio SKU** hasta confirmar que es idéntica (color, talla y empaque distintos = FNSKU
   distinto).
2. **Etiqueta FNSKU** en cada unidad (o código del fabricante solo si el usuario eligió etiquetado del fabricante
   y la marca lo permite). Escanea la etiqueta ya puesta sobre el empaque final: si no lee, no sale.
3. Tapa cualquier otro código de barras visible en la unidad y en la caja máster.
4. **Empaque**: que aguante una caída; bolsas con aviso de asfixia si aplica; líquidos y vidrio con protección.
   Los requisitos exactos de México están en Seller Central → Ayuda → requisitos de envío y preparación: ábrelos
   para el tipo de producto antes de dar la lista final (no se pudieron verificar públicamente en dic 2026).
5. **Peligrosos (hazmat)**: baterías, aerosoles, inflamables, algunos cosméticos. Nunca supongas que no lo es
   porque el usuario no lo mencionó: pregúntalo y revisa la hoja de seguridad (SDS) del proveedor.
6. Preparar ≠ cumplir: un producto bien empacado puede seguir sin poder venderse (NOM, permisos, categoría
   restringida). Revisa `importar-china-a-mexico` antes.
7. Guarda foto de unidad y caja ya etiquetadas en el proyecto: sirve para reclamar al proveedor o a Amazon.

## Plan de envío en Seller Central

- Claude **no** crea el plan, no compra etiquetas de envío ni cambia ajustes: guía al usuario paso a paso (un paso
  y esperar) y revisa lo que el usuario le diga o muestre.
- Antes de confirmar: unidades por caja, medidas y peso de cada caja, etiqueta de caja de Amazon (una por caja,
  nunca reusar etiquetas de otro envío), cita de entrega si el transportista la pide.
- Si la mercancía viene de China: el plan se hace cuando ya está despachada en México (Amazon no recibe
  mercancía sin importar; ver `importar-china-a-mexico`).

## Cuándo reordenar (calculadora)

```bash
node "<skill>/scripts/reorden.mjs" --ventas-dia 8 --stock 420 --en-camino 0 \
  --produccion 20 --transito 35 --recepcion 10 --seguridad 14 --cobertura 60
```

- `transito` = China → aduana → liberado (incluye días de aduana). Marítimo suele ser semanas, no días: usa lo que
  el forwarder cotizó por escrito, más margen.
- `recepcion` = de que llega al almacén hasta que Amazon lo pone a la venta (en temporada alta tarda más).
- `ventas-dia`: promedio de los últimos 30 días; si hay estacionalidad, usa el mismo periodo del año anterior o
  la tendencia, y dilo.
- Quedarse sin stock baja el ranking y cuesta recuperarlo; sobrar cuesta almacén. El script da el punto medio;
  la decisión de comprar es del usuario (es dinero).

## Almacenamiento: lo que más se olvida

- **Oct–dic el almacén cuesta ~50% más** por dm³ (México, ver `amazon-costos-y-margen/datos`). No mandes de más
  en septiembre "por si acaso" sin hacer la cuenta.
- **Largo plazo**: recargo desde 181 días y fuerte desde 271. Revisa la antigüedad del inventario cada mes; a los
  150 días sin vender decide: promoción, liquidación, retiro (~MXN 10.70/u) o eliminación (~MXN 13/u).
- Mide el volumen real de la unidad empacada (dm³ = largo × ancho × alto en cm / 1000) y súmalo a la calculadora
  de margen con `--almacen` y `--meses`.

## Revisión mensual (5 minutos, guiada)

1. Días de stock por SKU (Seller Central → Inventario). ¿Alguno < punto de reorden? → corre `reorden.mjs`.
2. ¿Inventario con > 150 días? → plan de salida.
3. ¿Devoluciones o "no vendible"? → revisa motivo; puede ser problema de empaque.
4. Registra en `datos/envios.csv` lo que llegó y su costo real.

## Verifica antes de confiar

- Requisitos de preparación y límites de inventario: Seller Central México (cambian; ábrelos en la sesión).
- Tarifas de almacén: `amazon-costos-y-margen/datos/tarifas-amazon-mx.json` (fechado) o la página oficial.

## Fuentes (verificado dic 2026)

- Tarifas de almacenamiento y largo plazo: https://vender.amazon.com.mx/precios (almacén 15 may 2025)
- Logística de Amazon México (general): https://vender.amazon.com.mx/logistica-de-amazon
- Reglas de preparación por SKU, estados y evidencia: ideas de nexscope-ai/Amazon-Skills (MIT), sin sus cifras.
