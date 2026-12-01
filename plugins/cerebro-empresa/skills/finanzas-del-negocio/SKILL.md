---
name: finanzas-del-negocio
description: Números de un negocio chico - flujo de efectivo a 13 semanas con calculadora, utilidad por unidad, estado de resultados mensual, cuánto reinvertir y cuándo no comprar más inventario. Usa con flujo de efectivo, me alcanza, finanzas, utilidad, cuánto gano, presupuesto.
disable-model-invocation: true
arana: suspendida
---

# Finanzas del negocio (para decidir, no para contabilidad)

Lo que corrige: Claude confunde utilidad con dinero en el banco, aprueba "comprar otro lote" porque el margen es
bueno sin ver que el pago al proveedor y la aduana dejan la caja en negativo, y mezcla el dinero del negocio con
el personal. Esta skill no sustituye al contador (impuestos, declaraciones): prepara los números para decidir.

## Las 3 preguntas que siempre se contestan con números

1. **¿Me alcanza?** → flujo de efectivo a 13 semanas (calculadora abajo).
2. **¿Gano dinero con cada venta?** → utilidad por unidad (`amazon-costos-y-margen` si es Amazon).
3. **¿El negocio en total gana?** → estado de resultados del mes (ventas − costos − gastos fijos).

Un negocio puede responder sí a la 2 y a la 3 y aun así quebrar por la 1: el inventario se paga semanas o meses
antes de venderse.

## Flujo de efectivo a 13 semanas (lo primero, siempre)

Plantilla: `plantillas/flujo.csv` (copiar a `datos/flujo.csv` del proyecto). Cada renglón: tipo (saldo, ingreso,
egreso), concepto, monto en MXN sin comas, semana en que pasa y cada cuántas semanas se repite.

```bash
node "<skill>/scripts/flujo.mjs" datos/flujo.csv --minimo 20000
```

Da el saldo semana por semana, la semana más apretada y la primera en que baja del mínimo. Explícalo así: "Esta
tabla dice cuánto habrá en el banco cada semana si todo pasa como lo anotamos. La alerta es la semana en que te
quedarías sin colchón."

Reglas:
- **Ingresos cuando llegan al banco**, no cuando se vende. Amazon deposita con desfase (revisa el calendario de
  pagos en Seller Central); un cliente con crédito paga a 30 días aunque firme hoy.
- **Egresos cuando salen**: anticipo al proveedor, saldo antes del embarque, flete, aduana (IGI + IVA + agente),
  anuncios, renta, sueldos, impuestos del mes.
- **Mínimo de caja**: al menos 1 mes de gastos fijos + lo que cueste un imprevisto de aduana. Escríbelo.
- Escenario malo obligatorio: ventas 30% más bajas y un retraso de 3 semanas en el embarque. Si en ese escenario la
  caja se vuelve negativa, el plan no está listo.
- Actualízalo cada semana (5 minutos): saldo real del banco en la semana 1 y mueve lo que ya pasó.

## Utilidad por unidad

- Precio sin IVA − costo puesto − comisiones/tarifas − anuncios por unidad − devoluciones = utilidad por unidad.
- Si es Amazon: usa la calculadora de `amazon-costos-y-margen`. Para otros canales, la misma lógica con sus
  comisiones (Mercado Libre, terminal, envío propio).
- **Punto de equilibrio** (unidades al mes) = gastos fijos del mes ÷ utilidad por unidad. Dilo en unidades por día:
  es más fácil de imaginar ("necesitas vender 6 al día para no perder").

## Estado de resultados del mes (una tabla)

| Concepto | Monto |
|---|---|
| Ventas sin IVA | |
| − Costo de lo vendido (costo puesto × unidades vendidas) | |
| = Utilidad bruta | |
| − Comisiones y tarifas de plataforma | |
| − Anuncios | |
| − Gastos fijos (renta, servicios, software, sueldos) | |
| = Utilidad de operación | |

- El inventario comprado y no vendido **no es gasto del mes**: es dinero guardado en cajas (por eso el flujo importa).
- Separa cuentas: una cuenta solo del negocio. Lo que el dueño saca es "retiro", no gasto.

## Reglas de decisión (escríbelas en `notas/decisiones.md`)

- **Comprar el siguiente lote** solo si: el flujo con escenario malo no baja del mínimo, el producto ya vendió al
  menos la mitad del lote anterior y la utilidad real por unidad (con anuncios) es la esperada.
- **Reinversión**: separa primero impuestos (lo que el contador indique) y un % fijo para el dueño; el resto se
  reinvierte. Sin esa regla, el negocio se come el sueldo o el sueldo se come el negocio.
- **Deuda o tarjeta para inventario**: solo si el flujo muestra cómo se paga antes de que generen intereses.
- Cualquier gasto grande o compromiso (lote, contrato, préstamo) lo decide el usuario; Claude presenta números y
  riesgos, no aprueba.

## Revisión financiera mensual (30 minutos, guiada)

1. Saldo real vs. lo que decía el flujo hace 4 semanas: ¿por qué la diferencia?
2. Estado de resultados del mes y comparación con el mes anterior.
3. Utilidad real por unidad de cada producto (con costos reales de `envios.csv`).
4. Inventario: días de stock y lo que tiene más de 150 días (dinero atorado).
5. Una decisión con fecha: qué se hace distinto el mes que entra.

## Qué NO hacer

- No dar números "aproximados" de memoria: siempre de los archivos del proyecto o de cotizaciones reales.
- No decidir régimen fiscal ni deducciones: eso es del contador (puedes preparar preguntas para él).
- No pedir ni guardar contraseñas del banco o datos de tarjetas: el usuario captura saldos a mano.

## Fuentes (verificado dic 2026)

- Método de flujo a 13 semanas y reglas de revisión: práctica estándar de finanzas para pymes; ideas de revisión
  financiera de TheCraigHewitt/skills (MIT), adaptadas.
- Retenciones de plataformas en México: ver `amazon-marca-y-cuenta` (LIF 2026).
