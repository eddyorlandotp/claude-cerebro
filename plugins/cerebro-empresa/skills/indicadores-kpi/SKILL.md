---
name: indicadores-kpi
description: Elegir pocos indicadores por tipo de negocio (ecommerce/Amazon, servicios, tienda, SaaS, contenido) con fórmula, fuente y decisión que mueve; vanity vs accionables; catálogo consultable. Usa con KPI, métricas, dashboard.
disable-model-invocation: true
arana: suspendida
---

# Indicadores (KPI): pocos, definidos y ligados a una decisión

Lo que corrige: Claude entrega tableros con 30 métricas, celebra números de vanidad (visitas, seguidores, "ventas
brutas"), usa fórmulas ambiguas ("conversión" sin decir de qué entre qué), compara contra "benchmarks" inventados
y no dice qué hacer cuando el número se mueve. Un indicador existe solo si tiene definición, fuente, frecuencia y una
decisión que cambia cuando se mueve.

Catálogo: `datos/kpis.json` (nombre, fórmula, tipo de negocio, tipo adelantado/resultado, fuente, frecuencia y
decisión). Consulta: `arana biblioteca buscar "TACOS" --tipo dato`. Usa el ritmo de revisión de `direccion-de-empresa`.

## Antes de empezar: qué se pregunta

1. ¿Qué modelo de negocio es (ecommerce/Amazon, servicios, tienda local, SaaS/suscripción, contenido)? Si es mixto,
   uno por línea de ingreso.
2. ¿Qué decisión estás tratando de tomar este mes (más inventario, más anuncios, contratar, subir precio, cortar un
   producto)? Los indicadores se eligen desde la decisión.
3. ¿Dónde viven hoy los datos (plataforma, banco, hoja, caja)? Sin fuente confiable, el indicador espera.

## Cómo elegir (método)

1. Escribe las 3 a 5 decisiones recurrentes del negocio.
2. Para cada una, elige el indicador que más la informa. Máximo 5 a 7 indicadores en total en la revisión semanal;
   el resto se mira solo cuando uno se mueve.
3. Completa la ficha: **definición** (una frase), **fórmula** exacta (numerador, denominador, periodo, qué se
   excluye), **fuente** (reporte o archivo concreto), **frecuencia**, **responsable**, **decisión que mueve** y
   **umbral de acción** (el valor que dispara una acción, fijado por el dueño con sus datos).
4. Mide primero sin metas durante unas semanas para ver el comportamiento normal; luego fija metas.
5. Guarda las fichas en `datos/indicadores.md` del proyecto.

## Por tipo de negocio: punto de partida (el dueño ajusta)

| Modelo | Indicadores candidatos del catálogo |
|--------|-------------------------------------|
| Ecommerce / Amazon | ventas netas, margen de contribución por unidad, tasa de conversión, TACOS, días de inventario, tasa de devoluciones, saldo de caja y semanas de operación |
| Servicios | ocupación de agenda, ingreso por hora efectiva, propuestas y tasa de cierre, concentración de clientes, saldo de caja |
| Tienda local | ventas netas, ticket promedio, tráfico y tasa de compra, rotación de inventario, ventas por metro cuadrado o empleado, saldo de caja |
| SaaS / suscripción | MRR, cancelación (churn), activación, conversión de prueba a pago, CAC, relación LTV a CAC |
| Contenido | suscriptores propios, retención de audiencia, ingreso por mil de audiencia o por suscriptor, ingreso por hora efectiva |
Los nombres son entradas de `datos/kpis.json`; busca la fórmula ahí y no la reinventes. Si usas una fórmula
distinta, documenta la diferencia.

## Vanidad vs accionables

- **Vanidad**: sube y se ve bien, pero no te dice qué hacer ni se conecta con dinero (visitas totales, seguidores,
  impresiones, descargas sin uso, ventas brutas sin devoluciones ni costos).
- **Accionable**: compara contra algo (periodo anterior, meta, cohorte), es una razón o tasa, y su cambio
  sugiere una acción concreta (conversión, margen, recompra, cancelación).
- Prueba: "si este número baja 20%, ¿qué hago distinto el lunes?" Sin respuesta, no entra al tablero.
- Pregunta de control: ¿se puede mejorar el número sin mejorar el negocio? (por ejemplo, regalar producto sube las
  ventas y arruina el margen). Si sí, acompáñalo de su contrapeso.

## Adelantados vs de resultado

- **De resultado (lagging)**: confirman lo ocurrido (ventas netas, utilidad, cancelaciones). Llegan tarde; sirven
  para evaluar.
- **Adelantados (leading)**: anticipan resultados (propuestas enviadas, activación, días de inventario, caja
  semanal, tasa de conversión). Sirven para actuar a tiempo.
- Tablero equilibrado: pocos de resultado para saber si ganas, y los adelantados que los mueven. Verifica con tus
  datos que el adelantado de verdad anticipa al resultado; no lo des por hecho.

## Reglas de calidad de los datos

- Una definición, un lugar: si dos reportes dan números distintos, aclara la diferencia antes de usar cualquiera.
- Declara el periodo y el tamaño de muestra. Con pocos eventos, un porcentaje se mueve por azar: no reacciones a
  variaciones pequeñas con pocos datos.
- Separa lo orgánico de lo pagado y a clientes nuevos de recurrentes cuando afecte la lectura.
- Un promedio esconde extremos: mira mediana o distribución cuando haya casos grandes.
- Cohortes y periodos comparables: compara semana contra semana equivalente (temporadas y festivos distorsionan).
- No uses "benchmarks de industria" sin fuente y sin la definición exacta con que se calcularon; mejor compárate
  contigo mismo.
- Cuando falta el dato, escribe "sin dato"; no estimes sin avisar.

## Del indicador a la decisión

Cada vez que se revisa un indicador, anota: valor, cambio contra el periodo anterior, causa probable (con la
evidencia que la sostiene), acción acordada y fecha de revisión. Si un indicador cambia y nadie hace nada durante
varias revisiones, quítalo del tablero o fija un umbral de acción.

## Escala y país

- **Micro**: 3 a 5 indicadores en una hoja, semanales o mensuales, con fuente clara. El saldo de caja y el margen por
  unidad casi siempre van. No instales herramientas de analítica antes de tener las fichas.
- **Pyme**: tablero por área con dueño de cada indicador, definiciones compartidas, revisión mensual con
  dirección, histórico para comparar y cohortes.
- **Grande / corporativo**: gobierno de datos, almacén de datos, árbol de indicadores desde la estrategia, OKR,
  auditoría de definiciones. Esta skill ordena el diseño de la ficha; la plataforma la define el equipo de datos.
- **Otros países e idiomas**: pregunta en qué moneda se reporta (usa una sola moneda con el tipo de cambio y la
  fecha anotados), qué impuestos se incluyen (ventas netas con o sin impuesto) y qué calendario fiscal o
  festivo afecta la comparación. Escribe fichas en el idioma de quien las usa.

## Qué NO hacer

- No inventar benchmarks, metas ni cifras "típicas" de industria; las metas las fija el dueño con sus datos.
- No publicar tableros ni compartir números con terceros (inversionistas, plataformas) sin que el usuario lo revise
  y lo decida.
- No conectar herramientas, cuentas ni exportar datos de clientes sin aprobación explícita del usuario.
- No mezclar datos personales de clientes en las hojas de indicadores; usa agregados.
- No declarar "el negocio va bien" con base en un solo indicador o en uno de vanidad.

## Fuentes (verificado dic 2026)

- Fórmulas del catálogo (conversión, margen de contribución, CAC, LTV, MRR, churn, rotación, TACOS, CSAT): definiciones
  estándar de finanzas, marketing y operaciones; verifica la definición exacta que usa tu plataforma (por ejemplo,
  en Amazon, TACOS y conversión se calculan sobre reportes concretos) antes de comparar.
- Adelantado vs de resultado, vanidad vs accionable: práctica estándar de analítica de negocio. El catálogo no
  incluye metas ni cifras de referencia.
