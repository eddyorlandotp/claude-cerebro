---
name: contabilidad-y-fiscal-basico
description: Lo fiscal que el dueño vigila en México - regímenes, IVA, ISR provisional, retenciones, DIOT, anual, CFDI y nómina, deducciones, buzón tributario, opinión de cumplimiento, calendario 2026. Usa con SAT, impuestos, IVA, contador.
disable-model-invocation: true
arana: suspendida
---

# Contabilidad y fiscal básico (para el dueño, no para reemplazar al contador)

Lo que corrige: Claude calcula "lo que debes al SAT" como si fuera el contador, confunde IVA cobrado con ingreso,
olvida que el IVA y el ISR se pagan aunque el cliente no haya pagado (o al revés, según el régimen), no revisa el
buzón tributario y deja pasar el día 17.

**Rol de Claude**: preparar, ordenar y explicar. El contador calcula y presenta las declaraciones; el usuario las
autoriza. Datos fechados con fuente: `datos/fiscal-mx.json` (UMA, salario mínimo, IVA, tarifa RESICO, límites,
calendario). Lo que no se confirmó está en `sin_verificar`: no lo digas como hecho.

## Primero: ¿en qué régimen está?

Pide al usuario su **constancia de situación fiscal** (la descarga él del portal del SAT) y lee: régimen(es),
obligaciones registradas, actividades y domicilio. No supongas el régimen.

| Régimen | ISR | Obligaciones que más se olvidan |
|---|---|---|
| Persona física, actividad empresarial y profesional | Pago provisional mensual: ingresos − deducciones autorizadas (LISR 106) | Deducciones con CFDI y pago bancarizado; anual en abril |
| RESICO persona física (ingresos ≤ $3.5 M) | Mensual: tasa de 1% a 2.5% sobre ingresos **cobrados** sin IVA, **sin deducciones** (LISR 113-E) | CFDI por todos los ingresos y gastos; anual en abril; si una persona moral te paga, te retiene 1.25% |
| Persona moral régimen general | Pago provisional con coeficiente de utilidad (LISR 14); tasa anual 30% | Anual a más tardar 31 de marzo; PTU |
| RESICO persona moral (socios personas físicas, ingresos ≤ $35 M) | Reglas del Título VII, Cap. XII LISR | Confirma requisitos con el contador |

Tarifa mensual RESICO persona física (LISR 113-E), sobre lo cobrado en el mes sin IVA:
hasta $25,000 → 1.00% · hasta $50,000 → 1.10% · hasta $83,333.33 → 1.50% · hasta $208,333.33 → 2.00% ·
hasta $3,500,000 → 2.50%. Ejemplo: cobraste $40,000 + IVA en el mes → ISR estimado $40,000 × 1.1% = $440.

## IVA en una frase

- **IVA causado** (el que cobraste en tus ventas, 16% general, 0% en ciertos actos del art. 2o-A) menos **IVA
  acreditable** (el que pagaste en gastos del negocio con CFDI y pagados) = IVA a pagar del mes (o saldo a favor).
- Se calcula por mes y se paga a más tardar el **día 17** del mes siguiente (LIVA 5o-D).
- **El IVA cobrado no es tuyo**: apártalo en una subcuenta en cuanto entra. En el flujo de efectivo
  (`finanzas-del-negocio`) mete el pago de IVA e ISR del día 17 como egreso.
- La DIOT informa al SAT el IVA con cada proveedor (LIVA 32-VIII). La ley dice día 17; si la RMF da otra fecha,
  confírmalo con el contador (está en `sin_verificar`).

## Retenciones (cuando tú pagas a otros)

- **Sueldos**: retienes ISR al trabajador (LISR 96), emites CFDI de nómina en cada pago (LISR 99-III) y lo enteras el
  día 17. Lo hace el sistema de nómina o el contador; ver `recursos-humanos` para el costo patronal.
- Persona moral que paga a una persona física en RESICO: retiene 1.25% de ISR (LISR 113-J).
- Persona moral que recibe servicios profesionales, renta o fletes de personas físicas: también retiene IVA
  (LIVA 1o-A) y, fuera de RESICO, ISR. Los porcentajes exactos confírmalos con el contador.
- Lo retenido no es dinero del negocio: se entera el día 17.

## Deducciones: requisitos que se revisan cada mes

1. **CFDI** a nombre del negocio (RFC correcto, uso del CFDI correcto) por cada gasto.
2. **Pagos de más de $2,000** por transferencia, cheque nominativo o tarjeta de una cuenta a tu nombre (LISR 27-III);
   en efectivo no se deducen.
3. **Estrictamente indispensable** para la actividad (LISR 27-I).
4. Si pagas a proveedores en parcialidades o después de facturar: pide el **complemento de pago**.
Checklist mensual para el usuario: descarga de CFDI emitidos y recibidos del mes, estados de cuenta, lista de gastos
sin factura (pide factura o márcalos como no deducibles).

## CFDI 4.0 (lo que debe traer cada factura)

- Emisor: RFC, nombre o razón social, régimen fiscal. Receptor: RFC, nombre, **código postal del domicilio fiscal** y
  **uso del CFDI** (CFF 29-A). Si el nombre o CP no coinciden con la constancia del cliente, el SAT la rechaza.
- Sin RFC del cliente: RFC genérico de público en general (factura global, en RESICO conforme a reglas del SAT).
- Factura **cuando cobras** según el método (PUE si ya está pagado; si es a crédito, complemento de pago al cobrar).
- Cancelar un CFDI tiene reglas del SAT (motivo y, en ciertos casos, aceptación del cliente): consulta al contador
  antes de cancelar o refacturar.

## Buzón tributario y opinión de cumplimiento

- **Buzón tributario** (CFF 17-K): el SAT notifica por ahí requerimientos, multas y cartas invitación. Que el usuario
  tenga correo y teléfono actualizados y lo revise **cada semana**. Un requerimiento ignorado se vuelve multa.
- **Opinión de cumplimiento (32-D)**: positiva = al corriente. Te la pedirán clientes grandes, bancos y gobierno; la
  positiva dura 1 mes en general. Si sale negativa, el contador revisa qué declaración o pago falta.
- Conserva contabilidad y comprobantes **5 años** (CFF 30).

## Calendario 2026 (lo que el dueño vigila)

| Cuándo | Qué |
|---|---|
| Cada día que cobras o pagas sueldos | CFDI de ingreso / CFDI de nómina |
| Cada semana | Buzón tributario; apartar IVA cobrado e ISR estimado |
| Día 17 de cada mes (por el mes anterior) | ISR provisional o RESICO, IVA, retenciones, cuotas IMSS (LSS 39), DIOT según la ley |
| 31 de marzo | Anual de personas morales (ejercicio calendario) |
| Abril | Anual de personas físicas, incluido RESICO |
| 60 días después de la fecha del anual | Pagar PTU (LFT 122): ~30 de mayo morales, ~29 de junio físicas; confírmalo |
| Antes del 20 de diciembre | Aguinaldo |
| Febrero | Nueva UMA (117.31 desde 1-feb-2026); revisa límites que dependen de ella |

Al arrancar cada mes, Claude puede generar en `fiscal/AAAA-MM.md` la lista de pendientes con estas fechas y las
preguntas para el contador.

## Preguntas que el dueño debe hacerle al contador cada mes

1. ¿Cuánto pago de ISR, IVA, retenciones e IMSS este mes y en qué fecha?
2. ¿Qué CFDI de gastos no sirven para deducir y por qué?
3. ¿Hay algo en el buzón tributario? ¿Mi opinión de cumplimiento está positiva?
4. ¿Voy bien para el límite de mi régimen (RESICO, SAS)?
5. ¿Cuánto debo apartar para la anual y la PTU?

## Escala y país

- **Micro (persona física / RESICO)**: lo crítico es facturar todo, apartar IVA e ISR, presentar el día 17 y la anual
  de abril. Vigila el límite de $3.5 millones: rebasarlo cambia de régimen al mes siguiente.
- **Pyme**: contabilidad electrónica completa, nómina, retenciones, PTU, posible RESICO PM o régimen general; un
  contador con despacho y un sistema de facturación con descarga automática.
- **Empresa grande**: obligaciones adicionales por tamaño (dictamen fiscal o información adicional, precios de
  transferencia, cumplimiento reforzado). Los umbrales cambian por ley y RMF: confírmalos con el asesor fiscal.
- **Fuera de México** los impuestos, facturación y calendarios son otros. Pregunta el país y consulta la autoridad
  fiscal y las leyes de ese país antes de dar reglas; no apliques IVA 16%, RESICO, CFDI ni el día 17.

## Qué NO hacer

- No des el monto a pagar como definitivo ni "ya quedó tu declaración": el contador calcula y presenta.
- **Nunca** pidas, guardes ni escribas la contraseña (CIEC) del SAT, la e.firma (.key/.cer y su clave) ni datos de la
  banca. El usuario entra al portal y descarga lo que haga falta.
- No presentes declaraciones, no emitas ni canceles CFDI, no respondas requerimientos ni pagues en nombre del usuario.
- No recomiendes esquemas para "no pagar" ni facturas de terceros por operaciones que no existieron.
- No uses tasas, límites ni fechas de memoria: sácalos del JSON fechado o de la ley vigente.

## Verifica antes de confiar

- Si el JSON tiene más de 3 meses o cambió el año: revisa la Ley de Ingresos y la RMF del año (SAT), la UMA (INEGI) y
  la portada de cada ley en diputados.gob.mx/LeyesBiblio ("Última reforma").
- Ante una diferencia entre un blog y la ley o el SAT, manda la ley/SAT.

## Fuentes (verificado dic 2026)

- Ley del ISR (arts. 9, 14, 27, 76, 96, 99, 106, 113-E a 113-J, 150, 206): https://www.diputados.gob.mx/LeyesBiblio/doc/LISR.doc
- Ley del IVA (arts. 1o, 1o-A, 2o-A, 5o-D, 32): https://www.diputados.gob.mx/LeyesBiblio/doc/LIVA.doc
- Código Fiscal de la Federación (arts. 17-K, 29, 29-A, 30, 32-D): https://www.diputados.gob.mx/LeyesBiblio/doc/CFF.doc
- Ley del Seguro Social art. 39: https://www.diputados.gob.mx/LeyesBiblio/doc/LSS.doc
- Ley Federal del Trabajo arts. 87 y 122: https://www.diputados.gob.mx/LeyesBiblio/doc/LFT.doc
- UMA 2026 (INEGI): https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/uma/uma2026.docx
- Salario mínimo 2026 (DOF): https://dof.gob.mx/nota_detalle.php?codigo=5775534&fecha=09/12/2025
- Opinión del cumplimiento (SAT): https://www.sat.gob.mx/portal/public/tramites/opinion-del-cumplimiento
- RMF 2026 (SAT): https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/documentos2026/rmf/rmf/RMF_2026-DOF-28122025.pdf
