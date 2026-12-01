---
name: analisis-fundamental
description: Análisis fundamental para invertir u operar con contexto - acciones (resultados, valuación, deuda), cripto (tokenomics, desbloqueos, uso real, riesgos de proyecto) y forex (tasas de interés, inflación, calendario económico). Usa con análisis fundamental, valuación, tokenomics, resultados, calendario económico, tasas.
disable-model-invocation: true
arana: suspendida
---

# Análisis fundamental (acciones, cripto y forex)

Lo que corrige: Claude repite narrativas ("es el futuro de las finanzas"), cita cifras de memoria (precios,
suministro, tasas) que ya cambiaron y no separa datos de opinión. Todo número va con fuente y fecha del día.

## Regla de datos

- Cifras actuales (precio, capitalización, suministro, tasa de interés, inflación, resultados) **siempre de una fuente
  consultada hoy**, con enlace y fecha. Si no se puede verificar, se dice "sin verificar".
- Separa en la respuesta: hechos (con fuente) / interpretación / riesgos.

## Acciones

1. **Qué vende y cómo gana dinero**; de dónde vienen los ingresos (por producto, región, cliente).
2. **Resultados**: ingresos, margen y utilidad de los últimos 4–8 trimestres (tendencia, no un solo dato); flujo de
   caja libre (¿genera efectivo o lo quema?).
3. **Balance**: deuda vs. efectivo; vencimientos próximos; dilución (¿emite acciones seguido?).
4. **Valuación**: múltiplos (P/U, valor empresa/EBITDA, P/ventas) **contra su historia y contra competidores**, no
   en abstracto.
5. **Catalizadores y riesgos**: fecha de resultados, guía de la empresa, regulación, competencia.
- Fuentes primarias: reportes a la SEC (EDGAR) para EUA, BMV/emisoras para México, informes de la empresa.
- Cerca de una fecha de resultados el precio puede saltar: dilo en cualquier operación de corto plazo.

## Cripto

1. **Para qué se usa de verdad**: actividad on-chain, comisiones que genera, usuarios (ver `analisis-on-chain` en
   cerebro-cripto).
2. **Tokenomics**: suministro circulante vs. total, **calendario de desbloqueos** (grandes desbloqueos presionan el
   precio), emisión/inflación, quién tiene los tokens (concentración en pocas billeteras).
3. **Equipo y riesgo de proyecto**: contratos auditados, permisos de administrador, tesorería, historial de hackeos.
4. **Liquidez**: en qué exchanges cotiza, profundidad del libro; tokens con poca liquidez se mueven por pocas órdenes.
5. Memecoins: el "fundamental" es casi solo atención y liquidez; ver `riesgo-memecoins` (cerebro-solana) antes de
   cualquier compra.

## Forex

1. **Diferencial de tasas de interés** entre los dos bancos centrales y hacia dónde van (comunicados y minutas).
2. **Inflación, empleo y crecimiento** de cada economía; sorpresas contra lo esperado mueven más que el dato solo.
3. **Calendario económico**: decisiones de tasas, inflación (CPI), empleo de EUA (nóminas). En los minutos alrededor
   de un dato fuerte el spread se abre y el precio salta: evitar entrar justo antes sin plan.
4. Para el peso mexicano: decisiones de Banxico y la Fed, datos de EUA, riesgo político y flujos; la USD/MXN reacciona
   fuerte a sorpresas de política comercial.
- Fuentes primarias: sitios de los bancos centrales (Banxico, Fed, BCE), INEGI, BLS.
- Dónde ver fechas de Fed, Banxico, BCE, INEGI, resultados y vencimientos: `datos-de-mercado`
  (`datos/eventos-que-mueven.json`, URLs oficiales sin fechas). Cómo reaccionó el precio a eventos pasados:
  `mercado.mjs resumen` (movimientos diarios más grandes con fecha), nunca de memoria.

## Cómo entregar

Una ficha: tesis en 2 líneas, 3–5 datos clave con fuente y fecha, qué tendría que pasar para que la tesis falle,
próximos eventos con fecha, y riesgos. Termina con: "Esto es análisis, no recomendación personal de inversión".

## Qué NO hacer

- No dar precios objetivo como promesa ni recomendar comprar/vender a una persona específica.
- No usar cifras de memoria. No confundir capitalización con valor (suministro circulante vs. total).

## Fuentes (verificado dic 2026)

- SEC EDGAR: https://www.sec.gov/edgar/search/ · Banxico: https://www.banxico.org.mx · INEGI: https://www.inegi.org.mx
- Lectura de resultados inspirada en trader-analyst de Jakeschincariol/day-trader-skill (MIT).
