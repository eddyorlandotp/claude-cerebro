---
name: opciones-para-futuros
description: Leer el mercado de opciones de BTC/ETH (Deribit) para decidir un trade de futuros - volatilidad implícita, DVOL, movimiento esperado, put/call, skew, max pain, vencimiento, gamma. Ajusta stop, meta y tamaño; no es señal de entrada.
disable-model-invocation: true
arana: suspendida
---

# Opciones para quien opera futuros

Lo que corrige: Claude "lee" las opciones de memoria ("el put/call está alto", "el max pain jala a 60k", "los
market makers están cortos gamma") sin traer un solo dato, y lo presenta como señal fuerte. Aquí: primero el
script con datos reales de Deribit, luego la lectura, y siempre qué tan confiable es cada cosa.

El usuario opera futuros de BTC (Binance Futures) con cuenta chica. **No opera opciones**: las usa para leer qué
espera el mercado. No le propongas comprar ni vender opciones si no lo pide.

## Primero los datos (nunca de memoria)

```bash
node "<skill>/scripts/opciones.mjs" resumen --moneda BTC                         # todo el panorama
node "<skill>/scripts/opciones.mjs" resumen --moneda BTC --vencimiento 25DEC26    # un vencimiento en particular
node "<skill>/scripts/opciones.mjs" movimiento --precio 60000 --iv 55 --dias 1    # solo la cuenta (sin red)
node "<skill>/scripts/opciones.mjs" stop --precio 60000 --stop 61050 --iv 55 --dias 1   # ¿el stop aguanta el ruido?
```

- API pública de Deribit, sin llaves, solo lectura. `--json` para pasarlo a otra herramienta. BTC y ETH.
- `resumen` da: índice, DVOL, movimiento esperado a 1 y 7 días, put/call (interés abierto y volumen 24 h, total y
  del vencimiento cercano relevante), max pain, 5 strikes con más interés abierto en calls y puts, skew simple y
  la lista de vencimientos. Cada bloque trae su hora UTC y la fuente.
- Por omisión analiza el vencimiento con más interés abierto de los próximos 40 días. "Cercano relevante" = el
  primero que tiene al menos 5% del interés abierto total (los diarios suelen ser chicos).
- Si falla la red, dilo tal cual. **No rellenes cifras** ni uses las de una consulta vieja sin decir su hora.
- Deribit publica el interés abierto con **8 h de retraso**: dilo cuando lo uses.

## Conceptos mínimos (explícalos así si el usuario pregunta)

- **Call**: contrato que gana si el precio sube por arriba de cierto nivel. **Put**: gana si baja de ese nivel.
- **Strike**: ese nivel de precio. **Vencimiento**: la fecha en que el contrato se liquida (en Deribit, 08:00 UTC).
- **Prima**: lo que cuesta el contrato. En Deribit las opciones de BTC se cotizan en BTC.
- **Volatilidad implícita (IV)**: cuánto movimiento anual "cobra" el mercado en la prima, en %. Más IV = el
  mercado espera más movimiento (y la protección cuesta más).
- **Interés abierto**: cuántos contratos siguen vivos (en BTC para opciones de BTC). El volumen es lo que se operó.

## Qué le sirve a quien opera futuros

**1. Volatilidad implícita y DVOL → movimiento esperado.** DVOL es el índice de Deribit de IV anualizada a 30 días.
Movimiento esperado = precio × IV × raíz(días/365). Es 1 desviación estándar: ~68% de las veces el precio queda
dentro, si la normal fuera cierta (no lo es del todo: colas gordas).
- Stop a menos de 1 movimiento esperado del plazo → lo toca el ruido. Usa `stop` para ver a cuántos
  movimientos está y la probabilidad aproximada de tocarlo.
- Meta de 3 o más movimientos esperados en el plazo → poco realista salvo noticia.
- DVOL alto contra sus días previos → reduce tamaño (mismo % de riesgo exige stop más amplio).

**2. Put/call.** Puts entre calls, por interés abierto (posiciones acumuladas) y por volumen 24 h (flujo
reciente). Arriba de 1 = más puts. No dice quién compró ni quién vendió: un put/call alto puede ser cobertura de
quien está largo, no apuesta bajista. Úsalo solo para notar cambios fuertes contra días anteriores.

**3. Skew.** El script compara la IV de puts ~10% abajo contra calls ~10% arriba del precio, del vencimiento
analizado (no usa delta: el endpoint del resumen no la trae). Diferencia positiva = se paga más por protegerse de
caídas. El risk reversal de 25 delta es la versión estándar; si lo citas de otra fuente, di cuál.
- Lectura: de qué lado está el miedo. Un skew muy cargado a puts y precio que no cae puede ser cobertura, no señal.

**4. Max pain y strikes grandes.** Max pain = el precio de liquidación donde los compradores de opciones de ese
vencimiento cobrarían menos en total. La idea de que el precio "se acerca" al max pain o a strikes con mucho interés
abierto cerca del vencimiento (efecto imán) es **una hipótesis con evidencia débil**: dilo así siempre. Los strikes
con mucho interés abierto sí sirven como niveles a vigilar.

**5. Vencimientos grandes.** Los mensuales (último viernes del mes) y trimestrales de Deribit vencen a 08:00 UTC y
concentran mucho interés abierto. Alrededor de esas horas la volatilidad suele cambiar: evita stops pegados y
revisa la lista de vencimientos del `resumen` antes de abrir un trade que cruce esa hora.

**6. Exposición gamma de los creadores de mercado.** La idea: si los que dan liquidez quedaron "cortos gamma",
para cubrirse compran cuando sube y venden cuando baja (amplifican); "largos gamma", al revés (frenan). **Con datos
públicos no se sabe quién está comprado o vendido**: cualquier cifra de gamma se estima con supuestos. No es
señal dura; si el usuario trae un gráfico de gamma de un tercero, dile que es un modelo, no un dato.

## Tabla de señales

| Señal | Qué sugiere | Confiable | Cómo se combina |
|---|---|---|---|
| Movimiento esperado 1 d / 7 d | Rango "normal" del plazo | media | Compara stop y meta; si el stop queda dentro, amplíalo y baja tamaño con `riesgo-y-diario-de-trading` |
| DVOL subiendo fuerte | Más movimiento por delante | media | Menor tamaño; plazo y metas en `probabilidades-de-operacion` |
| Put/call muy alto o muy bajo | Posicionamiento cargado de un lado | baja | Máximo un punto a favor o en contra en el marcador del usuario |
| Skew cargado a puts | Se paga más por protegerse de caídas | baja | Un punto; nunca contradice al marcador por sí solo |
| Strike con mucho interés abierto cerca | Nivel a vigilar | baja | Nota en el plan, no meta automática |
| Max pain | Hipótesis de imán al vencimiento | baja | Solo contexto; nunca razón de entrada |
| Vencimiento grande en menos de 48 h | Volatilidad alrededor de las 08:00 UTC | media | Evitar stops pegados; considerar esperar |
| Gamma estimada | Amplifica o frena (modelo) | baja | No usar como señal |

## Regla dura

Las opciones **ajustan tamaño, stop y meta, o suman un punto a favor o en contra**. Nunca son por sí solas la razón
para entrar. El veredicto sale de `decidir-una-operacion`, con la probabilidad de `probabilidades-de-operacion` y
el tamaño de `riesgo-y-diario-de-trading`.

Al reportar: cifra, hora UTC y "Deribit, API pública"; luego qué sugiere y su confiabilidad (baja o media). Ejemplo:
"DVOL 47.5 (11:00 UTC): movimiento esperado de 1 día ±2.5% (~$1,490). Tu stop está a 0.6 de eso: el ruido lo
puede tocar. Confiabilidad media."

## Qué NO hacer

- No recomendar comprar ni vender opciones a esta persona si no lo pide. Si lo pide, explica primero el riesgo.
- **Vender opciones descubiertas (sin cobertura) tiene pérdida ilimitada** en calls y enorme en puts.
- No prometer movimientos ("va a ir al max pain"). No dar recomendación personal de inversión.
- No inventar cifras de opciones ni de gamma. Sin datos del script, no hay lectura.
- No presentar la probabilidad del comando `stop` como exacta: es una normal sin tendencia, aproximación.
- No pedir llaves de API de Deribit ni de Binance: todo esto es público.

## Verifica antes de confiar

Si cambias el script o algo falla, revisa la documentación oficial de Deribit (abajo) con WebFetch: los nombres de
campos pueden cambiar. Comprueba la salida: el max pain debe quedar dentro del rango de strikes y las proporciones
put/call deben ser positivas. El usuario puede comprobarlo él mismo en https://www.deribit.com (sección de opciones).

## Fuentes (verificado dic 2026)

- API de Deribit, índice de métodos: https://docs.deribit.com/llms.txt y
  https://docs.deribit.com/_llms/production/api-reference/json-rpc-api.txt
- HTTP (GET con parámetros en la URL, formato de respuesta y errores): https://docs.deribit.com/articles/json-rpc-overview.md
- `public/get_book_summary_by_currency` (interés abierto con 8 h de retraso, `mark_iv`, `volume`):
  https://docs.deribit.com/api-reference/market-data/public-get_book_summary_by_currency.md
- `public/get_index_price`: https://docs.deribit.com/api-reference/market-data/public-get_index_price.md
- `public/get_volatility_index_data` (DVOL en velas):
  https://docs.deribit.com/api-reference/market-data/public-get_volatility_index_data.md
- `public/get_instruments` (`expiration_timestamp`, `strike`, `option_type`):
  https://docs.deribit.com/api-reference/market-data/public-get_instruments.md
- Los cuatro métodos están marcados "Public" y no piden autenticación (según esas páginas). Hora de vencimiento
  08:00 UTC y mensuales el último viernes: comprobados en `expiration_timestamp` de la API el 2 dic 2026
  (25DEC26, 29JAN27, 26FEB27, 26MAR27, 25JUN27, 24SEP27).
- DVOL = IV anualizada a 30 días: https://coindesk.com/markets/2021/03/31/crypto-options-giant-deribit-launches-bitcoin-volatility-index
  (la metodología oficial de Deribit: sin verificar).
- Max pain como imán y gamma de creadores de mercado: sin fuente seria verificada; por eso se tratan como hipótesis.
