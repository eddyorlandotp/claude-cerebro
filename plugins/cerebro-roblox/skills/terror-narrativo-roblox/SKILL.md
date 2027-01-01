---
name: terror-narrativo-roblox
description: "Que un juego de Roblox dé miedo de verdad: tensión y alivio, sustos que no cansan, monstruo que acecha y se hace esperar, escondites, silencio, muertes y capítulos de la historia. Horror pacing, stalker, jumpscare."
disable-model-invocation: true
arana: suspendida
---

# Terror narrativo en Roblox

> **Skill propia del cerebro**, escrita porque no se encontró una buena de terror para Roblox que se pudiera copiar. Los datos de Roblox salen de su documentación; los principios de diseño, de las fuentes del final. Lo marcado **(arranque)** es un número para empezar a probar, no una medida: se ajusta jugando.

Úsala al diseñar o corregir una escena, un susto, un monstruo, un mapa o el sonido de un juego de terror. No cubre la técnica de cada sistema: al final dice qué skill cargar para eso.

## Regla 0: qué se juzga

- Una escena da miedo cuando alguien que no la conoce la juega y lo siente. Que el código corra no lo prueba. Di siempre si la escena la jugó una persona o solo se revisó.
- No enseñes arte provisional como avance de terror: bloques y luz pareja matan el efecto y dan una lectura falsa. Prueba el recorrido con bloques, y juzga el miedo con la luz y el sonido puestos.
- Antes de tocar una escena, lee qué pasa antes y después. El miedo depende del orden.

## La curva: subir, soltar, subir más

Sin descanso la gente se acostumbra; sin golpe, deja de creer en la amenaza. Trabaja con cinco estados:

| Estado | Qué siente el jugador | Qué haces |
|---|---|---|
| Calma | Puede respirar | Historia, explorar, hablar, algo de humor. Nada de monstruo |
| Inquietud | Algo no cuadra | Un detalle cambiado, un sonido lejano, una luz que falla |
| Amenaza | Sabe que está cerca | Pasos, respiración, puerta que se mueve. Todavía no se ve |
| Golpe | Persecución, susto o muerte | Corto y claro. Se ve bien quién y por dónde |
| Alivio | Se salvó o entendió algo | Lugar seguro de verdad, al menos hasta que termina su escena |

Escribe cada capítulo como una tabla antes de programarlo:

| Momento | Estado | Dura (arranque) | Qué se oye | Qué se ve | Qué hace el jugador | Qué aprende de la historia |
|---|---|---|---|---|---|---|

Revísala con estas preguntas:

1. ¿Hay dos golpes seguidos sin alivio? Separa o quita uno.
2. ¿Hay más de unos 4 minutos sin subir de estado? (arranque) Mete inquietud, no un susto.
3. ¿Cada mecánica (esconderse, linterna, agacharse) se enseña en calma antes de que de ella dependa vivir?
4. ¿El clímax tiene un respiro justo antes?
5. ¿Algún lugar que se presentó como seguro deja de serlo? Úsalo una sola vez en la historia: después ya nadie confía en ninguno.

## Sustos

- El susto es el final de una espera. Prepáralo con dos señales honestas (un sonido y un cambio visible) que solo se entienden después.
- No repitas el mismo mecanismo: si ya salió algo de un clóset, el siguiente clóset se abre vacío.
- Alterna tres tipos: **el que pasa** (algo cruza y se va), **el que ya estaba** (lo ves y lleva rato ahí) y **el que te toca** (persecución o muerte). El tercero, el menos usado.
- No tapes la pantalla con una imagen y un grito. Cansa, y el jugador culpa al juego, no al monstruo.
- Nunca quites el control más de unos 2 segundos sin que pase algo que valga la pena (arranque).
- Destellos: menos de tres por segundo, y respeta `GuiService.ReducedMotionEnabled` para bajar temblor y parpadeo.
- En grupo, decide quién lo ve. Un susto que solo vive uno y los demás no creen vale más que uno para todos. Si es de uno, córrelo en su cliente; si cambia el mundo (una puerta, una muerte), lo decide el servidor.

## El monstruo: dos cerebros

El patrón mejor documentado es el de *Alien: Isolation*. Separa dos partes:

- **Director (servidor).** Sabe dónde están todos. No ataca ni le pasa al monstruo la posición exacta: le da una **zona** donde buscar. Lleva un medidor de presión que sube cuando el monstruo está cerca, a la vista o puede llegar rápido, y baja con la distancia. Al llegar al tope, manda al monstruo lejos.
- **Monstruo.** Solo actúa con lo que ve y oye. Se le puede engañar.

Reglas para que se sienta justo:

1. **No aparece encima de nadie.** Antes de colocarlo, comprueba para todos los jugadores: distancia mínima, fuera del cono de la cámara y con pared de por medio (raycast). Si no hay lugar que cumpla, no lo coloques.
2. **No se esfuma a la vista.** Se va caminando, por una puerta, o cuando nadie lo mira.
3. **Avisa antes de atacar.** Entre que te detecta y te persigue hay un gesto y un sonido, de medio segundo a un segundo (arranque).
4. **Persigue a la última posición vista**, no a la actual. Al perderte, busca ahí y alrededor, y luego se rinde.
5. **Usa dos distancias**: empieza a perseguir a una y se rinde a otra mayor. Con una sola, parpadea entre los dos estados.
6. **Un jugador muerto no le enseña nada.** Cambia sus hábitos por avance de la historia, para que nadie descubra un truco barato muriendo.
7. **Ruta imperfecta a propósito**: a veces regresa, se detiene, escucha. Una patrulla en círculo es un rompecabezas, no un depredador.
8. **Raya de tiempo para el atorado**: si en unos 2 segundos no avanza, recalcula; si falla dos veces, retíralo a una zona donde nadie lo vea.

Muéstralo poco. La primera vez entero debe ser un momento de la historia. Antes: sonido, sombra, rastro, parte del cuerpo.

Si es muy grande, su alcance viene de su forma: se agacha, mete la mano, rompe la puerta. Avisa con el entorno (polvo, vidrio, suelo) antes de llegar.

### Que se mueva como algo vivo

- Decide primero el **peso**. Un cuerpo pesado arranca lento, tarda en frenar y da pocos pasos largos. Un cuerpo ligero corrige mucho.
- La cadera manda y el resto llega tarde: cadera, pecho, cabeza, brazos. Si todo se mueve junto, parece muñeco.
- El pie que pisa no resbala. Ajusta la velocidad de la animación a la del cuerpo antes de tocar las poses.
- Lo inquietante sale de **una** regla rota, no de diez: la cabeza que no deja de mirarte, una pausa donde nadie se pararía, un paso que no corresponde. Lo demás, creíble.
- Haz primero las poses clave y míralas como imágenes fijas. Una pose mala no la salva el movimiento.

## Escondites

- Cada uno tiene un costo: ves poco, oyes fuerte o no puedes salir rápido.
- El monstruo debe poder revisar alguno, y avisar antes de hacerlo. Un escondite siempre seguro acaba con el miedo; uno que falla al azar, con la confianza.
- Si entras a la vista del monstruo, te saca. Es la regla que la gente espera.
- Reparte de modo que desde cualquier punto de la persecución haya uno a unos segundos corriendo, y que no se vea desde todos lados.

## Mapas que dan miedo y se pueden jugar

- Mide con el personaje real, no con el plano: puerta, pasillo, mesa y silla con un jugador caminando, corriendo y siendo perseguido. Un pasillo angosto asusta; uno donde te atoras enoja.
- En zonas de persecución deja siempre dos salidas o una vuelta. Los callejones sin salida solo donde no hay persecución.
- Antes de una revelación pon una esquina: que no se vea desde la entrada.
- Cambia de escala. Después de un lugar apretado, uno enorme. Un mapa donde todo mide igual no da nada.
- Lo familiar mal puesto asusta más que lo raro: una silla de frente a la pared, una cama recién usada, un juguete solo.
- Una pieza de historia por cuarto. Diez no se leen.
- La oscuridad esconde **detalles**, no el camino. El jugador debe saber a dónde puede ir aunque no quiera. Marca el camino con luz, no con paredes invisibles.
- La linterna tiene que servir: si sin ella se ve todo, sobra; si con ella no se ve la salida, estorba.

## Sonido

Es la mitad del miedo, y en celular la mitad que mejor sobrevive.

- **Capas**: lugar (viento, zumbido eléctrico), cosas (puerta, gota, madera), jugador (pasos, respiración), monstruo, voces. Cada una con su propio control de volumen.
- **El silencio es una señal.** Baja el ambiente uno o dos segundos antes de la amenaza. Úsalo también a veces sin que pase nada.
- El monstruo se oye antes de verse, y por el sonido se sabe por dónde viene.
- Pasos del jugador bajos: si tapan al monstruo, quitan miedo.
- Varias tomas de cada sonido repetido, con un poco de variación de tono y volumen. El mismo crujido tres veces suena a juego.
- Las voces mandan: baja música y ambiente mientras alguien habla.
- En Roblox usa los objetos de audio nuevos (`AudioPlayer`, `AudioEmitter`, `AudioListener`, `Wire`); la documentación ya desaconseja `Sound`. Para que las paredes apaguen el sonido y rebote en los cuartos existe la simulación acústica: `AcousticSimulationEnabled` debe estar en `true` en `SoundService`, en el `AudioEmitter` **y** en el `AudioListener`.
- `AudioEmitter:GetAudibilityFor(listener)` da de 0 a 1 por distancia y ángulo, **sin contar paredes**. Sirve de base para que el monstruo "oiga", pero la pared la revisas tú.
- Nadie aprueba un sonido sin oírlo. Si no puedes oírlo, dilo y pásalo a una persona.

## Sangre, muertes y edad

Según la guía de clasificación de Roblox (revisa la página antes de publicar, cambia):

- **Mild**: miedo leve, violencia leve repetida, mucha sangre **no realista**.
- **Moderate**: miedo moderado, violencia moderada, **poca** sangre realista.
- **Restricted**: violencia fuerte y mucha sangre realista; solo para mayores de 18 con edad verificada.

Decide la etiqueta **antes** de diseñar las muertes: el cuestionario se contesta por lo más fuerte que haya en el juego. Una muerte asusta más por lo que se entiende que por lo que se ve: sonido, silueta, cámara que se queda quieta. Contestar el cuestionario y declarar la edad le toca al usuario.

## Cooperativo

- El miedo baja con más gente. Separa al grupo con tareas, no con paredes que caen.
- Da información distinta a cada uno, para que se necesiten.
- Al que muere, algo que hacer o que ver. Mirar una pantalla negra 10 minutos saca gente del juego.
- Mide la escena con una persona, con dos y con el grupo lleno: con uno suele ser imposible y con el grupo, trivial. Ajusta por cantidad de jugadores.

## Antes de decir "ya quedó"

1. La escena está en la tabla de la curva, con su alivio.
2. El monstruo no apareció a la vista ni encima en 10 intentos seguidos, con uno y con dos jugadores.
3. Se puede huir por dos lados, o es una muerte de la historia y se entiende por qué.
4. Con los gráficos en el nivel más bajo todavía se ve el camino y todavía asusta.
5. Alguien que no la conocía la jugó. Anota dónde se rio, dónde se atoró y dónde dejó de caminar.
6. Dices qué se probó, con cuántos jugadores, y qué no.

## Con qué se combina

- Luz y niebla: `cerebro-roblox:roblox-lighting`. Su look `horror` es un punto de partida ajeno, no una receta.
- Que el monstruo no se atore: `cerebro-roblox:roblox-npc-ai`. Cámara y temblor: `cerebro-roblox:roblox-camera`.
- Escenas contadas con cámara: `cerebro-roblox:roblox-cinematics`. Movimiento del cuerpo: `cerebro-roblox:roblox-character-motion`.
- Audio que no se oye o se corta: `cerebro-roblox:roblox-audio`.
- Probar en grupo y en celular: `cerebro-roblox:pruebas-multijugador-roblox`.

## Fuentes (verificado dic 2026)

- Objetos de audio: https://create.roblox.com/docs/audio/objects
- `AudioEmitter` y `SoundService` (simulación acústica, `GetAudibilityFor`): https://create.roblox.com/docs/reference/engine/classes/AudioEmitter y https://create.roblox.com/docs/reference/engine/classes/SoundService
- Clasificación de contenido: https://create.roblox.com/docs/production/promotion/content-maturity
- Director y monstruo por separado, medidor de presión, sin trampas: https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation
- Tensión y alivio, sustos que se gastan: https://www.gamedeveloper.com/design/the-balancing-act-of-tension-in-horror-game-design
- Ideas adaptadas, en palabras propias: peso y poses clave de `TayHD/game-agent-skills` (MIT-0); dos distancias y última posición vista de `gamedev-skills/awesome-gamedev-agent-skills` (Apache-2.0); objeto familiar mal puesto de `arjun988/blender-skills` (MIT).
