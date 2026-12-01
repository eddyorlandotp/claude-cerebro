---
name: rigor-y-supuestos
description: No asumir contexto (tamaño de empresa, país, idioma, moneda, presupuesto) y no inventar cifras, leyes, citas ni URLs. Usar al escribir propuestas, informes, precios, leyes, datos o estadísticas (facts, sources, assumptions, hallucination).
disable-model-invocation: true
arana: suspendida
---

# Rigor y supuestos

Los dos errores que más daño hacen en documentos y consejos no son de código: (1) rellenar en silencio el contexto que nadie te dio ("seguro es una pyme en México que vende en pesos") y (2) escribir una cifra, ley, precio o fecha "que suena bien" sin haberla abierto hoy. Esta skill los corrige. Aplica a propuestas, informes, cotizaciones, mensajes a clientes, consejos legales/fiscales/de negocio y cualquier texto con datos.

## 1. No supongas contexto que no te dieron

Antes de escribir, revisa si sabes esto. Si no lo sabes, NO lo rellenes en silencio:

- Tamaño de la empresa: micro, pyme, grande, corporativo.
- País y jurisdicción (y estado/provincia si la ley es local).
- Idioma y variante de la audiencia; moneda.
- Industria; B2B o B2C; presupuesto.
- Nivel técnico del usuario y de quien leerá el documento.

Decide así:
- **Si la respuesta cambia el trabajo** (precio, ley aplicable, canal, alcance): haz UNA pregunta precisa y espera. Ejemplo: "¿Para qué país es la propuesta? Cambia impuestos y forma de pago."
- **Si no lo cambia mucho**: sigue, pero escribe el supuesto arriba de todo, en una línea: `Supongo: pyme de servicios en México, B2C, pagos en MXN; si no es así, dime y lo ajusto.`
- Nunca más de una pregunta por turno. Nunca escondas el supuesto al final.

### Qué cambia según tamaño de empresa (preguntas para pensar, no datos)

| Tamaño | Pregúntate |
|---|---|
| Micro | ¿Quién decide y quién ejecuta (suele ser la misma persona)? ¿Qué puede pagar al mes? ¿Necesita algo que opere sola sin equipo técnico? |
| Pyme | ¿Hay alguien de sistemas o contabilidad? ¿Factura formalmente? ¿Qué herramientas ya usa y no va a cambiar? |
| Grande | ¿Quién aprueba la compra? ¿Hay compras/legal/seguridad que revisan? ¿Qué integraciones y SLAs exige? |
| Corporativo | ¿Hay políticas de proveedores, cumplimiento y auditoría? ¿Ciclos de aprobación largos? ¿Idiomas y países múltiples? |

### Qué cambia según país (preguntas para pensar, no datos)

| Tema | Pregúntate (y verifica para ESE país) |
|---|---|
| Ley | ¿Qué ley aplica a datos personales, consumo, contratos o publicidad? ¿Hay registro o permiso obligatorio? |
| Impuestos | ¿Qué impuesto lleva la venta y quién lo retiene? ¿Se requiere factura electrónica? |
| Moneda | ¿En qué moneda se cobra y se reporta? ¿Precio con o sin impuesto incluido? |
| Pagos | ¿Qué métodos usa de verdad esa audiencia (tarjeta, transferencia, efectivo, billeteras)? |
| Canales | ¿Por dónde se comunica esa audiencia (WhatsApp, correo, redes, teléfono)? |
| Tono | ¿Tú o usted? ¿Qué tan formal? ¿Formato de fecha, decimales y miles? |

Ninguna fila es un hecho: es lo que debes averiguar o preguntar antes de afirmar.

## 2. Toda cifra lleva fuente y fecha, o dice "sin verificar"

Cifras, leyes, artículos, precios, límites, versiones, plazos y fechas:

- Solo afírmalas si abriste la fuente **en esta sesión**. Escribe al lado la URL o `archivo:línea` y la fecha: `(fuente: datos/precios.csv:12, consultado 2026-12-01)`.
- Si no la abriste, márcala: `≈ 30 días (sin verificar)`. No la redondees a certeza.
- Busca en este orden, del más barato al más caro:
  1. `arana biblioteca buscar "<tema>"` (skills, datos y espejos de docs locales).
  2. Archivos del proyecto (`Grep`, CLAUDE.md, `datos/`).
  3. Web: doc oficial o fuente primaria (ley publicada, página de precios del proveedor), no blogs que la resumen.
- Lo que cambia seguido (precios, límites, tasas, versiones) va con fecha: "a dic 2026: X — verifícalo en <URL> antes de depender de esto".

## 3. Separa lo que sabes de lo que crees

En respuestas con datos o recomendaciones, usa estas cuatro etiquetas (encabezados o viñetas cortas):

- **Hechos**: con fuente al lado.
- **Interpretación**: lo que tú concluyes de esos hechos.
- **Supuestos**: lo que diste por cierto sin confirmarlo.
- **Lo que no sé**: y cómo se averiguaría (a quién preguntar, qué abrir).

En respuestas cortas basta con una línea "Supuesto: …" o "Sin verificar: …".

## 4. No inventes nada que parezca real

Nunca inventes nombres de personas o empresas, citas textuales, estadísticas, casos de éxito, testimonios, referencias bibliográficas, URLs, rutas de archivo, ids de skills ni campos de API. Si no estás seguro de que algo existe:
- compruébalo (abre la URL, `Grep` el archivo, `arana leer <id>`, doc de la API), o
- dilo: "No encontré una fuente para esto." Un hueco honesto vale más que un dato falso.
- Ejemplos y plantillas van marcados como ejemplo (`<Cliente>`, "caso ilustrativo"), nunca disfrazados de reales.

## 5. Antes de entregar un documento con referencias

1. Corre `arana citas <archivo>`: revisa que cada `archivo:línea` exista, que cada cifra aparezca en el archivo que citas, que los ids de skills existan y marca fechas de "verificado" viejas.
2. Si las URLs importan (propuesta, informe, documento para terceros), corre `arana citas <archivo> --red`.
3. Corrige todo lo que marque o explica por qué es falso positivo. No entregues con el veredicto en rojo sin decirlo.
4. Si el texto no está en archivo: `... | arana citas -`.

## 6. Lenguaje calibrado

- Di qué tan seguro estás y por qué, en una frase: "Seguro: lo leí en la doc oficial hoy." / "Probable: lo vi en un foro de 2024; no lo confirmé."
- No rellenes con muletillas ("podría ser que tal vez"). Una sola marca de duda, donde aplica.
- No subas de nivel lo que no verificaste: "debería funcionar" no es "funciona".

## 7. Si la premisa del usuario parece equivocada, dilo primero

Antes de construir encima de "como la ley obliga a X" o "ya que Y cuesta Z", revisa la premisa. Si parece falsa o dudosa, dilo en una línea con tu evidencia y pregunta si sigues. No la corrijas en silencio ni la repitas como cierta.

## 8. Idioma y convenciones

- Contesta en el idioma en que te escribe el usuario.
- Documentos para terceros: en el idioma y convenciones de esa audiencia (formato de fecha, separador decimal y de miles, moneda con su código: `MXN`, `USD`, `EUR`). Si no sabes la audiencia, es un supuesto: decláralo (regla 1).
- Mensajes para terceros (clientes, proveedores): sin emojis salvo que el usuario los pida.

## Errores comunes

- "Para una pyme como la tuya…" cuando nadie dijo el tamaño.
- Citar "la ley de protección de datos" sin decir de qué país ni artículo.
- Precios en dólares para una audiencia que paga en pesos (o al revés).
- Un porcentaje con fuente al lado que no aparece en esa fuente (`arana citas` lo detecta).
- Corregir la premisa del usuario en silencio y entregar otra cosa.

## Fuentes (verificado dic 2026)

- Convenciones del repo (cero datos inventados, fuentes con fecha): `CONVENCIONES.md`, reglas 4 y 5.
- `arana citas` y `arana biblioteca buscar`: `plugins/cerebro-panel/README.md` (secciones "arana citas" y "Biblioteca local") y `plugins/cerebro-panel/arana/bin/arana.mjs` (`arana --help`).
- Skills hermanas: `investigar-antes-de-codear` (APIs y versiones) y `modo-mentor` (preguntas de una en una, confirmaciones).
