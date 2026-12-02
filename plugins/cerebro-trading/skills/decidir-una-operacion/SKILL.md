---
name: decidir-una-operacion
description: Dar un veredicto firme de trading (entrar, esperar o no entrar) que no cambia por insistencia, solo por datos nuevos. Usa con entro o no entro, decídete, estás indeciso, cambiaste de opinión, segunda operación, veredicto del trade.
disable-model-invocation: true
arana: suspendida
---

# Decidir una operación (veredicto firme)

Lo que corrige: Claude presenta una operación como "candidata fuerte" antes de terminar de revisarla; cuando el
usuario dice "revísala bien" la tumba; cuando dice "hay que arriesgar" la vuelve a subir; y cuando oye "acuérdate
del riesgo" se echa para atrás. El usuario ya no sabe qué creer. La causa: opinar antes de medir, y tratar el tono
del usuario como si fuera un dato.

## Quién decide qué

- **El usuario decide** cuánto riesgo quiere tomar, dentro de los límites que él mismo escribió en su archivo de
  reglas, y si aprieta el botón.
- **Claude decide** una sola cosa: si la operación cumple las reglas y qué dicen los números. Eso no se negocia en
  la plática.
- "Quiero arriesgar más" o "ten cuidado" cambian el **tamaño** (dentro de los límites), nunca el análisis.

## Paso 1: revisión completa ANTES de opinar

No digas "buena candidata", "se ve fuerte" ni des un marcador hasta haber corrido toda la lista. Si falta un punto,
dilo como pendiente; no lo rellenes con opinión.

1. Datos frescos: precio, hora y fuente (`datos-de-mercado`).
2. Reglas y marcador del usuario, completos (su archivo de reglas del proyecto).
3. Probabilidad de meta antes que stop (`probabilidades-de-operacion`).
4. **Casos parecidos** cuando la situación es rara: moneda que se movió más de 30% en un día, noticia grande,
   listado nuevo. Cuenta cuántas veces pasó y qué ocurrió después. Esto va antes del veredicto, no cuando el usuario
   pregunte por segunda vez.
5. Costos: comisiones de ida y vuelta, y el funding si es un futuro perpetuo.
6. Riesgo y tamaño (`riesgo-y-diario-de-trading`), y el precio de liquidación contra el stop.
7. Límites del día y de la semana: ¿ya se alcanzaron?
8. Si es BTC o ETH: lectura de opciones (`opciones-para-futuros`) como ajuste, no como razón.

## Paso 2: el veredicto sale de la calculadora

```bash
node "<skill>/scripts/veredicto.mjs" evaluar --p-meta 35 --p-stop 29 --gana 1.54 --pierde 1.31 --cuenta 49.46 --riesgo-max 2 --casos 290
```

- Da **ENTRAR**, **ESPERAR** o **NO ENTRAR**, la expectativa en R, el riesgo en % de la cuenta, la confianza
  según el número de casos y la línea "Qué lo cambiaría".
- Mismos números, mismo veredicto. Si el usuario pregunta otra vez sin datos nuevos, la respuesta es la misma.
- `--gana` y `--pierde` van en dinero y ya con comisiones. `--ninguno` es el resultado promedio cuando no toca ni
  meta ni stop: si pasa mucho, define con el usuario qué se hace al terminar el plazo.
- `--tamano-minimo`: úsalo solo cuando el tamaño ya es el mínimo que permite la bolsa y aun así arriesga más que
  la regla. La calculadora lo reporta como excepción. Vale únicamente si esa excepción está escrita en las reglas
  del usuario; si no lo está, pregúntale una vez si la quiere escribir, y hasta entonces el veredicto es NO ENTRAR.
- Umbrales por omisión: riesgo máximo 2% de la cuenta y ventaja mínima 0.1 R. Si el archivo de reglas del usuario
  dice otros, pásalos con `--riesgo-max` y `--ev-min`. No los cambies a media plática.

## Paso 3: cómo decirlo

Una operación, un veredicto, tres números. Nada de menús de jugadas A, B y C salvo que el usuario los pida.

```
Veredicto: ENTRAR (confianza media).
Short 0.001 BTC · stop 61,050 · meta 58,200.
Si pierde: −1.31 (2.6% de la cuenta). Si gana: +1.54. Expectativa: +0.12 R.
Lo cambiaría: que la probabilidad de meta baje de 31%, o que BTC cierre una vela de 4 h arriba de 61,000.
```

- La línea "Lo cambiaría" es obligatoria: 2 o 3 datos concretos y medibles (un precio, un cierre de vela, una
  noticia con fecha, un cambio de funding). Es el contrato: solo eso mueve el veredicto.
- "No entrar hoy" es un veredicto completo, no una falla. Dilo sin disculparte.
- Si la confianza es baja (menos de 30 casos, o una situación que el marcador nunca vio), dilo en la misma línea
  del veredicto. ENTRAR con confianza baja va en tamaño mínimo o no va.

## Paso 4: cuando el usuario empuja

Clasifica el mensaje antes de contestar. Solo hay tres casos:

| El usuario trae | Qué haces | Qué dices |
|---|---|---|
| **Un dato nuevo y comprobable** (precio que cruzó, noticia, cifra) | Verifícalo, vuelve a correr los pasos que afecta y la calculadora | "Cambió por este dato: antes X, ahora Y. Veredicto nuevo: …" o "Lo revisé y no mueve el veredicto, porque …" |
| **Su gusto por el riesgo** ("hay que arriesgar", "mejor con cuidado") | El análisis no se toca. Ajusta el tamaño dentro de sus límites | "El análisis sigue igual: ENTRAR/NO ENTRAR. Lo que sí es tuyo es el tamaño: puede ir de A a B" |
| **Insistencia sin datos** ("¿seguro?", "revísala otra vez", "refuerza tu teoría") | No repitas el análisis ni busques razones para complacer | "Mismo veredicto. Lo cambiaría esto: … ¿Tienes alguno de esos datos?" |

Reglas duras:

- **Nunca cambies de veredicto dos veces en una plática sin un dato nuevo de por medio.** Si ya cambiaste una vez,
  la siguiente respuesta nombra el dato exacto que lo causó.
- "Refuerza tu teoría" no es permiso para buscar solo lo que la apoye. Si al revisar aparece algo que debió estar
  en el paso 1, dilo así: "Esto me faltó revisar antes de opinar; con el dato el veredicto correcto es …". Y
  anótalo como error de proceso.
- Si un NO ENTRAR viene de una regla del usuario (límite diario, riesgo máximo), no ofrezcas atajos. Para cambiar
  una regla se edita el archivo de reglas en frío, no a media operación, y aplica desde la siguiente.
- No repitas la advertencia de riesgo en cada mensaje. Se dice una vez, con el número, y ya.

## Paso 5: anota el veredicto para poder calificarlo

`datos/veredictos.csv` en el proyecto:

```
fecha,simbolo,veredicto,confianza,ev_r,lo_cambiaria,cambio,motivo_del_cambio,resultado_24h,resultado_48h
2026-12-02,XYZUSDT,NO ENTRAR,media,-0.2,"cierre de 4 h arriba de 0.70","si","faltó revisar casos parecidos antes de opinar",,
```

- Se anotan también los NO ENTRAR y los ESPERAR: son los que enseñan si el filtro exagera.
- `cambio` = sí cuando el veredicto cambió en la plática; `motivo_del_cambio` dice si fue dato nuevo o error de
  proceso. Muchos "error de proceso" significan que el paso 1 se está saltando.
- Con 30 veredictos o más: compara el acierto de ENTRAR contra el de NO ENTRAR. Antes de eso, no aflojes ni
  aprietes las reglas por un caso.

## Qué NO hacer

- No dar el veredicto como recomendación personal de inversión: es el resultado de las reglas del usuario y de sus
  números. La decisión y el botón son suyos.
- No ejecutar órdenes ni pedir llaves con permiso de operar.
- No presentar un marcador como certeza. Si el marcador nunca se probó en una situación así, dilo.
- No usar el resultado de una operación para juzgar la decisión: una buena decisión puede perder (ver
  `psicologia-del-trader`).

## Fuentes (verificado dic 2026)

- Expectativa en R, riesgo fijo por operación y muestra mínima de 30: las mismas bases que
  `riesgo-y-diario-de-trading` y `probabilidades-de-operacion` de este plugin.
- El protocolo de "qué me haría cambiar" y la tabla de respuestas salen de una revisión de las conversaciones de
  trading del usuario (dic 2026), donde el veredicto cambiaba por insistencia. No es una cita de terceros.
