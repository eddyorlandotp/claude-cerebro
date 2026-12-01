---
name: operaciones-y-procesos
description: Documentar procesos como SOP que cualquiera pueda seguir, checklists, cuellos de botella, capacidad, control de calidad y decidir entre automatizar, contratar o eliminar. Usa con SOP, proceso, operación, checklist, cuello de botella, delegar.
disable-model-invocation: true
arana: suspendida
---

# Operaciones y procesos (que el negocio funcione sin depender de la memoria de alguien)

Lo que corrige: Claude escribe "procesos" que son listas vagas de buenas intenciones ("asegurar la calidad"),
propone automatizar de inmediato algo que debería eliminarse, y optimiza el paso que no es el cuello de botella.
Un proceso útil se puede seguir sin preguntarle a nadie, y cada mejora se aplica donde está la restricción real.

Plantilla: `plantillas/sop.md`. Guarda los SOP en `procesos/<nombre>.md` del proyecto.
Relacionadas: `direccion-de-empresa` (delegar), `automatizaciones-n8n` (cerebro-ia) para automatizar.

## Cuándo documentar un proceso

Documenta cuando se cumpla alguno: (a) se repite más de una vez al mes; (b) un error cuesta dinero o un cliente;
(c) hoy solo una persona sabe hacerlo; (d) vas a delegarlo o contratar. No documentes lo que ocurre una vez ni
lo que cambia cada vez; ahí sirve una checklist corta.

## Cómo documentar un SOP (método)

1. **Observa, no inventes.** Pídele a quien lo hace que lo ejecute mientras narra, o revisa mensajes y archivos
   reales. Un SOP escrito de memoria describe cómo debería ser, no cómo es. Anota las diferencias.
2. **Disparador**: el evento observable que lo inicia ("llega pedido pagado", "día 1 del mes"), no "cuando se pueda".
3. **Pasos**: cada uno empieza con verbo, tiene un responsable y un resultado que se puede comprobar. Entre 5 y
   12 pasos; si pasa de eso, divide en subprocesos.
4. **Dueño**: una persona con nombre o rol, no "el equipo". Con suplente.
5. **Definición de terminado**: condiciones verificables ("el pedido tiene guía, la guía está en el sistema y el
   cliente recibió aviso"). Si no puedes comprobarlo, no es una definición.
6. **Excepciones**: qué hacer cuando falta stock, el cliente cambia el pedido, el proveedor no responde. Escribe
   las 3 a 5 que ya pasaron; las demás se agregan cuando ocurran.
7. **Prueba**: una persona que NO conoce el proceso lo ejecuta solo con el SOP. Donde pregunte o se equivoque, el
   SOP está incompleto. Corrige y repite hasta que salga sin preguntas.
8. **Revisión**: fecha de próxima revisión (máximo 6 meses) y registro de cambios.

Reglas de escritura: imperativo, frases cortas, nombres exactos de botones, archivos y carpetas, capturas solo si
ayudan. Sin jerga que el nuevo no conozca; si hace falta, defínela en el mismo documento.

## Checklists

- Úsalas para lo que debe hacerse completo y en orden (lanzar un producto, cerrar el mes, preparar un envío).
- Máximo 7 a 10 elementos por checklist; si se alarga, la gente la salta. Ordena por secuencia real.
- Cada elemento es una acción verificable ("foto del producto subida"), no una intención ("revisar calidad").
- Distingue "hacer y marcar" de "verificar y marcar": en lo crítico, la persona que revisa no es la que ejecutó.
- Si un error ocurre dos veces, agrega un elemento a la checklist o cambia el proceso; no solo "avisa al equipo".

## Encontrar el cuello de botella

1. Dibuja el flujo de punta a punta con el tiempo de cada paso y el tiempo de espera entre pasos
   (mide dos semanas reales; no estimes).
2. El cuello de botella es el paso con menos capacidad por hora o donde se acumula trabajo esperando. Lo que
   sale por ahí es lo que sale del negocio.
3. Mejorar un paso que no es el cuello no aumenta la producción. Trabaja en este orden: aprovecha mejor el
   cuello (que nunca espere por material ni por información), subordina lo demás a su ritmo, y solo después
   amplía su capacidad (más tiempo, otra persona, otra herramienta).
4. Después de ampliarlo, el cuello se mueve: vuelve a medir.
5. Pregunta qué espera el cliente: a veces el "cuello" es una aprobación que nadie necesita.

## Planeación de capacidad

- Capacidad = unidades que un paso puede procesar por periodo con el tiempo realmente disponible
  (descuenta juntas, errores, interrupciones). No uses el tiempo ideal.
- Demanda esperada por periodo (con rango bajo y alto, no un solo número) frente a capacidad del cuello.
- Si la demanda alta supera la capacidad: ¿qué se rompe primero, y cuándo? Decide con anticipación qué harás
  (horas extra, apoyo temporal, limitar pedidos, subir precio) en lugar de descubrirlo en plena temporada.
- Deja un margen: operar al 100% de capacidad hace que cualquier imprevisto se vuelva retraso.
- Vincula con la caja: contratar o comprar capacidad compromete dinero antes de que lleguen las ventas
  (ver `finanzas-del-negocio`).

## Control de calidad

1. Define qué es "bien hecho" con criterios observables (medida, foto de referencia, tolerancia).
2. Revisa en el punto donde un error sale más caro corregir (antes de enviar, antes de publicar, antes de pagar).
3. Muestreo: si no puedes revisar todo, revisa una muestra fija y aumenta si encuentras errores. Anota lo que
   encuentras.
4. Registra errores por tipo: la causa más repetida es la que se arregla en el proceso, no en la persona.
5. Mide: errores por cada 100 unidades, retrabajo, devoluciones por causa de proceso. Un indicador de calidad sin
   registro de causas solo sirve para regañar.

## Decidir: automatizar, contratar o eliminar

Antes de automatizar o contratar, recorre este orden:
1. **Eliminar**: ¿qué pasa si dejamos de hacerlo? Si nadie lo nota en 2–4 semanas, quítalo.
2. **Simplificar**: quita pasos, aprobaciones y copias de datos. Automatizar un proceso torpe lo vuelve torpe y rápido.
3. **Automatizar** si es repetitivo, con reglas claras y pocos casos raros, y el tiempo ahorrado por mes vale más
   que construirlo y mantenerlo. Apunta el dueño del flujo automático y qué pasa cuando falla. Mira
   `automatizaciones-n8n` (cerebro-ia). Lo que toca dinero, mensajes a clientes o publicaciones sigue con
   aprobación humana.
4. **Delegar o contratar** si requiere criterio, trato humano o cambia seguido. Primero documenta el SOP; no
   contrates para que otro invente el proceso.
Regla de cuenta: ahorro mensual = horas ahorradas x costo de la hora; compara con costo de construir/mantener
(o salario). Presenta el cálculo con sus supuestos; no declares que "se paga solo" sin él.

## Escala y país

- **Micro (dueño solo)**: 3 a 5 SOP de lo más repetido o riesgoso (pedido, devolución, cierre de mes, publicar
  producto), escritos en una hoja cada uno. Cuello de botella casi siempre es el tiempo del dueño.
- **Pyme**: SOP con dueño por proceso, checklists por rol, revisión trimestral, indicadores por proceso, capacitación
  con el SOP en la mano, control de cambios.
- **Grande / corporativo**: sistemas de gestión documental y de calidad, auditorías, certificaciones, separación de
  funciones, controles internos. Esta skill sirve para redactar y mejorar; el marco formal (normas, auditoría) lo
  define el área de calidad o cumplimiento.
- **Otros países e idiomas**: si el equipo o proveedores trabajan en otro idioma, escribe el SOP en el idioma de
  quien lo ejecuta (o en versión bilingüe) y pide revisión nativa. Horarios, días festivos y normas laborales o de
  seguridad cambian por país: no los asumas, pregunta.

## Qué NO hacer

- No poner en marcha automatizaciones que paguen, envíen mensajes o publiquen sin aprobación explícita de una
  persona; Claude diseña y prepara, el usuario activa y aprueba.
- No inventar pasos de un proceso que no se observó; márcalos como "por confirmar con quien lo ejecuta".
- No documentar el proceso ideal como si fuera el real.
- No afirmar que un SOP funciona sin la prueba con alguien que no lo conoce.
- No despedir, contratar o cambiar roles: eso decide el dueño con asesoría laboral del país.

## Fuentes (verificado dic 2026)

- Método de SOP, checklists y control de calidad con muestreo: práctica estándar de operaciones.
- Cuello de botella y subordinar el flujo a la restricción: Teoría de Restricciones (E. Goldratt, *La Meta*),
  método general sin cifras.
- Automatizar vs contratar vs eliminar: criterio propio de este repo; ver `automatizaciones-n8n` en cerebro-ia.
