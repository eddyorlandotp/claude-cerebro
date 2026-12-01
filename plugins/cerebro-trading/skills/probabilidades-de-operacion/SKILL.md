---
name: probabilidades-de-operacion
description: Antes de entrar a un trade, medir con velas reales qué tan probable es tocar la meta antes que el stop (Monte Carlo + repaso histórico) en cripto, forex o acciones. Usa con probabilidad, entrada, stop, meta, take profit, vale la pena el trade, R.
disable-model-invocation: true
arana: suspendida
---

# Probabilidades de una operación (meta antes que stop)

Lo que corrige: Claude opina "se ve alcista, buena entrada" sin números, pone metas que el precio casi nunca
alcanza en el plazo y no compara la probabilidad con lo que la operación necesita para no perder.

**Úsala cada vez que el usuario plantee una operación con entrada, stop y meta** (o pida dónde ponerlos): es un
cálculo de segundos y cambia la conversación de opiniones a números.

## Qué hace (explícaselo así la primera vez)

"Tomo las velas de las últimas semanas del mismo activo, simulo 10,000 veces cómo podría moverse el precio en
las próximas horas usando movimientos reales de la misma hora del día, y cuento cuántas veces toca primero tu meta
y cuántas tu stop. Luego reviso qué pasó las veces que se hizo lo mismo en el pasado. No adivina el futuro: te
dice si tu plan es razonable para cómo se ha movido el precio."

## Cómo correrla

```bash
node "<skill>/scripts/probabilidad.mjs" --simbolo BTCUSDT --stop 59000 --meta 62000            # cripto (Binance)
node "<skill>/scripts/probabilidad.mjs" --simbolo SOL-USD --stop 140 --meta 152 --barras 72     # cripto (Yahoo)
node "<skill>/scripts/probabilidad.mjs" --simbolo EURUSD=X --stop 1.0790 --meta 1.0870         # forex (Yahoo)
node "<skill>/scripts/probabilidad.mjs" --simbolo AAPL --stop 228 --meta 236 --barras 60        # acciones (Yahoo)
node "<skill>/scripts/probabilidad.mjs" --simbolo BTCUSDT --lado venta --stop 61500 --meta 58500  # corto
```

- `--entrada` default = último precio; `--barras` = plazo en velas (48 × 5 min = 4 h); `--intervalo 15m|1h` para
  plazos de días; `--json` para guardar el resultado. Datos públicos gratis (Binance, Yahoo); no pide llaves.
- Si el símbolo ya está en la base local (`datos-de-mercado`, `mercado.mjs estado`), usa `--fuente local`: lee de
  ahí y baja solo lo que falte de los últimos 60 días, sin repetir descargas (`--db` para otra base).
- Memecoins de Solana o tokens sin par en Binance/Yahoo: baja el pool con `datos-de-mercado` (GeckoTerminal,
  símbolo `solana:<pool>`) y usa `--fuente local --simbolo solana:<pool>`; o `--archivo velas.csv` (t,o,h,l,c).

## Cómo leer el resultado

- **R** = cuánto ganas a la meta por cada 1 que arriesgas al stop. **Punto de equilibrio = 1 / (1 + R)**: con R 2
  la meta debe llegar primero en más de 33% de los casos que tocan un lado; con R 1, en más de 50%.
- **Veredicto**: compara esa tasa contra el equilibrio. "Casi un volado" o "cerca del equilibrio" = sin ventaja
  estadística por movimiento; "se inclina al stop" = el plan pide algo que el precio rara vez hace en ese plazo.
- **Dos líneas de Monte Carlo**: "Con la tendencia reciente" usa los movimientos tal cual (hereda si el precio
  vino bajando o subiendo ~60 días); "Sin tendencia (solo volatilidad)" quita la deriva promedio de cada franja
  horaria. Si difieren más de 5 puntos, el script lo dice: la ventaja (o desventaja) de un lado viene solo de la
  tendencia y desaparece si esta cambia. Reporta ambas; no vendas como ventaja lo que es tendencia. El veredicto usa
  la de tendencia y menciona la neutral; `--sin-tendencia` imprime solo la neutral.
- **"Ninguno" alto** = el plazo es corto para esas distancias: o el precio decide al final, o hay que ajustar plazo
  o niveles.
- **Repaso histórico**: si contradice al Monte Carlo, dilo (el mercado de las últimas semanas cambió de carácter).
- **R promedio cerca de 0** es lo normal: sin una ventaja real (noticia, flujo, patrón probado), el precio no
  regala expectativa. Que el usuario lo vea así evita sobreoperar.

## Reglas

1. Corre el cálculo **antes** de opinar sobre una entrada. Muestra la tabla: meta primero, stop primero, ninguno,
   R, equilibrio, veredicto, repaso histórico.
2. Si el veredicto es contra el plan, propón ajustar (stop por estructura, meta más cercana o plazo mayor) y vuelve a
   correrlo; no cambies niveles solo para que "salga bonito".
3. Sigue con el tamaño de posición (`riesgo-y-diario-de-trading`): una buena probabilidad con tamaño exagerado
   sigue siendo mala operación.
4. Nunca lo presentes como predicción ni recomendación personal de inversión. La decisión, y la orden, son del
   usuario. Claude no ejecuta operaciones ni se conecta con llaves de exchange con permiso de operar.
5. Limitaciones que siempre se dicen: no ve noticias ni eventos (resultados, datos macro, desbloqueos de tokens);
   usa solo ~60 días de velas; mercados con huecos (acciones fuera de horario, fines de semana en forex) se simulan
   solo dentro de horario.

## Fuentes (verificado dic 2026)

- Método (bootstrap por franja horaria, stop antes que meta en la misma vela, equilibrio 1/(1+R), umbrales 5 y 15
  puntos): trader-timemachine de Jakeschincariol/day-trader-skill (MIT), reescrito en Node y generalizado a cripto y
  forex. https://github.com/Jakeschincariol/day-trader-skill
- Datos: API pública de velas de Binance (https://api.binance.com/api/v3/klines) y gráfica de Yahoo Finance (no
  oficial; puede cambiar o limitar).
