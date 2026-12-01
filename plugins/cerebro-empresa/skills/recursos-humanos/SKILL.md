---
name: recursos-humanos
description: Contratar personal en México - nómina vs honorarios vs REPSE, costo real de un empleado con calculadora (IMSS, Infonavit, ISN, aguinaldo), periodo de prueba, finiquito vs liquidación, entrevistas. Usa con contratar, empleado, nómina, RH.
disable-model-invocation: true
arana: suspendida
---

# Recursos humanos para el dueño (México)

Lo que corrige: Claude dice "un empleado cuesta lo que ganas más 30%" de memoria, recomienda pagar por honorarios a
alguien que en los hechos es empleado, confunde finiquito con liquidación, usa vacaciones de 6 días (regla anterior a
2023) y olvida que la jornada máxima está bajando cada año hasta 40 horas en 2030.

Datos fechados y con fuente: `datos/laboral-mx.json` (salario mínimo 2026, UMA, cuotas IMSS por rama, Infonavit,
reglas de la LFT, jornada por año). Lo que no se pudo confirmar está en su lista `sin_verificar`: no lo digas como hecho.

## Antes de contratar: ¿qué tipo de relación es?

Pregunta al usuario qué hará la persona, con qué horario, quién le da instrucciones y con qué herramientas. Luego:

| Situación real | Figura | Qué implica |
|---|---|---|
| Trabaja para ti, con horario o instrucciones tuyas, de forma continua | **Relación laboral** (nómina) | Contrato escrito, alta en IMSS en ≤ 5 días hábiles, todas las prestaciones de ley |
| Profesionista independiente con varios clientes, entrega un resultado, pone sus medios | **Honorarios / prestación de servicios** | Contrato civil, CFDI del prestador; sin subordinación |
| Un tercero te da un servicio especializado que NO es tu giro principal (ej. limpieza en una agencia de marketing) | **Subcontratación especializada** | Contratista con registro REPSE vigente, contrato escrito; eres responsable solidario |

Reglas duras:
- **Si hay subordinación, es relación laboral** aunque el papel diga "honorarios". Dilo así: "Si le pones horario y le
  das órdenes como a un empleado, la ley lo trata como empleado y el riesgo es tuyo".
- La subcontratación **de personal** está prohibida desde 2021 (art. 12 LFT). Rechaza esquemas de "outsourcing de
  nómina" para el personal de tu giro principal.
- A falta de contrato que diga otra cosa, la relación es por **tiempo indeterminado** (art. 35 LFT).
- Antes de contratar a un proveedor especializado, pide su registro REPSE y revisa que esté vigente (se renueva cada
  3 años) en el padrón público de la STPS.

## Costo real de un empleado (calculadora)

```bash
node "<skill>/scripts/costo-empleado.mjs" --sueldo 15000 --isn <tasa de tu estado> [--antiguedad 1] [--clase-riesgo I]
```

- Entrada: **sueldo bruto mensual** (antes de retenciones). Opcionales: `--antiguedad` (año de servicio: 1 = primero),
  `--zona frontera`, `--aguinaldo` y `--prima-vac` si das más que la ley, `--prima-rt` si ya conoces tu prima de riesgo,
  `--ptu` si ya estimaste la PTU del año, `--json`.
- Calcula: salario diario, salario base de cotización (factor de integración con aguinaldo y prima vacacional),
  IMSS patronal por rama (cuota fija, excedente, prestaciones en dinero, pensionados, invalidez y vida, riesgo de
  trabajo, guarderías, retiro, cesantía y vejez con la tabla 2026), Infonavit 5%, aguinaldo, prima vacacional, ISN y PTU.
- **Es una estimación.** Dilo siempre con estas palabras: "Esto es un estimado para decidir; el costo exacto te lo da
  tu contador o el sistema de nómina". No calcula ISR del trabajador, subsidio, faltas, incapacidades ni horas extra.
- El ISN es estatal: **no tiene valor por defecto**. Si el usuario no sabe la tasa, corre sin `--isn` y marca que falta.
- Con salario mínimo: el script rechaza sueldos abajo del mínimo 2026 de la zona (es ilegal pagarlo).
- Explica el resultado en una frase: "Por cada $100 de sueldo, el negocio paga unos $X en total".
- Para el flujo de caja, mete el costo mensual promedio, el aguinaldo en diciembre y la PTU en mayo en
  `finanzas-del-negocio` (flujo a 13 semanas).

## Periodo de prueba y contrato

- Periodo de prueba (art. 39-A LFT): solo en contratos por tiempo indeterminado o de más de 180 días; **máximo 30
  días** (hasta 180 en puestos de dirección, gerenciales o técnicos especializados). Se paga completo, con IMSS y
  prestaciones. Debe constar por escrito; no se puede encadenar.
- Contrato escrito con lo que pide el art. 25 LFT: datos de ambas partes (CURP, RFC), tipo de relación y si hay
  prueba, puesto y funciones, lugar, jornada, salario, día y lugar de pago, capacitación, descansos y vacaciones,
  beneficiarios. Claude puede redactar el borrador; lo revisa un abogado laboral y lo firman las partes.
- Jornada: máximo 48 h semanales en 2026, 46 en 2027, 44 en 2028, 42 en 2029 y 40 en 2030, sin bajar sueldos
  (decreto DOF 01-05-2026). Planea turnos de 2027 desde ahora. Registro electrónico de entrada y salida obligatorio
  conforme a reglas que la STPS aplica desde el 1-ene-2027.

## Finiquito vs. liquidación (no los confundas)

- **Finiquito**: lo que ya se ganó y siempre se paga al terminar, sea renuncia o despido: salario pendiente,
  aguinaldo proporcional, vacaciones no disfrutadas con su prima vacacional y, si aplica, prima de antigüedad.
- **Liquidación**: finiquito **más** indemnización cuando el patrón termina la relación sin causa justificada: 3 meses
  de salario (art. 48), en ciertos casos 20 días por año (art. 50) y prima de antigüedad de 12 días por año (art. 162,
  con tope salarial).
- Prima de antigüedad en renuncia voluntaria: solo con 15 años o más.
- Claude puede hacer un **cálculo preliminar** de finiquito con los datos del JSON; la cifra a pagar la confirma el
  contador o abogado laboral y se firma ante el Centro de Conciliación cuando haya conflicto. Nunca digas "con esto
  ya no te pueden demandar".

## Descripción de puesto (antes de publicar la vacante)

Escribe en `rh/puestos/<puesto>.md`:
1. Para qué existe el puesto (1 frase) y a quién reporta.
2. 3–6 resultados medibles a 90 días ("responder 100% de mensajes de clientes en < 4 h hábiles").
3. Tareas principales y herramientas.
4. Requisitos indispensables vs. deseables (pocos indispensables).
5. Sueldo bruto, prestaciones, horario, modalidad y lugar.
Evita requisitos discriminatorios (edad, sexo, estado civil, apariencia, embarazo): son ilegales y además filtran mal.

## Entrevista estructurada (la que predice mejor)

1. Define 4–6 competencias desde la descripción de puesto.
2. Para cada una, 1–2 preguntas iguales para todos los candidatos: de experiencia ("Cuéntame de una vez que...") o de
   situación ("¿Qué harías si...?").
3. Escala de 1 a 4 con ejemplo de respuesta para 1 y para 4, escrita **antes** de entrevistar.
4. Califica cada respuesta al terminarla; decide comparando puntajes, no impresiones.
5. Una prueba práctica corta y pagada si toma más de una hora.
6. Referencias de 2 empleos anteriores con preguntas concretas.
Plantilla de tabla: candidato | competencia | puntaje | evidencia (cita textual breve).

## Onboarding (primeros 30 días)

- Antes del día 1: contrato listo para firma, alta IMSS programada (≤ 5 días hábiles), cuentas y equipo, plan de 30 días.
- Día 1: misión del negocio, reglas, a quién preguntar, primera tarea pequeña con resultado el mismo día.
- Semana 1: acompañar en las tareas reales; checklist del puesto.
- Día 30 (y fin del periodo de prueba si lo hay): revisión contra los resultados de la descripción de puesto,
  por escrito.

## Evaluación y seguimiento

- 1:1 cada semana o quincena (15–30 min): avances, bloqueos, una mejora.
- Revisión formal cada 6 meses contra resultados medibles; deja constancia por escrito y firmada.
- Problemas de desempeño: retroalimentación por escrito con fecha y plan; no despidas "en caliente". Si se plantea un
  despido, Claude prepara la cronología y las preguntas para el abogado laboral; no decide la causa de rescisión.

## Escala y país

- **Micro (1–10 personas)**: lo crítico es alta en IMSS a tiempo, contrato escrito, recibos de nómina timbrados
  (CFDI de nómina), aguinaldo y vacaciones correctos. Un despacho de nómina externo suele salir más barato que errores.
- **Pyme (decenas)**: aparecen comisiones mixtas (seguridad e higiene, capacitación, PTU), reglamento interior,
  NOM-035 de factores de riesgo psicosocial y registro electrónico de jornada. Los umbrales por número de
  trabajadores cambian por norma: confírmalos en la norma o con el asesor antes de afirmarlos.
- **Empresa grande**: dictamen de IMSS e Infonavit, sindicatos y contrato colectivo, políticas formales; necesita un
  área de RH y asesoría laboral permanente.
- **Fuera de México** las leyes laborales son otras. Pregunta el país y busca fuentes primarias (ley del trabajo,
  seguridad social, autoridad fiscal) antes de dar cualquier regla; no apliques nada de esta skill.

## Qué NO hacer

- No des asesoría legal o fiscal como palabra final: Claude explica, calcula estimados y redacta borradores; el
  contador y el abogado laboral confirman.
- No pidas, guardes ni escribas contraseñas del IDSE, SUA, portal del SAT, e.firma o banca. El usuario entra y captura.
- No firmes, envíes contratos, ofertas, cartas de despido ni altas/bajas en nombre del usuario.
- No uses cifras de memoria: salario mínimo, UMA y tasas salen del JSON fechado o de la fuente oficial.
- No guardes datos personales de candidatos o empleados (CURP, RFC, NSS, domicilio) en archivos del repo.

## Verifica antes de confiar

- Si el JSON tiene más de 3 meses o cambió el año: salario mínimo (CONASAMI/DOF, diciembre), UMA (INEGI, enero, vigente
  desde febrero), cesantía y vejez (sube cada 1 de enero hasta 2030), jornada (baja cada año hasta 2030).
- La ley manda sobre blogs: compara con el texto vigente en diputados.gob.mx/LeyesBiblio antes de citar un artículo.

## Fuentes (verificado dic 2026)

- Salario mínimo 2026 (DOF 09-12-2025): https://dof.gob.mx/nota_detalle.php?codigo=5775534&fecha=09/12/2025
- CONASAMI: https://www.gob.mx/conasami/articulos/incremento-a-los-salarios-minimos-para-2026
- UMA 2026 (INEGI): https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/uma/uma2026.docx
- Ley Federal del Trabajo (última reforma DOF 14-05-2026): https://www.diputados.gob.mx/LeyesBiblio/doc/LFT.doc
- Ley del Seguro Social (última reforma DOF 15-01-2026): https://www.diputados.gob.mx/LeyesBiblio/doc/LSS.doc
- Tabla gradual cesantía y vejez (DOF 16-12-2020): https://dof.gob.mx/nota_detalle.php?codigo=5607729&fecha=16/12/2020
- Ley del INFONAVIT art. 29: https://www.diputados.gob.mx/LeyesBiblio/doc/LIFNVT.doc
