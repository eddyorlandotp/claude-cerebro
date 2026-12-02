---
name: riesgo-y-diario-de-trading
description: Gestión de riesgo para operar cripto, forex o acciones - tamaño de posición por % de la cuenta, lotes en forex, límites diarios, apalancamiento, y diario de operaciones con estadísticas (acierto, expectativa en R, rachas). Usa con cuánto compro, tamaño de posición, lotes, apalancamiento, diario de trading.
disable-model-invocation: true
arana: suspendida
---

# Riesgo y diario de trading

Lo que corrige: Claude dice "entra con 30% de la cuenta", ignora el apalancamiento, no pregunta cuánto se puede
perder y juzga una estrategia por las últimas 5 operaciones. El riesgo se decide antes de entrar, con números.

## Las reglas (escríbelas con el usuario en su archivo de reglas)

1. **Riesgo por operación**: un % fijo de la cuenta que se pierde si pega el stop. Práctica común: 0.5–1%
   (máximo 2%). La calculadora rechaza más de 5%.
2. **Límite diario y semanal**: por ejemplo, 3% en el día o 3 pérdidas seguidas → se deja de operar ese día.
   10% en la semana → pausa y revisión.
3. **El stop va donde la idea queda invalidada** (estructura del precio), no donde "duele menos". Primero el stop,
   luego el tamaño: nunca al revés.
4. **Apalancamiento**: no cambia cuánto pierdes si el tamaño está bien calculado; cambia qué tan cerca estás de la
   liquidación. Revisa siempre el precio de liquidación contra el stop: debe estar mucho más lejos.
5. Nada de promediar a la baja una pérdida sin plan escrito, ni mover el stop para alejarlo.
6. Dinero que el usuario necesita (renta, deudas, el negocio) no se opera.

## Calculadoras

```bash
node "<skill>/scripts/riesgo.mjs" posicion --cuenta 20000 --riesgo 1 --entrada 60500 --stop 59900 --comision 0.1 --apalancamiento 5
node "<skill>/scripts/riesgo.mjs" forex --cuenta 2000 --riesgo 1 --stop-pips 25 --valor-pip 10
node "<skill>/scripts/riesgo.mjs" diario datos/diario.csv
```

- `posicion`: cuántas unidades para perder exactamente el % elegido (incluye comisiones de ida y vuelta) y el
  margen necesario; avisa si no alcanza el margen.
- `forex`: lotes estándar y microlotes; el valor del pip depende del par y de la moneda de la cuenta — confírmalo en
  la plataforma del bróker (en pares con USD al final y cuenta en USD, ~10 por lote estándar).
- Antes de operar, combina con `probabilidades-de-operacion`: probabilidad razonable + tamaño correcto.
- El veredicto final (entrar, esperar o no entrar) sale de `decidir-una-operacion`: no cambia por insistencia, solo
  por datos nuevos. Si el usuario quiere recuperar una pérdida o mover el stop, ve `psicologia-del-trader`.
- ¿El stop es razonable? `datos-de-mercado` (`mercado.mjs resumen`) da ATR y rango diario p50/p80/p95: un stop
  menor que el rango típico se toca por ruido. Su `backtest` usa estas mismas estadísticas (en R) con costos.

## Diario de operaciones (sin diario no hay mejora)

CSV en el proyecto (`datos/diario.csv`):

```
fecha,simbolo,lado,entrada,stop,salida,cantidad,comision,setup,nota
2026-12-02,BTCUSDT,compra,60500,59900,61700,0.01,0.12,ruptura rango,esperé cierre de vela
```

- Una línea por operación, incluyendo las malas y las que rompieron las reglas (columna `nota`).
- Estadísticas: tasa de acierto, **expectativa en R** (R promedio: lo que se gana o pierde por cada unidad
  arriesgada), R de ganadoras y perdedoras, factor de ganancia, peor racha y caída máxima.
- **Menos de 30 operaciones = ruido.** No cambies de estrategia por 5 pérdidas; revisa si se siguieron las reglas.
- Revisión semanal: ¿qué setup da expectativa positiva?, ¿qué errores se repiten?, ¿se respetó el límite diario?

## Qué NO hacer

- No dar recomendaciones personales de inversión ("compra X"). Claude calcula, explica riesgos y ayuda a seguir
  las reglas que el usuario eligió.
- No conectar ni pedir llaves de API de exchanges o brókers con permiso de operar o retirar. No ejecutar órdenes.
- No prometer rendimientos. La mayoría de quienes hacen trading de corto plazo pierden dinero: dilo cuando el
  usuario aumente riesgo o tamaño.

## Fuentes (verificado dic 2026)

- Tamaño por riesgo fijo, expectativa en R y diario: práctica estándar de gestión de riesgo; presupuesto y límites
  inspirados en trader-budget y trader-risk de Jakeschincariol/day-trader-skill (MIT).
- Seguridad de llaves y fondos: ver `seguridad-cripto-personal` (cerebro-cripto) y `secretos-y-llaves`.
