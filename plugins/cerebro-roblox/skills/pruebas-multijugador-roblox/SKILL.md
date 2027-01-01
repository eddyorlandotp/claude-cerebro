---
name: pruebas-multijugador-roblox
description: "Simular una prueba en grupo de Roblox aunque estés solo: de 2 a 8 participantes simulados a la vez, Team Test, simular celular de gama baja y latencia o mala conexión. Multijugador, multiplayer test."
disable-model-invocation: true
arana: suspendida
---

# Probar con varios jugadores en Roblox

> **Skill propia del cerebro**, escrita con la documentación oficial de Roblox porque no se encontró una skill dedicada a esto. Las herramientas marcadas beta pueden cambiar: confirma en la página citada antes de depender de ellas.

Úsala antes de decir que algo "funciona con amigos". Jugar solo en Studio no prueba nada de esto: con un jugador no hay salas llenas, ni dos personas abriendo la misma puerta, ni alguien que entra tarde.

## Qué prueba cada modo

| Modo de Studio | Qué es | Sirve para | No prueba |
|---|---|---|---|
| **Test** / **Test Here** | Un jugador, con cliente y servidor separados | Lógica, ver con el botón Client/Server qué existe en cada lado | Nada entre jugadores |
| **Server & Clients** | Un servidor y hasta **8** clientes en tu PC (la documentación dice que 1 o 2 suelen bastar) | Lo que un jugador ve del otro, salas, muertes, puertas | Internet real, celulares reales, cuentas reales |
| **Party Simulator** | Grupos de amigos simulados, dentro de Server & Clients | Código que usa `PartyId` o `SocialService` | El viaje real entre lugares publicados |
| **New Team Test** | Cada colaborador entra desde su casa | Internet real y opinión de otra persona | Requiere que la otra persona sea colaboradora del juego |
| Juego publicado en privado | Lo que va a pasar de verdad | Teleport, compras, celular real | Errores detallados: se leen con F9 |

Un Team Test usa la versión guardada cuando empezó. Si cambiaste algo después, ciérralo y abre otro.

## Orden de trabajo

1. **Uno.** Que pase completo en Test, sin errores rojos en Output.
2. **Dos clientes.** Aquí salen casi todos los errores. Haz la lista de abajo.
3. **El grupo lleno** que permite el juego, hasta 8.
4. **Celular** en Device Simulator, en el grupo *Entry level*, con dos clientes.
5. **Internet malo** en Network Simulator.
6. **Gente real** en privado. Da una hoja con 5 cosas que probar, no "a ver qué tal".

No pases al siguiente si el anterior falló.

## Lista con dos clientes

Hazla mirando **las dos ventanas**, no una:

- [ ] Los dos aparecen en un lugar libre, no uno dentro del otro.
- [ ] B ve la animación de A, su linterna, y que se agacha.
- [ ] A abre una puerta: B la ve abierta. Los dos la abren al mismo tiempo: queda en un solo estado.
- [ ] Un objeto único lo toman los dos a la vez: solo uno se lo queda.
- [ ] El monstruo persigue a A y B lo ve en el mismo lugar. Luego cambia a B sin quedarse trabado.
- [ ] A muere: B sigue jugando, ve el cuerpo y el monstruo suelta a A.
- [ ] Un susto que es solo de A no se ve ni se oye en B.
- [ ] La voz o la escena de la historia le llega a los dos, aunque uno esté lejos.
- [ ] B sale a media partida: nada se queda esperándolo.
- [ ] B entra tarde: ve el estado actual (puertas, objetos, capítulo), no el del principio.
- [ ] Los dos mueren: la partida termina o reinicia, no se congela.
- [ ] En grupo, los objetivos cuentan una vez, no una por jugador.

Anota por cada falla: qué hizo A, qué vio A, qué vio B, qué dice Output. Azul es cliente, verde es servidor.

## Celular

- Device Simulator (beta) se activa en **File > Beta Features > New Device Simulator** y reiniciando Studio. Agrupa los teléfonos en *Flagship*, *Mid-range* y *Entry level*.
- Simula pantalla, toque y densidad. No imita la fuerza del teléfono: los FPS que veas son los de tu PC. El rendimiento se mide en un teléfono real.
- Revisa: que ningún botón tape a otro ni a la barra de Roblox, que se pueda correr y mirar a la vez, que se lea el texto, y que la oscuridad deje ver el camino con la pantalla a medio brillo.
- En un teléfono real abre la consola para ver la memoria. Si el juego se cierra solo, sospecha primero de memoria: texturas grandes y mapa cargado de más.

## Internet malo

Network Simulator (misma beta) solo afecta pruebas en Studio. Valores de ida por sentido, retraso / variación / pérdida:

| Preset | Servidor a jugador | Jugador a servidor |
|---|---|---|
| Home Wi-Fi | 30 ms / 12 ms / 0.20% | 30 ms / 15 ms / 0.30% |
| Standard Mobile (4G/LTE) | 45 ms / 20 ms / 0.40% | 55 ms / 30 ms / 0.50% |
| Bad Connection (3G) | 150 ms / 70 ms / 0.50% | 180 ms / 90 ms / 0.50% |

Los cambios no cuentan hasta picar **Apply**. Prueba mínimo *Standard Mobile*, y con *Bad Connection* mira:

- ¿El monstruo te mata cuando en tu pantalla ya te habías ido? Da margen al jugador en el servidor.
- ¿La puerta tarda en responder? Mueve la puerta en el cliente al instante y que el servidor confirme.
- ¿Algo depende de que dos mensajes lleguen en orden? Con `UnreliableRemoteEvent` no hay orden ni garantía.

## Que lo haga Claude

- Con el MCP oficial de Studio, Claude puede iniciar y detener la prueba, leer la consola y tomar capturas. Carga `cerebro-roblox:roblox-studio-mcp`.
- `StudioTestService:ExecuteMultiplayerTestAsync(n, args)` abre hasta 8 clientes desde un plugin, `AddPlayers` mete más a media prueba, `LeaveTest` saca a uno y `EndTest` termina. Límites de la documentación: solo desde un plugin, una prueba a la vez, nunca dentro de otra prueba. Solo funciona en Studio.
- Un jugador automático sirve para repetir un recorrido, no para juzgar si da miedo, si se entiende o si se oye bien.
- Reinicia la prueba después de cada cambio de código y repite **completo** el paso que falló, no solo el pedazo arreglado.

## Cómo reportarlo

Di siempre cuatro cosas: con cuántos jugadores, si eran simulados o personas, en qué dispositivo, y qué quedó sin probar. "Probado con 2 clientes simulados en la PC; falta celular real y viajar entre lugares" es un buen reporte. "Funciona en multijugador" no.

Publicar, invitar gente, dar permisos de colaborador o hacer compras de prueba espera el sí del usuario.

## Con qué se combina

- Fallas que solo salen en vivo: `cerebro-roblox:roblox-debugging`.
- Salas y viaje en grupo: `cerebro-roblox:roblox-teleport-matchmaking`.
- FPS y memoria: `cerebro-roblox:roblox-performance`.

## Fuentes (verificado dic 2026)

- Modos de prueba, Party Simulator, Team Test, servicios para automatizar: https://create.roblox.com/docs/studio/testing-modes
- Device Simulator: https://create.roblox.com/docs/studio/device-simulator
- Network Simulator: https://create.roblox.com/docs/studio/network-simulator
- `StudioTestService` y sus límites: https://create.roblox.com/docs/reference/engine/classes/StudioTestService
- Memoria: https://create.roblox.com/docs/studio/optimization/memory-usage
