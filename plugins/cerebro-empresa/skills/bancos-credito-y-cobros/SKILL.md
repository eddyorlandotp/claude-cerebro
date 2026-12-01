---
name: bancos-credito-y-cobros
description: Bancos y cobros de un negocio en México - cuenta empresarial, terminal o pasarela (comisiones fechadas), SPEI, CoDi, DiMo, crédito con CAT y calculadora de amortización, préstamos abusivos. Usa con banco, terminal, préstamo, CAT.
disable-model-invocation: true
arana: suspendida
---

# Bancos, crédito y cobros (México)

Lo que corrige: Claude compara créditos por la tasa "mensual" que anuncia el vendedor en vez del CAT, ignora la
comisión de apertura y el IVA, recomienda la terminal "más barata" por un porcentaje de promoción y mezcla la
cuenta personal con la del negocio.

Datos fechados: `datos/bancos-mx.json` (CAT según Banxico, SPEI, CoDi, DiMo, comisiones publicadas de Stripe, Clip y
Mercado Pago a dic-2026). Lo que no se confirmó en fuente primaria está en `sin_verificar`: no lo digas como hecho.

## Cuenta del negocio (lo primero)

- **Una cuenta solo para el negocio**, aunque seas persona física. Mezclar dinero personal y del negocio rompe el flujo
  de efectivo, complica al contador y hace imposible saber si el negocio gana.
- Cuenta **empresarial** (a nombre del RFC con actividad empresarial o de la sociedad) cuando: vas a facturar, recibir
  pagos de empresas, tener terminal a nombre del negocio, pedir crédito o tener empleados. Una cuenta personal sirve
  para probar una idea muy chica, no para operar.
- **Banco vs. fintech**: compara costo mensual, saldo mínimo, SPEI incluido, banca en línea con varios usuarios y
  permisos (quien captura vs. quien autoriza), integración con contabilidad, y si la entidad está regulada (CNBV) y
  qué protección tiene tu saldo. La protección de depósitos (IPAB) y si aplica a cada fintech está en `sin_verificar`:
  pídelo por escrito a la institución.
- Para deducir, los pagos de más de $2,000 deben salir por transferencia, cheque nominativo o tarjeta de una cuenta a
  tu nombre (LISR art. 27-III). Paga a proveedores desde la cuenta del negocio, no en efectivo.

## Cobrar: SPEI, CoDi, DiMo, terminal o pasarela

1. **Transferencia SPEI** a la CLABE del negocio: lo más barato para montos grandes y clientes empresa. Rastrea
   transferencias en MI SPEI de Banxico.
2. **CoDi** (QR o notificación al celular, sobre SPEI) y **DiMo** (transferir con número de celular): útiles para
   mostrador y cobros entre personas; dependen de que la app del banco del cliente lo tenga activo.
3. **Terminal física (TPV)** para tarjetas en mostrador; **pasarela/link de pago** para venta en línea.

Cómo comparar terminales y pasarelas (haz la cuenta con el ticket promedio real del negocio):

| Proveedor (a dic 2026, tarifa estándar publicada) | Tarjeta | IVA | Fuente |
|---|---|---|---|
| Stripe México (en línea) | 3.6% + $3.00 MXN; +0.5% internacional | + IVA | stripe.com/mx/pricing |
| Clip (terminal) | 3.6% | + IVA | clip.mx |
| Mercado Pago Point (terminal) | 3.5% (dinero al momento) | + IVA | mercadopago.com.mx |

- La tarifa cambia y hay promociones: **reconfirma en el sitio y en el contrato** el día que el usuario decida. Las de
  Clip y Mercado Pago se vieron por buscador en sus propias páginas y tienen contradicciones (débito vs crédito).
- Suma: comisión + IVA de la comisión + costo del aparato + meses sin intereses (mucho más caros: Mercado Pago publica
  de 4.69% + IVA a 3 meses hasta 27.29% + IVA a 24) + contracargos (Stripe: $150 MXN por disputa) + días para que
  llegue el dinero.
- Ejemplo de explicación: "Con ventas de $50,000 al mes con tarjeta, 3.6% + IVA son unos $2,088 al mes en comisiones".
  Calcula con los datos del usuario; no inventes su volumen.
- Para integrar pagos en una web usa las skills oficiales `stripe` o `mercadopago` si están instaladas.

## Crédito: tipos y para qué sirve cada uno

| Tipo | Úsalo para | Cuidado con |
|---|---|---|
| Línea de crédito revolvente (capital de trabajo) | Huecos de caja temporales, inventario que rota rápido | Usarla para pérdidas recurrentes; comisión por disposición |
| Crédito simple a plazo | Una compra concreta (equipo, remodelación) con pago fijo | Plazo más largo que la vida útil de lo que compras |
| Arrendamiento (puro o financiero) | Vehículos, maquinaria, equipo de cómputo | Valor residual, seguro obligatorio, penalización por terminar antes |
| Factoraje | Adelantar cobro de facturas a clientes grandes que pagan a 60–90 días | Factoraje con recurso: si el cliente no paga, pagas tú |
| Tarjeta de crédito empresarial | Gastos chicos y pagos en línea | Revolver saldo: suele ser el crédito más caro |

Reglas antes de pedir crédito:
- Primero el **flujo de efectivo a 13 semanas** (skill `finanzas-del-negocio`) con el pago del crédito dentro y el
  escenario malo. Si la caja queda bajo el mínimo, el crédito no está listo.
- El crédito debe pagarse con lo que genera lo que financias (más ventas, ahorro), no con otro crédito.

## Cómo comparar ofertas (calculadora)

```bash
node "<skill>/scripts/credito.mjs" --monto 200000 --tasa 24 --meses 24 --apertura 2 [--comision-mensual 0] [--iva 16] [--tabla]
```

- `--tasa` es la **tasa anual ordinaria** (si te dan una tasa mensual, multiplícala por 12 y dilo).
- Da: pago mensual (método francés), tabla de amortización, intereses e IVA totales, comisiones, cuánto te depositan
  neto, cuánto pagas en total y **costo anual efectivo** sin IVA (compáralo con el CAT de la oferta) y con IVA (lo
  que sale de tu caja).
- El CAT oficial lo calcula la institución con la metodología de Banxico (Circular 21/2009), sin IVA. Si el número de
  la calculadora es muy distinto del CAT de la oferta, pregunta qué comisiones o seguros faltan. Banxico tiene su
  calculadora en banxico.org.mx/CAT.
- Compara siempre **al mismo plazo y monto**: CAT, pago mensual, total a pagar, penalización por pago anticipado,
  garantías (aval, obligado solidario, hipoteca) y seguros obligatorios.
- Pide la oferta por escrito (carátula del contrato) antes de comparar; no compares con lo que dijo un vendedor.

## Buró de crédito

- El historial del negocio y de los socios/aval cuenta. Revisa el reporte antes de solicitar crédito y corrige errores
  antes de pedir. Cada consulta que autorizas queda registrada.
- No firmes como aval ni obligado solidario "por un favor" sin entender que respondes con tu patrimonio.

## Red flags de préstamo abusivo o fraude

- Te piden un **pago por adelantado** ("comisión", "seguro", "apertura") antes de depositar el préstamo.
- No te dan CAT, contrato ni carátula, o la entidad no aparece registrada ante la autoridad (revisa en CONDUSEF).
- Apps que piden acceso a tus contactos y fotos, cobran por WhatsApp o amenazan a tus conocidos.
- "Sin buró, aprobado en 5 minutos" con montos grandes y plazos muy cortos.
- Presión para firmar hoy, o depósito a una cuenta personal.
Si ves alguna, recomienda no seguir y reportarlo a CONDUSEF.

## Escala y país

- **Micro**: cuenta empresarial sencilla, una terminal o link de pago, crédito chico solo si el flujo lo aguanta.
  Revisa costos mensuales fijos: a volumen bajo pesan más que la comisión.
- **Pyme**: negocia tarifa de terminal por volumen, separa usuarios (captura vs. autoriza) en la banca, considera
  línea revolvente y factoraje; el banco pedirá estados financieros y declaraciones.
- **Empresa grande**: tesorería formal, varias instituciones, coberturas de tipo de cambio, crédito sindicado; necesita
  director de finanzas y asesoría financiera y legal.
- **Fuera de México** cambian reguladores, sistemas de pago y forma de medir el costo del crédito. Pregunta el país y
  consulta fuentes primarias (banco central, regulador financiero, protección al consumidor) antes de dar reglas;
  no apliques SPEI, CoDi, DiMo ni CAT.

## Qué NO hacer

- No des asesoría financiera ni de inversión personalizada como palabra final: Claude explica, calcula y compara; el
  usuario decide y, si hace falta, consulta a un asesor.
- **Nunca** pidas, guardes ni escribas contraseñas de banca, tokens, NIP, CVV, claves de la e.firma o códigos de
  verificación. El usuario entra a su banca y captura él mismo.
- No hagas transferencias, no contrates créditos, terminales ni cuentas, ni aceptes términos en nombre del usuario.
- No repitas tarifas de memoria: usa el JSON fechado y reconfirma en el sitio oficial antes de decidir.

## Verifica antes de confiar

- Si `bancos-mx.json` tiene más de 3 meses: reabre las páginas de precios de cada proveedor y la del CAT de Banxico.
- Para cualquier programa público de crédito (NAFIN u otro), confirma en el sitio oficial que siga vigente antes de
  mencionarlo; hoy está en `sin_verificar`.

## Fuentes (verificado dic 2026)

- CAT y calculadora (Banxico): https://www.banxico.org.mx/CAT/
- MI SPEI (Banxico): https://www.banxico.org.mx/servicios/mi-spei_-transferencias-ban.html
- CoDi (Banxico Contigo, glosario): https://contigo.banxico.org.mx/glosario.html
- DiMo (Banxico, informe de infraestructuras de mercados): https://www.banxico.org.mx/publicaciones-y-prensa/informe-anual-sobre-las-infraestructuras-de-los-me/%7BE90A6B02-CBDC-343B-93ED-0ABD8A05B60B%7D.pdf
- Stripe México precios: https://stripe.com/mx/pricing
- Clip: https://www.clip.mx/terminal-punto-de-venta
- Mercado Pago Point: https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point y https://www.mercadopago.com.mx/blog/comisiones-point-mercado-pago-mexico
- LISR art. 27-III (pagos bancarizados): https://www.diputados.gob.mx/LeyesBiblio/doc/LISR.doc
- CONDUSEF: https://www.condusef.gob.mx
