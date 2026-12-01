---
name: amazon-costos-y-margen
description: Calcular el margen real de un producto en Amazon FBA importado - costo puesto (flete, IGI, DTA, aduana), comisión, FBA, almacén, anuncios, devoluciones e IVA, con calculadora y tarifas de Amazon México fechadas. Usa con margen, costos, rentable, FBA fees, ACOS de equilibrio.
disable-model-invocation: true
arana: suspendida
---

# Costos y margen real en Amazon

Lo que corrige: Claude dice "margen de 60%" restando solo el costo del proveedor al precio, olvida IGI, IVA,
anuncios y devoluciones, inventa tarifas FBA de memoria (o de EUA) y no avisa que las de México vienen con IVA.

## Regla de oro

**Ningún número de dinero sale de tu memoria.** Todo margen se calcula con el script de esta skill, con tarifas
tomadas de `datos/tarifas-amazon-mx.json` (fechado) o de la página oficial abierta hoy. Si el JSON tiene más de
3 meses (`verificado`), abre https://vender.amazon.com.mx/precios y actualízalo antes de recomendar comprar.

## La calculadora

Ubicación: carpeta de esta skill (`arana leer cerebro-amazon:amazon-costos-y-margen` imprime la ruta).

```bash
node "<skill>/scripts/margen.mjs" --ayuda
node "<skill>/scripts/margen.mjs" --precio 499 --costo 3.2 --tc 18.5 --flete 0.9 --arancel 35 \
  --aduana 6500 --unidades 300 --flete-local 3500 --comision 15 --fba 61.8 --almacen 1.1 --meses 2 --ppc 12
node "<skill>/scripts/margen.mjs" --archivo producto.json --json   # para guardar o comparar
```

Qué hace (explícaselo así al usuario la primera vez): "Suma todo lo que cuesta poner una unidad en el almacén
de Amazon y todo lo que te cobra Amazon por venderla; te dice cuánto te queda, el máximo que puedes gastar en
anuncios sin perder y el precio mínimo para tu meta de margen."

### De dónde sale cada dato (no inventes ninguno)

| Argumento | Fuente | Si no lo sabes |
|---|---|---|
| `--precio` | precio con IVA que vas a poner (mira los 10 primeros resultados) | rango: corre 2–3 precios |
| `--costo`, `--flete` | cotización del proveedor (USD) y del forwarder | pide cotización; no estimes "a ojo" |
| `--tc` | tipo de cambio del día (Banxico FIX) | usa uno conservador (más alto) |
| `--arancel` | tasa IGI de la fracción arancelaria, la confirma el agente aduanal | corre 0, 20 y 35 y muestra los tres |
| `--aduana` | honorarios + prevalidación + maniobras POR EMBARQUE | pide cotización a 2 agentes |
| `--comision` | `datos/tarifas-amazon-mx.json` → categoría (ojo con las de dos tramos por precio) | — |
| `--fba` | tabla oficial: tamaño × peso × banda de precio | mide y pesa la muestra empacada |
| `--almacen` | dm³ × tarifa del mes (oct–dic es más cara) | — |
| `--ppc` | TACOS esperado: 15–25% en lanzamiento, 8–12% estable [verifica con tus datos] | corre 10 y 20 |

- **Amazon México publica tarifas con IVA incluido**: el script ya lo maneja (`--tarifas-con-iva si`, default).
  Para Amazon.com (EUA): `--iva 0 --tarifas-con-iva no --comision-minima 0.30` y tarifas en USD con `--tc 1`.
- **Comisión mínima**: MXN 8 por unidad (a jun 2026). En productos baratos manda la mínima, no el %.
- **IVA**: el default supone que el usuario acredita IVA (RFC con actividad empresarial o RESICO con IVA). Si no
  tiene RFC o no acredita, usa `--iva-no-acreditable`: el IVA de importación y de tarifas se vuelve costo.

## Cómo presentar el resultado

Siempre tres escenarios en una tabla (base, malo, muy malo): sube IGI, baja precio 10% y sube anuncios.

| Escenario | Precio | Costo puesto | Utilidad/u | Margen | ACOS equilibrio |
|---|---|---|---|---|---|

Y después:
1. **Veredicto en una línea** (el script lo da): pierde / delgado (< 15%) / bajo la meta / sano.
2. **Flujo de efectivo**: el IVA de importación (16% sobre valor + IGI + DTA) se paga en el pedimento aunque
   sea acreditable; súmalo al dinero que el usuario necesita tener para el primer lote.
3. **Retenciones de la plataforma** (México 2026): Amazon retiene ISR 2.5% y 50% del IVA cobrado a personas
   físicas (100% y 20% ISR si no dio RFC). No son costo, pero bajan lo que le depositan. Fuente: LIF 2026 art. 25.
4. Qué datos fueron estimados y cuáles confirmados.

## Costos que siempre se olvidan

- Muestras y su envío; inspección en fábrica (si aplica); etiquetas FNSKU y empaque.
- Unidades de lanzamiento regaladas, promociones y cupones.
- Devoluciones no revendibles (3% default; en ropa y electrónicos suele ser más) [verifica con la categoría].
- Almacenamiento a largo plazo: desde 181 días hay recargo, fuerte desde 271 (ver JSON).
- Retiro (~MXN 10.70/u) o eliminación (~MXN 13/u) de lo que no se venda.
- Plan Profesional después del año 1 (MXN 75 o 600/mes según ventas) y, si vende en EUA, la cuenta unificada.
- Comisiones de conversión de moneda y del banco al pagar al proveedor en USD.

## Umbrales para decidir

- Margen neto < 15% con anuncios: **no** (un error de 5 puntos en IGI o anuncios lo vuelve pérdida).
- ROI < 50% en el primer lote: dinero inmovilizado meses para poca ganancia.
- ACOS de equilibrio < 20%: muy poco espacio para anunciar en el lanzamiento.
- Estos umbrales son prácticos, no reglas de Amazon: dilo así.

## Verifica antes de confiar

- Tarifas: abre la fuente oficial si el JSON tiene > 3 meses o si la categoría tiene tramos raros.
- IGI: nunca supongas; la fracción y su tasa las da el agente aduanal (los decretos de 2026 subieron muchas).
- Pruebas del script: `node --test` dentro de la carpeta del plugin.

## Fuentes (verificado dic 2026)

- Tarifas Amazon México: https://vender.amazon.com.mx/precios (logística actualizada 4 jun 2026; almacén 15 may 2025)
- Tarifas EUA 2026: https://sellercentral.amazon.com/help/hub/reference/external/G201411300
- Retenciones plataformas: https://www.diputados.gob.mx/LeyesBiblio/pdf/LIF_2026.pdf (art. 25-VI)
- IVA importación: https://www.diputados.gob.mx/LeyesBiblio/pdf/LIVA.pdf
- Ideas de fórmulas (ACOS de equilibrio, costos olvidados): nexscope-ai/Amazon-Skills (MIT); sus tarifas NO se usan (desactualizadas).
