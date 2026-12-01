---
name: analisis-tecnico-y-volumen
description: Análisis técnico sin humo para cripto, forex y acciones - estructura y tendencia, soportes y resistencias, varias temporalidades, volumen y VWAP, indicadores con propósito, y probar un setup antes de creerle. Usa con análisis técnico, gráfica, soporte, resistencia, tendencia, volumen, RSI, velas.
disable-model-invocation: true
arana: suspendida
---

# Análisis técnico y volumen

Lo que corrige: Claude encuentra "patrones" en cualquier gráfica, apila 6 indicadores que dicen lo mismo, ignora
el volumen y la temporalidad mayor, y presenta una lectura como certeza. El análisis técnico ordena escenarios y
ubica dónde la idea queda invalidada; no predice.

## Orden de lectura (siempre el mismo)

1. **Temporalidad mayor primero** (diario o 4 h): ¿tendencia alcista (máximos y mínimos más altos), bajista o
   rango? Opera a favor de la mayor o, si es rango, en sus extremos.
2. **Niveles**: zonas (no líneas exactas) donde el precio reaccionó varias veces; máximos y mínimos previos del día,
   semana y mes; números redondos en cripto. Más toques con rechazo = zona más relevante.
3. **Temporalidad de entrada** (15 m / 5 m): ¿qué tiene que pasar para entrar? (cierre de vela arriba de la zona,
   retesteo, falla del rompimiento). Escribe el disparador antes de que pase.
4. **Invalidación**: el precio exacto donde la idea ya no aplica = stop. Sin invalidación clara, no hay operación.
5. **Meta**: siguiente zona relevante en contra; calcula R y corre `probabilidades-de-operacion`.

## Volumen (la confirmación que casi siempre falta)

- Rompimiento con volumen claramente mayor al promedio reciente = más creíble; sin volumen = sospechoso.
- Volumen creciente en contra de la tendencia o velas largas con mucho volumen y poco avance = posible agotamiento.
- **VWAP** (precio promedio ponderado por volumen del día): referencia intradía; arriba = compradores en control.
- En cripto el volumen se reparte entre exchanges y hay volumen inflado en algunos: compara con exchanges grandes.
- Forex spot no tiene volumen centralizado: el "volumen" de la plataforma es del bróker (ticks); úsalo con cautela.

## Indicadores: pocos y con propósito

- Uno de tendencia (medias móviles de 20/50/200 o su pendiente), uno de momento (RSI o MACD) y el volumen. Más que
  eso suele repetir la misma información.
- RSI > 70 no significa "vender": en tendencia fuerte se queda alto. Las divergencias avisan, no disparan.
- Ningún indicador sustituye a la estructura y a la invalidación.

## Probar un setup antes de creerle

- Define el setup con reglas que una computadora pueda revisar (entrada, stop, meta, plazo).
- Pruébalo en historia con costos (comisiones, spread, deslizamiento) y en datos que no usaste para diseñarlo.
  Para cripto/Solana ver `senales-y-backtesting` (cerebro-solana); para un plan concreto,
  `probabilidades-de-operacion`.
- Para probarlo con velas reales sin pegarlas al contexto: `datos-de-mercado` (`mercado.mjs backtest`, con
  costos y 70/30 dentro/fuera de muestra). Para volatilidad, horas activas y caídas, lee `mercado.mjs resumen`
  en vez de pedir velas crudas; cita siempre la fecha de la última vela.
- Desconfía de un setup que solo funciona con parámetros muy exactos (sobreajuste) o con menos de 30 operaciones.

## Cómo entregar un análisis

Tabla corta: temporalidad mayor (tendencia y zona), niveles clave, escenario alcista (disparador, stop, meta, R),
escenario bajista, qué invalidaría cada uno, y la probabilidad calculada. Terminar con: "Es un análisis, no una
recomendación; la decisión y el tamaño son tuyos".

## Qué NO hacer

- No afirmar direcciones con certeza ("va a subir"). Escenarios con condiciones.
- No dibujar patrones con nombre (cabeza y hombros, banderas) sin verificar con reglas y volumen.
- No usar capturas de pantalla como datos: pide los niveles o usa velas reales (`probabilidad.mjs` las baja).

## Fuentes (verificado dic 2026)

- Práctica estándar de análisis técnico (estructura, niveles, multitemporalidad, VWAP); escáner por patrones y
  reglas de entrada inspirados en trader-scanner y trader-entry de Jakeschincariol/day-trader-skill (MIT).
