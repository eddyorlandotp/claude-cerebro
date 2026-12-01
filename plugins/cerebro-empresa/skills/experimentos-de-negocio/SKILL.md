---
name: experimentos-de-negocio
description: Probar varias ideas de negocio en pequeño, medir, escalar la que gane y apagar el resto - hipótesis, tope de gasto, plazo, criterio de corte, ranking con calculadora. Usa con probar negocios, experimento, escalar, matar idea.
disable-model-invocation: true
arana: suspendida
---

# Experimentos de negocio (probar barato, decidir con números)

Lo que corrige: Claude se enamora de la idea del usuario, arma planes enormes antes de tener una sola venta,
no fija cuándo parar, cambia la meta cuando los resultados no llegan y mezcla "va bien" con "tengo ventas".
Aquí cada idea es un experimento pequeño con tope de gasto, plazo y criterio de corte escritos antes de empezar.

Calculadora: `scripts/experimentos.mjs`. Plantilla: `plantillas/experimentos.csv` (copiar a
`datos/experimentos.csv`). Para validar la idea antes: `validar-idea` (cerebro-negocio). Caja: `finanzas-del-negocio`.

## Regla de oro: una persona aprueba cada paso con dinero o cara pública

El usuario pidió probar varios negocios, repetir el que gane y apagar los otros. Claude diseña, calcula y
recomienda; **nunca** gasta dinero, abre cuentas, publica anuncios o contenido, ni escala por su cuenta. Cada gasto,
cuenta nueva, compra, publicación o mensaje a clientes lo aprueba el usuario con un sí claro en el chat, caso por caso.
Escalar también necesita aprobación: sube el tope y se escribe de nuevo la tarjeta del experimento.

## Antes de empezar: qué se pregunta

1. ¿Cuánto dinero total puedes perder sin que duela (tope del portafolio) y cuántas horas por semana tienes?
2. ¿Qué ideas hay y qué conocimiento o ventaja tienes en cada una?
3. ¿En qué país y moneda se vende, y quién cobra los impuestos? (ver `empresa-internacional` si es otro país.)

El tope total se reparte: máximo una fracción pequeña por experimento (por ejemplo, ninguno más de 1/4 del tope del
portafolio; la fracción la decide el usuario). Guarda siempre una reserva sin comprometer.

## La tarjeta del experimento (todo escrito antes de gastar)

| Campo | Qué va | Ejemplo de forma (no dato) |
|-------|--------|----------------------------|
| id | clave corta | E1 |
| hipotesis | "Si hago X, entonces Y, medido por Z" | "Si ofrezco A por mensaje, consigo 3 clientes de pago" |
| presupuesto | tope duro de gasto en dinero | monto en tu moneda |
| inicio / fin | plazo con fecha de decisión | AAAA-MM-DD |
| metrica y meta | una sola medida de éxito y el valor que significa éxito | "clientes de pago" y la meta |
| criterio de corte | cuándo se apaga sin discutir | "si al cumplir la mitad del plazo no hay ninguna venta" |
| criterio de escala | cuándo se duplica | meta cumplida y ROI mayor al umbral |
| responsable | quién lo mueve | nombre |

Reglas: una sola métrica principal; la meta no se cambia a media prueba (si cambia, es otro experimento); la
hipótesis debe poder fallar; el tope incluye tu tiempo si lo valoras (anota las horas aparte).

## Diseñar el experimento más pequeño

- Menor inversión que dé una respuesta: pre-venta, página simple, oferta manual por mensaje, producto de prueba en
  pequeño. Se vende antes de construir.
- Pruebas con clientes reales y dinero real (venta o pre-pago), no solo "me interesa" o "me gusta".
- Duración suficiente para que haya datos: el mínimo de días lo decides con el tipo de negocio (el script usa 14
  como valor inicial y es ajustable con `--min-dias`).
- Cuidado con el sesgo: amigos y familia compran por cariño; cuenta aparte lo que venga de tu círculo.

## Calculadora y veredictos

```bash
node "<skill>/scripts/experimentos.mjs" datos/experimentos.csv --roi-escalar 0.5 --roi-cortar 0 --min-dias 14
```
Columnas: `id,hipotesis,presupuesto,gastado,ingresos,inicio,fin,metrica,meta,valor,estado`. `--hoy AAAA-MM-DD` fija la
fecha. ROI = (ingresos - gastado) / gastado. Imprime ranking con ROI, días restantes y veredicto:
- **escalar**: llegó a la meta y su ROI llega al umbral `--roi-escalar`.
- **seguir**: hay datos, dentro de plazo, ninguna regla de corte ni de escala aplica todavía.
- **cortar**: gastó más que su tope, venció sin llegar a la meta, o a media vida tiene ROI bajo `--roi-cortar`.
- **sin datos suficientes**: lleva menos de `--min-dias` días o no hay valor medido (no se decide con ruido).
Los umbrales son del usuario; propón los valores, explica qué significan y anótalos en el registro. El ROI no ve
tiempo ni caja: antes de escalar revisa también el flujo de efectivo y la capacidad (`operaciones-y-procesos`).

## Revisión semanal (15 minutos, mismo día)

1. Actualiza gastado, ingresos y valor de cada experimento con datos reales (extractos, plataforma), no de memoria.
2. Corre la calculadora y lee el ranking.
3. Por cada experimento: veredicto, razón en una frase y siguiente acción con fecha. Los "seguir" sin acción
   concreta pasan a "sin datos".
4. Decide qué se apaga hoy (los "cortar" se apagan; no se les da "una semana más" sin criterio nuevo escrito).
5. Anota decisiones en `datos/registro-experimentos.md`: fecha, experimento, decisión, por qué, qué se aprendió.

## Regla para duplicar la apuesta

Escala solo si se cumplen todas: meta cumplida con clientes reales (no solo tu círculo); ROI sobre el umbral
durante más de una ventana de medición; las ventas se repiten y no dependen de un solo cliente o un golpe de
suerte; el margen sigue bien al subir costos (publicidad, envío, soporte); hay capacidad de cumplir y caja
para el siguiente paso. Escala en pasos (por ejemplo, subir el tope un escalón y volver a medir), no de golpe.
Al escalar, el experimento sube de categoría: nuevo presupuesto, nueva meta, nueva fecha, y se vuelve proceso
(`operaciones-y-procesos`).

## Apagar bien

- Apagar es parte del método: libera dinero, tiempo y atención para el que funciona.
- Para cada uno que se apaga: estado `cortado`, qué se aprendió (la lección), qué se recupera (inventario,
  cuentas, suscripciones por cancelar) y qué compromisos quedan. El usuario cancela suscripciones y cuentas.
- No resucites un experimento cortado sin una hipótesis nueva y una tarjeta nueva.
- Celebra el aprendizaje; un corte temprano barato es un buen resultado, no un fracaso.

## Escala y país

- **Micro**: 2 o 3 experimentos a la vez como máximo (cada uno consume tiempo del dueño), hoja CSV y revisión
  semanal. Topes pequeños y plazos de 3 a 6 semanas.
- **Pyme**: portafolio con responsable por experimento, presupuesto de innovación separado, revisión mensual con
  dirección, criterios de escala ligados a capacidad y margen.
- **Grande / corporativo**: stage-gates, comités de inversión, medición de canibalización y riesgo de marca. El
  presupuesto y la aprobación son formales; esta skill ordena la tarjeta y el ranking.
- **Otros países e idiomas**: en cada experimento anota país, moneda e impuestos aplicables y valida lo legal con
  un profesional (`empresa-internacional`). El ROI se calcula en una sola moneda con tipo de cambio y fecha anotados.

## Qué NO hacer

- No gastar dinero, comprar, abrir cuentas, lanzar anuncios, publicar ni escribir a clientes por tu cuenta; todo
  con aprobación explícita del usuario en cada caso.
- No subir el presupuesto de un experimento ni cambiar su meta o fecha para evitar cortarlo.
- No declarar "ganador" con una sola venta, con ventas de familiares ni sin datos reales.
- No inventar resultados, gastos o ingresos para llenar el CSV: si no hay dato, queda vacío y el veredicto es
  "sin datos suficientes".
- No tratar el veredicto de la calculadora como orden: es una recomendación que decide el usuario.

## Fuentes (verificado dic 2026)

- Método de experimentos pequeños con hipótesis, tope, plazo y criterio de corte: práctica estándar de
  validación de negocio (enfoques de producto mínimo viable y de portafolio de apuestas).
- ROI = (ingresos - gasto) / gasto: definición estándar. Los umbrales de la calculadora (0.5, 0, 14 días) son
  valores iniciales de trabajo, no cifras de industria.
