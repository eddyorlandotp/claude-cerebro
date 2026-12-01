---
name: legal-y-contratos
description: Lo legal de un negocio en México - persona física, RESICO, SAS o S.A., contratos con checklist de cláusulas, NDA, aviso de privacidad, marca en IMPI, CFDI y PROFECO. Usa con contrato, sociedad, marca, aviso de privacidad, legal.
disable-model-invocation: true
arana: suspendida
---

# Legal y contratos para un negocio en México

Lo que corrige: Claude recomienda "abre una S.A. de C.V." para un negocio que factura poco, copia contratos genéricos
de otro país, olvida el aviso de privacidad o lo cita con la ley de 2010 (sustituida en 2025), y presenta un borrador
como si estuviera listo para firmar.

**Regla base**: Claude explica, compara y redacta **borradores**. Un abogado (y, cuando la ley lo pide, un notario o
corredor público) revisa antes de firmar. Dilo al entregar cualquier documento: "Es un borrador para que lo revise tu
abogado; no lo firmes así".

Datos fechados: `datos/legal-mx.json` (tipos de sociedad, límites RESICO, requisitos CFDI, contenido mínimo del aviso
de privacidad, reglas de PROFECO, tarifa del IMPI). Lo que no se confirmó está en `sin_verificar`.

## Qué figura usar (decide con el contador)

| Figura | Tiene sentido cuando | Ojo |
|---|---|---|
| Persona física con actividad empresarial | Empiezas solo, quieres lo más simple | Respondes con tu patrimonio personal |
| Persona física en RESICO | Ingresos del año anterior ≤ $3.5 millones (LISR 113-E), sin ser socio de otra empresa | ISR sobre ingresos cobrados sin deducciones; si rebasas o incumples sales del régimen |
| SAS | 1 o más socios personas físicas, ingresos ≤ $7,678,849.94 al año (LGSM 260, monto 2026), constitución en línea con e.firma | Sus socios no pueden controlar otra sociedad; si rebasa ingresos debe transformarse |
| S. de R.L. de C.V. | Pocos socios (máx. 50) que quieren controlar quién entra | Ante notario o corredor |
| S.A. de C.V. | Varios socios, inversionistas, crecer y vender acciones | Mínimo 2 socios, ante notario o corredor, más formalidades |

- Personas morales con socios personas físicas e ingresos ≤ $35 millones pueden ir al RESICO de personas morales
  (LISR 206); confirma requisitos con el contador.
- Pregunta siempre: ¿cuántos socios?, ¿cuánto factura o espera facturar?, ¿quiere separar su patrimonio?, ¿entrará un
  inversionista?, ¿a quién le vende (público o empresas)?
- Antes de constituir: **pacto de socios** por escrito (aportaciones, quién hace qué, salida de un socio, qué pasa si
  uno muere o se divorcia, cómo se reparten utilidades, desempates). Es lo que más pleitos evita.

## Contratos básicos: checklist de cláusulas

Todo contrato: partes bien identificadas (nombre, RFC, domicilio, representante y documento que acredita su poder),
objeto claro, precio y forma de pago con IVA, plazo y terminación, incumplimiento y penas, confidencialidad si aplica,
datos personales, avisos entre partes (correo/domicilio), ley aplicable y tribunales, firma y fecha. Al revisar uno
ajeno, marca en rojo lo que falte de esta lista.

**Prestación de servicios** (contratas o eres el proveedor):
- Entregables medibles, calendario y criterio de aceptación; qué pasa con los cambios de alcance.
- Precio, anticipo, fechas de pago, CFDI, retenciones si aplican; intereses o pena por pago tardío.
- Propiedad intelectual: a quién pertenece lo creado y cuándo se transfiere (normalmente al pago total).
- Independencia: sin subordinación ni horario (si los hay, es relación laboral; ver `recursos-humanos`).
- Confidencialidad, límite de responsabilidad, terminación anticipada y qué se paga en ese caso.

**Compraventa** (mercancía o equipo):
- Bien descrito (modelo, cantidad, especificación), precio, impuestos, moneda y tipo de cambio.
- Entrega: lugar, fecha, quién paga flete y seguro, cuándo pasa el riesgo, inspección y plazo para reclamar.
- Garantía, devoluciones, vicios ocultos; reserva de dominio si se paga a plazos.

**Confidencialidad / NDA**:
- Qué es información confidencial y qué no (pública, ya conocida, desarrollada por separado).
- Para qué se puede usar, quién puede verla, plazo de la obligación, devolución o destrucción al terminar.
- Pena convencional por incumplimiento. Unilateral o mutuo según quién comparte.

**Arrendamiento** (local u oficina):
- Inmueble, uso permitido (que el uso de suelo permita tu giro), renta, incrementos, depósito, mantenimiento.
- Plazo, renovación, terminación anticipada y penas; quién paga predial, servicios y reparaciones mayores.
- Fiador, obligado solidario o póliza jurídica; estado del inmueble con fotos al entregar.
- Si el arrendador es persona física y tú persona moral, revisa retenciones con el contador.

**Términos y condiciones** (tienda en línea o servicio digital):
- Precio total con impuestos y cargos visibles antes de pagar (LFPC art. 7 Bis).
- Domicilio físico, teléfono y medios de reclamación del proveedor antes de la compra (LFPC art. 76 Bis).
- Envíos, tiempos, devoluciones, garantías, cancelación; uso de datos (remite al aviso de privacidad).
- Sin cláusulas que impidan reclamar ante PROFECO ni publicidad engañosa.

**Aviso de privacidad** (si recabas cualquier dato personal: formularios, pedidos, CVs):
- Contenido mínimo (LFPDPPP 2025, art. 15): identidad y domicilio del responsable; datos que tratas (marca los
  sensibles); finalidades, separando las que requieren consentimiento; cómo limitar uso o divulgación; cómo ejercer
  derechos ARCO; cómo avisarás cambios.
- Si los datos llegan por medios electrónicos, ponlo en versión simplificada (fracciones I–IV) en el punto donde se
  recaban, con liga al completo.
- La autoridad ahora es la Secretaría Anticorrupción y Buen Gobierno; no cites al INAI como autoridad vigente.

## Marca (IMPI)

1. Busca antes en el IMPI (marcas registradas o en trámite iguales o parecidas en la misma clase).
2. Define la(s) clase(s) de productos o servicios. Cada clase se paga aparte.
3. Tarifa: $2,813.77 con IVA por clase en Marca en línea, según el IMPI a dic-2026 (otra página del IMPI aún muestra
   una cifra anterior; confirma antes de pagar). Revisa si hay programas de descuento vigentes en tu estado.
4. El usuario presenta y paga en el portal del IMPI con su e.firma; Claude no lo hace por él.
5. Mientras no esté registrada, no inviertas fuerte en empaque o publicidad con ese nombre.

## Facturación (CFDI 4.0) y PROFECO, lo mínimo

- El CFDI lleva RFC, nombre y régimen fiscal del emisor; RFC, nombre, código postal fiscal y uso del CFDI del
  receptor (CFF art. 29-A). Pide la constancia de situación fiscal del cliente para que el nombre y CP coincidan.
  Sin RFC del cliente: RFC genérico de público en general. Detalle mensual en `contabilidad-y-fiscal-basico`.
- Vendes al consumidor final: precio total visible, garantías y devoluciones claras; en ventas fuera del establecimiento
  el cliente puede revocar en 5 días hábiles (LFPC art. 56).

## Cuándo es obligatorio un profesional

- **Notario o corredor público**: constituir S.A. o S. de R.L. y cada modificación de estatutos; poderes de la
  sociedad; compraventa de inmuebles.
- **Abogado**: antes de firmar contratos de monto relevante, arrendamientos largos, contratos con socios o
  inversionistas, cualquier demanda, requerimiento o despido.
- **Contador**: elección de régimen, alta en el SAT, facturación y declaraciones.
- Si el usuario pregunta "¿con esto ya estoy protegido?", responde que el abogado lo confirma.

## Escala y país

- **Micro**: persona física o SAS, aviso de privacidad, contrato de servicios estándar, términos de venta y marca.
- **Pyme**: sociedad con pacto de socios, contratos por cliente/proveedor clave, políticas de datos personales,
  revisión anual con abogado; contratos laborales y reglamento interior.
- **Empresa grande**: gobierno corporativo (consejo, actas, libros), cumplimiento regulatorio, área legal o despacho
  externo permanente.
- **Fuera de México** cambian figuras, contratos y protección de datos. Pregunta el país y consulta las leyes y
  registros oficiales de ese país antes de aconsejar; no apliques nada de esta skill.

## Qué NO hacer

- No presentes un borrador como documento final ni digas que algo "es legal" o "te protege" como palabra final.
- No firmes, envíes, presentes trámites (SAT, IMPI, Secretaría de Economía) ni aceptes términos en nombre del usuario.
- No pidas ni guardes contraseñas, e.firma (.key/.cer y su clave) ni CIEC; el usuario los usa él mismo.
- No copies contratos de otros países ni plantillas de internet sin adaptarlas a la ley mexicana y al caso.
- No guardes en el repo datos personales de clientes, socios o empleados.

## Verifica antes de confiar

- Leyes: texto vigente en diputados.gob.mx/LeyesBiblio (mira "Última reforma" en la portada). Si el JSON tiene más de
  3 meses, reabre: monto SAS (cambia cada 1 de enero), tarifa IMPI, LFPDPPP y lineamientos.

## Fuentes (verificado dic 2026)

- Ley General de Sociedades Mercantiles: https://www.diputados.gob.mx/LeyesBiblio/doc/LGSM.doc
- Ley del ISR (RESICO arts. 113-E y 206): https://www.diputados.gob.mx/LeyesBiblio/doc/LISR.doc
- Código Fiscal de la Federación (arts. 29 y 29-A): https://www.diputados.gob.mx/LeyesBiblio/doc/CFF.doc
- LFPDPPP 2025: https://www.diputados.gob.mx/LeyesBiblio/doc/LFPDPPP.doc
- Ley Federal de Protección al Consumidor: https://www.diputados.gob.mx/LeyesBiblio/doc/LFPC.doc
- IMPI, preguntas frecuentes de marcas: https://www.gob.mx/impi/acciones-y-programas/temas-de-interes-preguntas-frecuentes-marcas
- IMPI, registro de marcas: https://www.gob.mx/impi/documentos/registro-de-marcas
- SAT, preguntas CFDI 4.0: http://omawww.sat.gob.mx/tramitesyservicios/Paginas/documentos/PregFrecCFDIVer4_0.pdf
