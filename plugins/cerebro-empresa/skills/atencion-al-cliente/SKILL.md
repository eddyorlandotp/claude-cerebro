---
name: atencion-al-cliente
description: Montar el sistema de atención al cliente - canales, tiempos de respuesta, macros, severidad, política de devoluciones, escalamiento, quejas a mejoras de producto, CSAT/NPS. Usa con soporte, reclamo, queja, reembolso, devolución, customer support.
disable-model-invocation: true
arana: suspendida
---

# Atención al cliente (un sistema, no respuestas sueltas)

Lo que corrige: Claude contesta cada queja como un caso aislado con tono servil ("lamentamos mucho las molestias"),
promete reembolsos o plazos que no puede cumplir, no distingue un mensaje urgente de uno trivial, inventa políticas
y no cierra el ciclo: la queja se resuelve pero nunca llega al producto. Aquí el soporte tiene reglas escritas,
tiempos medidos y un registro que alimenta mejoras.

Datos del proyecto: `datos/registro-casos.csv` (plantilla en `plantillas/registro-casos.csv`) y
`datos/politica-devoluciones.md` (plantilla en `plantillas/politica-devoluciones.md`).
Redacción de cada mensaje: usa `comunicacion-profesional` (claro, sin emojis, sin relleno).

## Antes de empezar: contexto que se pregunta

1. ¿Qué vendes y dónde? (tienda propia, marketplace, servicio, local físico). Si es marketplace, la plataforma
   fija tiempos y reglas de devolución: se cumplen primero, tu política va debajo de la suya.
2. ¿Cuántos mensajes recibes por semana y quién los atiende? (el dueño solo vs. un equipo cambia todo).
3. ¿En qué país(es) y idioma(s) están tus clientes? Los derechos del consumidor dependen del país (ver "Escala y país").

## Paso 1: canales

- Elige pocos canales y atiéndelos todos. Un canal que no se contesta es peor que no tenerlo.
- Una sola bandeja o un solo lugar donde se anota todo (aunque sea una hoja). Si un cliente escribe por dos
  canales, es un solo caso.
- Cada canal con horario visible y tiempo de respuesta prometido. No prometas "24/7" si no es cierto.
- Cada canal tiene un uso: mensajería para dudas rápidas; correo para casos con evidencia (fotos, facturas);
  teléfono solo si hay quien conteste.

## Paso 2: objetivos de tiempo de respuesta

Los objetivos los fija el dueño según su capacidad; propón estos como punto de partida y márcalos como supuesto:

| Severidad | Qué es | Primera respuesta | Resolución objetivo |
|-----------|--------|-------------------|---------------------|
| 1 Crítica | Cobro duplicado, producto peligroso, fraude, cliente sin servicio | mismo día, de inmediato | 24–48 h |
| 2 Alta | Producto defectuoso o pedido que no llegó | 1 día hábil | 3 días hábiles |
| 3 Media | Duda de envío, factura, cambio de datos | 1 día hábil | 3 días hábiles |
| 4 Baja | Sugerencia, pregunta general | 2 días hábiles | sin plazo duro |

Mide la mediana y el peor 10% de la primera respuesta, no el promedio. Si no se cumple el objetivo 2 semanas
seguidas, el problema es capacidad o proceso: dilo antes de proponer "contestar más rápido".

## Paso 3: triage por severidad

Al leer un mensaje, clasifica en este orden y escríbelo en el registro:
1. ¿Hay riesgo de seguridad, dinero cobrado de más o fraude? Severidad 1 y se avisa al dueño ya.
2. ¿El cliente no recibió lo que pagó o lo recibió inservible? Severidad 2.
3. ¿Tiene solución con información o un cambio simple? Severidad 3.
4. Todo lo demás, severidad 4.
Un cliente que amenaza con reseña pública o autoridad no sube la severidad por sí solo; se atiende con el mismo
orden y rapidez, y se escala a una persona si hay amenaza legal.

## Paso 4: macros y plantillas (con reglas)

- Macro = borrador de respuesta con huecos `[nombre]`, `[pedido]`, `[fecha]`. Se personaliza siempre la primera
  línea con lo que el cliente dijo.
- Estructura de cualquier respuesta: (1) qué entendiste del problema en una línea, (2) qué haces y para cuándo,
  (3) qué necesitas del cliente, si algo, (4) siguiente contacto. Sin emojis, sin "estimado cliente" genérico,
  sin tres disculpas. Una disculpa concreta basta: "El pedido llegó tarde; eso no debió pasar."
- Macros mínimas: pedido retrasado, producto defectuoso, solicitud de devolución, cobro duplicado, factura,
  producto agotado, queja de servicio, cierre de caso.
- Prohibido en una macro: prometer un plazo o reembolso que no está en la política, culpar al cliente o a la
  paquetería sin evidencia, pedir datos sensibles (tarjeta completa, contraseñas).
- Revisa cada macro cada trimestre con los casos reales. Si un cliente responde "eso no contesta mi pregunta",
  la macro está mal.

## Paso 5: política de devoluciones y reembolsos

Usa `plantillas/politica-devoluciones.md`. Reglas de diseño:
- Escríbela corta y en lenguaje de cliente: plazo, condiciones, quién paga el envío, cuándo llega el dinero.
- Separa lo que dicta la ley del país (mínimo) de lo que ofreces de más. Nunca publiques algo por debajo del
  mínimo legal ni asumas el mínimo: pregunta el país y pide que lo valide una persona con conocimiento legal.
- Define un monto que quien atiende puede reembolsar sin pedir permiso. Evita ciclos de aprobación para casos chicos.
- Decide con números: costo de devolución (envío, merma, tiempo) contra el valor de un cliente que se queda.
  Una política muy estricta suele costar más en clientes perdidos y reseñas que lo que ahorra; compruébalo con
  tus registros antes de afirmarlo.
- Detecta abuso con reglas simples (muchas devoluciones del mismo cliente) y revisa a mano; no bloquees por
  automático.

## Paso 6: escalamiento

- Escribe quién resuelve qué: nivel 1 (quien atiende), nivel 2 (responsable de operación o producto), dueño.
- Se escala cuando: severidad 1, monto arriba del límite, amenaza legal o de medios, tercer contacto sobre el
  mismo caso sin solución, o algo que la política no cubre.
- Al escalar, pasa el caso completo (qué pasó, qué ya se intentó, qué pide el cliente, qué opciones hay y cuál
  recomiendas). Nadie debe pedirle al cliente que repita su historia.
- El cliente siempre sabe quién tiene su caso y cuándo tendrá noticias.

## Paso 7: de las quejas a mejoras del producto

1. Cada caso lleva una `causa_raiz` en una frase y un `arreglo_de_fondo` (qué cambiaría para que no se repita).
2. Cada mes cuenta casos por causa raíz. Las 3 causas más frecuentes o más caras son las únicas que se atacan.
3. Cada arreglo se vuelve una tarea con responsable y fecha (descripción del producto, empaque, proveedor,
   proceso). Si no hay dueño, no pasa.
4. Comprueba el efecto: ¿bajó el número de casos de esa causa el mes siguiente? Si no, el arreglo no funcionó.

## CSAT y NPS: qué son y cuándo engañan

- **CSAT**: pregunta corta tras un caso ("¿Quedó resuelto tu problema?" con una escala). Mide la atención, no el producto.
- **NPS**: "¿qué tan probable es que nos recomiendes?" (0–10); se calcula restando porcentaje de detractores a
  promotores. Mide la relación general, no un caso concreto.
- Engañan cuando: hay pocas respuestas (con 10 respuestas un solo cliente mueve el resultado un 10%); solo
  contestan los muy contentos o muy enojados; se manipula quién recibe la encuesta; se compara con una cifra de
  "industria" sin saber cómo se calculó; se persigue el número en lugar de leer los comentarios.
- Úsalos como tendencia propia (mes contra mes) junto con los comentarios textuales y la tasa de devolución.
  Reporta siempre cuántas respuestas hubo.

## Escala y país

- **Micro (dueño solo)**: una bandeja, 3 macros, un horario honesto, la hoja de registro. No montes niveles ni
  encuestas formales todavía; una llamada a un cliente descontento enseña más que un NPS.
- **Pyme**: roles y turnos, severidades y objetivos medidos cada semana, base de respuestas compartida,
  revisión mensual de causas raíz con operación y producto.
- **Grande / corporativo**: herramientas de tickets con SLA contractuales, auditoría de llamadas y datos,
  cumplimiento (retención de datos, accesibilidad, reguladores sectoriales). Esta skill da el método; la
  herramienta y los SLA los define el equipo responsable.
- **Otros países e idiomas**: pregunta en qué país vive el cliente antes de redactar la política: plazos de
  devolución, garantías y reglas de reembolso varían. Atiende en el idioma del cliente con una persona o
  revisor nativo cuando el caso sea delicado; una traducción automática sin revisar no se manda en casos de
  dinero o legales. Considera zona horaria al prometer tiempos.

## Qué NO hacer

- No enviar mensajes a clientes, no reembolsar, no cancelar pedidos ni cerrar casos por tu cuenta: Claude redacta
  y propone; la persona revisa, envía y ejecuta el pago.
- No prometer reembolsos, regalos o plazos que no estén en la política aprobada.
- No inventar leyes ni plazos legales: pregunta el país y marca como pendiente de validación.
- No pegar datos personales del cliente (tarjetas, direcciones completas) en documentos que se comparten.
- No responder reseñas públicas o amenazas legales sin que el dueño lo vea primero.
- No declarar "el soporte funciona" sin medir tiempos reales en el registro.

## Fuentes (verificado dic 2026)

- Severidad, escalamiento, macros, causa raíz, CSAT y NPS: práctica estándar de operaciones de soporte; los
  objetivos de tiempo de la tabla son valores iniciales de trabajo, no cifras de industria.
- Derechos del consumidor, plazos de devolución y reembolso: no se citan cifras aquí; consulta la autoridad de
  protección al consumidor del país del cliente y las reglas vigentes de tu plataforma de venta.
