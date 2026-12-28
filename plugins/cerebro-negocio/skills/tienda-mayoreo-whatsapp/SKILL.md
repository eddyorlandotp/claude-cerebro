---
name: tienda-mayoreo-whatsapp
description: Operar una tienda de mayoreo con pedidos por WhatsApp y surtido de proveedores locales - catálogo, existencias, fotos, precios, transferencia, paquetería, panel guiado. Usa con mayoreo, catálogo, pedido, proveedor, existencias, sin stock.
disable-model-invocation: true
arana: suspendida
---

# Tienda de mayoreo con pedidos por WhatsApp

Lo que corrige: Claude sube productos en masa con el nombre de uno y la foto de otro, publica imitaciones, deja ver al
proveedor o el costo, cobra antes de saber si hay existencia, y arma un panel que solo entiende quien lo programó.

Para elegir qué vender usa `tienda-online-y-productos`; para escribirle a proveedores y clientes,
`comunicacion-profesional`; para anunciar, `plan-de-marketing` y `contenido-para-redes`.

## Reglas duras

1. **Primero existencia, luego cobro.** Si el inventario es del proveedor, "disponible" en su página no es garantía.
   El pedido entra como solicitud; se confirma existencia y peso, y solo después se mandan los datos de pago.
2. **El pago se confirma en la cuenta del banco**, no con la captura que manda el cliente.
3. **Nunca muestres** proveedor, costo, margen ni notas internas: ni en la página, ni en nombres de archivo, ni en la
   respuesta de la API. Compruébalo leyendo lo que recibe el navegador.
4. **Nada de imitaciones.** Un logo o personaje ajeno en un producto que no es original no se publica. Taparlo en la
   foto o cambiarle una letra al nombre no lo arregla: engaña al cliente y sigue siendo riesgo de marca. Un genérico se
   anuncia como "marca genérica".
5. **Productos delicados aparte**: cosméticos, suplementos, medicamentos, líquidos, baterías y encendedores. Márcalos y
   dile al usuario qué falta comprobar (permiso, etiqueta, si la paquetería los acepta).
6. **Borrar es distinto de agotar.** Antes de un borrado masivo guarda un respaldo completo y revisa que ningún pedido
   dependa de esos productos.
7. Cambios en la tienda en vivo, precios y mensajes a terceros: con el sí del usuario.

## Cargar productos sin errores

1. Extrae a un archivo con un renglón por producto: id del proveedor, nombre original, costo, foto, disponible.
2. Quita duplicados contra lo que ya está publicado, por id o por foto; los nombres cambian.
3. **Mira cada foto** antes de escribir nombre y descripción: el nombre sale de lo que se ve. Júntalas en hojas de
   contacto con su número para revisar muchas de una vez y gastar menos.
4. Marca lo que no sabes (medida, color, piezas por paquete) como "por confirmar". No lo inventes.
5. Guarda el nombre original del proveedor en privado: con ese se surte el pedido.
6. Carga en un lote, con respaldo antes, y verifica en vivo: número de productos, nombre, precio y foto de cada uno.
   Si falla una foto, repite esa; no des el lote por bueno.
7. Entrega la lista de **lo que no subiste y por qué** sin que la pidan.

## Precio y envío

```
precio = (costo + empaque) × (1 + ganancia), redondeado
total  = productos + envío real por peso y zona
```

- La ganancia la decide el usuario. Muéstrale también cuánto queda en pesos en un pedido mínimo.
- Peso estimado se marca como estimado: pésalo al comprar y corrige el dato.
- Define pedido mínimo, zonas, días de entrega y quién paga el envío, y ponlos donde el cliente los vea antes de pedir.

## El pedido, paso a paso

| Estado | Qué hace el usuario | Mensaje al cliente |
|---|---|---|
| Solicitud | Pregunta existencia al proveedor | "Recibimos su pedido, confirmamos existencias" |
| Confirmado | Revisa total con envío | Total y datos de pago |
| Pagado | Ve el dinero en su banco | "Recibimos su pago" |
| Surtido | Compra, revisa, pesa y empaca | — |
| Enviado | Captura la guía | Paquetería y número de guía |
| Entregado | Cierra | Agradece y pide opinión |

El panel muestra **un solo botón principal**: el siguiente paso. Un empleado nuevo debe poder usarlo sin explicación.
Escribir por WhatsApp y cambiar el estado son acciones distintas: abrir el chat no significa que el mensaje se envió.

## Hablar con proveedores

- Mensajes de dos o tres renglones, una pregunta por mensaje, solo lo que impide vender (existencia, piezas por paquete).
- No mientas sobre quién eres ni para qué lo quieres. Si el usuario no quiere contar un detalle, omítelo.
- Pide permiso para usar sus fotos; mientras, prefiere fotos propias.

## Obligaciones con el cliente (México)

La Ley Federal de Protección al Consumidor (última reforma publicada en el DOF el 12-12-2025) pide, en ventas por
medios electrónicos, dar antes de la compra domicilio físico, teléfono y medios para reclamar, y todos los costos y
formas de pago (artículo 76 Bis). En ventas hechas fuera del local (artículo 51), el consumidor puede revocar en cinco
días hábiles desde la entrega o la firma, lo último que ocurra: se le devuelve el precio y él paga flete y seguro
(artículo 56). Si la devolución es por garantía, el envío lo cubre el vendedor, salvo pacto en contrario (artículo 53).
No es asesoría legal: ver `legal-y-contratos`.

El domicilio lo decide el usuario. No publiques uno personal sin preguntarle ni inventes otro.

## Antes de decir "ya está lista"

- [ ] Un pedido de prueba completo, desde un celular, hasta "entregado".
- [ ] Ningún nombre contradice su foto (muestra al azar de 20, y todo lo recién cargado).
- [ ] Lo que recibe el navegador no trae proveedor ni costo.
- [ ] Se ve bien en celular y en pantalla ancha.
- [ ] Hay respaldo de productos y pedidos, y se probó restaurarlo.
- [ ] Al usuario se le dijo qué quedó fuera, qué es estimado y qué falta confirmar.

## Fuentes (verificado dic 2026)

- LFPC, artículos 51, 53, 56 y 76 Bis: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf
- El resto son reglas de operación aprendidas en trabajo real, no de una fuente externa.
