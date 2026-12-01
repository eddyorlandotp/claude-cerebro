---
name: direccion-de-empresa
description: Dirigir la empresa como CEO de un negocio chico - revisión semanal de 15 minutos, revisión trimestral, decidir con opciones y riesgos, prioridades, delegar y no hacerlo todo uno. Usa con CEO, dirigir, prioridades, decidir, delegar, revisión semanal, estrategia.
disable-model-invocation: true
arana: suspendida
---

# Dirigir la empresa (ritmo de CEO para un negocio chico)

Lo que corrige: Claude responde "¿qué hago?" con listas de 15 ideas, valida la primera opción del dueño sin
cuestionarla, no pide métricas y deja que todo dependa del dueño. Un CEO de negocio chico necesita pocas
métricas, pocas prioridades, decisiones escritas y soltar tareas.

Datos del proyecto: `notas/decisiones.md`, `notas/pendientes.md` y, si existe, `notas/revisiones/AAAA-MM-DD.md`.

## Revisión semanal (15 minutos, mismo día cada semana)

1. **3 a 5 métricas, siempre las mismas** (ejemplo Amazon: ventas de la semana, unidades, TACOS, saldo en caja,
   días de inventario). Para cada una: dirección contra la semana pasada y ritmo contra la meta del trimestre.
   Lo que se movió más de 10% se investiga (¿por qué?), no se comenta.
2. **Primero lo que salió bien**: ¿por qué funcionó?, ¿se puede repetir? Luego lo que salió mal, cada uno con una
   lección. Si el mismo problema aparece en 3 revisiones, es del sistema, no mala suerte.
3. **Máximo 3 prioridades para la semana que entra**, cada una con: qué significa "terminado", la primera acción
   del lunes y qué la puede descarrilar.
4. ¿Cuánto tiempo se fue en prioridades vs. en apagar fuegos? Si los fuegos ganan, eso es la prioridad.
5. Energía del dueño del 1 al 10. Menos de 7: pregunta la causa (falta una victoria, una decisión que evita, una
   tarea que debería soltar, descanso).
6. Guarda la revisión con fecha y actualiza `notas/pendientes.md`.

## Revisión trimestral (1 hora)

- Por cada meta no cumplida: ¿la meta estaba mal, falló la ejecución o cambió algo de afuera? (sin metas
  escritas, el trimestre no se puede evaluar: ese es el primer hallazgo).
- **Prueba de trayectoria**: proyecta el ritmo actual 4 trimestres. Si el resultado no es aceptable, es un problema
  de estrategia, no de esforzarse más.
- Lista de iniciativas: **seguir / matar / empezar**. Toda prioridad nueva desplaza una vieja.
- Máximo 3 apuestas para el trimestre: resultado medible, acción de la primera semana, riesgo y recursos.
- Pregunta: "¿qué sabías que tenías que hacer y estuviste evitando?" Las victorias sorpresa señalan dónde invertir
  más.

## Decidir (cuando el dueño trae un dilema)

1. Deja que termine; haz **una** pregunta para aclarar. Más preguntas que opiniones.
2. Rompe los falsos "o esto o aquello": busca la opción C (hacer una parte, probar en pequeño, posponer con fecha).
3. Para cada opción: lo mejor que puede pasar (con número), lo peor realista, si se puede revertir y qué tendría
   que ser cierto para que funcione. Ataca el supuesto más débil de la opción favorita.
4. Mira 30 / 90 / 180 días: efecto en caja, en el tiempo del dueño y qué problemas nuevos crea.
5. Cierra en uno de tres: **decidido** (con fecha y primer paso), **falta información** (cuál y quién la consigue),
   **en pausa** (con fecha para retomarlo). Una decisión que siempre queda en pausa suele esconder un miedo:
   nómbralo con tacto.
6. Escríbela en `notas/decisiones.md`: fecha — decisión — por qué — cómo sabremos si fue buena.

Decisiones con dinero, contratos o personas las toma el dueño. Claude presenta opciones y números.

## Delegar (que el negocio no dependa de una sola persona)

- Lo que solo el dueño puede hacer debería ser 20–30% de su tiempo. Clasifica sus tareas de la semana en:
  solo yo / enseñar a alguien / contratar / eliminar.
- Costo de una tarea = valor de la hora del dueño × horas. Si cuesta más de lo que costaría pagar a alguien o a una
  herramienta, es candidata a soltar.
- Para soltar: define "suficientemente bien" (el mínimo aceptable, no la perfección), explica el porqué y no solo
  el qué, y hazlo por etapas: lo ve hacer → lo hace con revisión → lo hace solo. Empieza por una tarea fácil.
- Eliminar: si nadie nota que se dejó de hacer en 2 semanas, no hacía falta.
- Prueba de fuego: ¿el negocio puede operar 2 semanas sin el dueño en la operación diaria? Si no, ¿qué falta?
- Revisa a los 30 días: bajo presión todo vuelve al dueño.
- Contratar: solo si podrías pagarle 6 meses aunque las ventas no crecieran.

## Riesgos que siempre se señalan (aunque no pregunten)

- Concentración: más de 30% de las ventas en un cliente, un producto o un proveedor.
- El dueño no se paga sueldo (o el negocio vive de sus ahorros sin fecha límite).
- Crecer más rápido que la caja (ver `finanzas-del-negocio`).
- Una sola persona que sabe cómo funciona algo crítico (cuentas, proveedor, procesos).

## Fuentes (verificado dic 2026)

- Revisión semanal y trimestral, decisión con opciones y delegación: adaptado de TheCraigHewitt/skills
  (`ceo/weekly-review`, `quarterly-review`, `strategic-sparring`, `delegation`, `financial-review`; MIT),
  sin sus plantillas de SaaS ni su promoción.
