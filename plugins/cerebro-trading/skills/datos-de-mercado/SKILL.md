---
name: datos-de-mercado
description: Base local de velas (cripto, forex, acciones, DEX) - bajar una vez, consultar sin red, resumen corto en vez de velas crudas, backtest con costos y fuera de muestra, correlación. Usa con velas, datos históricos, OHLCV, backtest, candles.
disable-model-invocation: true
arana: suspendida
---

# Datos de mercado (base local de velas)

Lo que corrige: Claude vuelve a bajar las mismas velas en cada análisis, pega cientos de velas crudas en el
contexto, cita precios de memoria y hace backtests sin comisiones ni prueba fuera de muestra. Aquí la PC hace el
trabajo: las velas se bajan **una vez** a SQLite, se consultan en local y Claude lee un **resumen de ≤60 líneas**.

## Qué es (explícaselo así la primera vez)

"Guardo las velas en una base de datos en tu computadora. La primera vez tarda unos segundos por símbolo; las
siguientes solo baja lo nuevo. Luego saco un resumen corto (volatilidad, horas en que más se mueve, caídas) y puedo
probar reglas con costos. No se conecta a tu cuenta ni opera: solo lee datos públicos."

- Base: `${XDG_STATE_HOME:-~/.local/state}/cerebro-trading/mercado.db` (`--db otra.db` para usar otra).
- Necesita Node con `node:sqlite` (22.13 o más nuevo); si falta, el script lo dice en una línea.
- **Todo es bajo demanda**: cada comando corre y termina. Nada de demonios, tareas programadas ni watchers; si el
  usuario quiere datos al día, se corre `actualizar` cuando se va a analizar.

## Comandos

```bash
S="<skill>/scripts/mercado.mjs"
node "$S" bajar --simbolo BTCUSDT --intervalo 1h --desde 2025-01-01            # Binance spot (auto)
node "$S" bajar --simbolo BTCUSDT --intervalo 1h --fuente binance-futuros --funding
node "$S" bajar --simbolo USDMXN=X --intervalo 1h                              # Yahoo (auto)
node "$S" bajar --simbolo solana:<direccion_del_pool> --intervalo 15m          # GeckoTerminal (auto)
node "$S" actualizar                     # pone al día todas las series que ya sigues
node "$S" estado                         # qué hay, desde/hasta, filas, huecos, tamaño
node "$S" resumen --simbolo BTCUSDT --intervalo 1h --dias 60
node "$S" backtest --simbolo BTCUSDT --intervalo 1h --regla ruptura-rango --rango 24 --lado ambos --sl 1.5 --tp 3 --plazo 48
node "$S" correlacion --simbolos BTCUSDT,ETHUSDT,SOLUSDT,USDMXN=X --intervalo 1d --dias 180
node "$S" exportar --simbolo BTCUSDT --intervalo 5m --desde 2026-11-01 --csv velas.csv
```

Todos aceptan `--json`; `--ayuda` muestra todas las opciones. Formatos de símbolo y catálogo probado:
`datos/simbolos.json`.

- **`bajar`**: incremental. Guarda qué rangos ya revisó y solo pide lo que falta (antes o después de lo que hay).
  Pagina, espera entre peticiones, respeta `Retry-After` en 429, se detiene en 418 (IP bloqueada) y lo bajado
  queda guardado: volver a correrlo sigue donde se quedó. Solo guarda velas **ya cerradas**.
- **`actualizar`**: el comando de cada sesión de análisis. Barato si ya está al día (una petición por serie).
- **`estado`**: antes de analizar, para saber hasta qué fecha hay datos. Huecos: en cripto cualquier vela faltante;
  en Yahoo solo faltas de más de 4 días (noches, fines de semana y feriados son normales).
- **`exportar`**: CSV `t,o,h,l,c,v` (compatible con `probabilidad.mjs --archivo`). No lo pegues al contexto.
- **`resumen`**, **`backtest`**, **`correlacion`**: solo leen la base local; si falta la serie, dicen qué `bajar`.

## Reglas

1. **Antes de bajar, revisa `estado`**. Si ya hay datos, `actualizar` o `bajar` con el mismo intervalo: no
   repitas descargas ni escribas tu propio fetch de velas.
2. **Nunca pegues velas crudas al contexto.** Lee `resumen` (o `--json` de un comando y extrae lo necesario).
3. **Siempre di la fecha de la última vela** junto a cualquier precio ("60,953.91, cierre de la vela de 09:00
   UTC del 1 dic 2026"). Nunca cites precios de memoria ni digas "precio actual" de datos guardados.
4. **Un backtest nunca es promesa.** Preséntalo como "así le fue a esta regla en estos datos, con estos costos".
5. **Nunca** pidas, guardes ni conectes llaves de API de exchanges o brókers, ni coloques órdenes. Este skill solo
   lee endpoints públicos.
6. Antes de agregar una fuente o endpoint nuevo, verifica la doc oficial (Context7 si está, o WebFetch) y la
   respuesta real con una sola petición; no adivines parámetros.

## Cómo leer `resumen`

- Primera línea: fuente, intervalo, cuántas velas y rango de fechas. Segunda: último precio **con su fecha**.
- **Cambio 1/7/30 d** contra el cierre de hace 1, 7 y 30 días.
- **Volatilidad**: ATR14 por vela y diario (en % del precio) y percentiles 50/80/95 del rango diario. Un stop más
  chico que el rango p50 se toca casi cualquier día por ruido.
- **Días al alza** y **caída máxima** (de pico a valle, con fechas) dentro de la ventana.
- **Por día de la semana** (días UTC) y **por hora** (UTC y CDMX): rango medio, retorno medio, % de velas al alza y
  volumen relativo (1.00 = promedio). Sirve para saber *cuándo* se mueve; un retorno medio por hora de ±0.05%
  con ~50% al alza es ruido, no patrón.
- **Movimientos diarios más grandes** con fecha: crúzalos con `datos/eventos-que-mueven.json` (Fed, Banxico, CPI…).
- **Huecos**: si hay, dilo; un hueco en medio de la ventana sesga ATR y caídas.

## Cómo leer `backtest`

Reglas disponibles: `hora-fija` (entra a la hora `--hora` en `--zona`, default UTC), `ruptura-rango` (cierre arriba
o abajo del rango de las `--rango` velas previas) y `cruce-medias` (`--rapida`/`--lenta`). Entra en la apertura de la
vela siguiente a la señal; una posición a la vez; sale por stop, meta o `--plazo` velas.

- **Conservador**: si una vela toca stop y meta, cuenta como stop; si abre más allá del stop, sale en la apertura.
- **Costos incluidos**: `--comision` (default 0.1% por lado, supuesto: pon la del usuario) y `--deslizamiento` por
  lado. `--funding` suma la tasa real de funding guardada (solo series de `binance-futuros`; el largo paga si es
  positiva). La línea "Costos" dice cuánto R cuesta cada operación.
- Resultados en **total, dentro de muestra (primer 70%) y fuera de muestra (30% final)**: operaciones, acierto,
  expectativa en R, factor de ganancia, caída máxima en R, peor racha (las cuentas vienen de `riesgo.mjs`).
- **Veredicto**: compara el acierto contra el equilibrio 1/(1+R) y contra el equilibrio con costos, pero manda la
  **expectativa**: salidas por plazo ganan menos que R. Avisa si hay < 30 operaciones o si fuera de muestra no
  confirma. Si dice "fuera de muestra no confirma", la regla no está probada: no ajustes parámetros hasta que salga
  bonita (eso es sobreajuste). Si quieres variar parámetros, decide antes cuáles y reporta todos los intentos.

## Límites de cada fuente (a dic 2026; verifica antes de depender de esto)

| Fuente | Qué da | Límites |
|---|---|---|
| Binance spot | klines 1m–1d de pares de Binance | 1000 velas/petición, peso 2; 429 = frenar, 418 = IP bloqueada 2 min–3 días |
| Binance USDⓈ-M | klines de perpetuos + funding | klines hasta 1500 (se usan 1000); funding 1000/petición, cada 8 h en BTCUSDT (00/08/16 UTC) |
| Yahoo (no oficial) | forex, índices, futuros, acciones EUA y BMV | 1m ~30 días, 5m/15m ~60 días, 1h ~730 días, 1d décadas; sin 4h; sin volumen en forex; puede cambiar sin aviso |
| GeckoTerminal | pools de DEX (memecoins de Solana) | sin llave ~5 llamadas/min (el script espera 12 s); solo 180 días; velas sin operaciones no existen (huecos normales) |

- Yahoo y GeckoTerminal recortan solos el rango pedido y lo avisan. Para memecoins usa la dirección del **pool** con
  más liquidez, no la del token.
- Velas de Yahoo para acciones: horas de mercado solamente; la vela diaria se guarda hasta el día siguiente.

## Integración

- `probabilidades-de-operacion`: `probabilidad.mjs --fuente local` toma las velas de esta base (y baja solo lo que
  falte de los últimos 60 días). Úsalo cuando ya sigues ese símbolo.
- `riesgo-y-diario-de-trading`: el backtest reusa sus estadísticas; el tamaño de posición sigue saliendo de ahí.
- Horarios de mercado verificados: `datos/sesiones.json`. Eventos que mueven el precio y dónde ver sus fechas:
  `datos/eventos-que-mueven.json` (sin fechas: búscalas el día que las necesites).

## Cómo lo comprueba el usuario

`node "$S" estado` muestra cada serie con su última vela; `node --test` en `plugins/cerebro-trading` corre las
pruebas sin red. Para ver un precio contra la fuente, abre la gráfica del exchange en la misma vela y hora UTC.

## Fuentes (verificado dic 2026)

- Binance spot klines: https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints
- Binance límites, 429/418, Retry-After: https://developers.binance.com/docs/binance-spot-api-docs/rest-api/limits
- Binance USDⓈ-M klines: https://developers.binance.com/docs/derivatives/usds-margined-futures/market-data/rest-api/Kline-Candlestick-Data
- Binance funding: https://developers.binance.com/docs/derivatives/usds-margined-futures/market-data/rest-api/Get-Funding-Rate-History
- GeckoTerminal sin llave: https://docs.coingecko.com/docs/keyless-public-api · OHLCV de pool:
  https://docs.coingecko.com/reference/pool-ohlcv-contract-address (el límite de 180 días se vio en la respuesta real)
- Yahoo Finance chart (`query2.finance.yahoo.com/v8/finance/chart/`): no oficial y sin documentación; los límites
  por intervalo se midieron contra la API el 1 dic 2026.
- Método de "stop antes que meta" y equilibrio 1/(1+R): igual que `probabilidades-de-operacion`
  (Jakeschincariol/day-trader-skill, MIT).
