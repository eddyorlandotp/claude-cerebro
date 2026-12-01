---
name: amazon-marca-y-cuenta
description: Marca y salud de la cuenta de vendedor en Amazon - registro en IMPI y Brand Registry, reseñas sin violar reglas, precios que no disparen suspensión, métricas de cuenta, RFC y retenciones. Usa con Brand Registry, marca, IMPI, suspensión, reseñas, salud de cuenta, RFC vendedor.
disable-model-invocation: true
arana: suspendida
---

# Marca y salud de la cuenta en Amazon

Lo que corrige: Claude propone tácticas que suspenden cuentas (pedir reseñas a cambio de algo, subir precios en
temporada "porque sí", inflar el precio antes de una oferta), y da por hecho que la marca se registra en un día.
Una cuenta suspendida congela el dinero y el inventario: aquí se va lento y por escrito.

## Marca: IMPI y Brand Registry

1. **Busca antes** de enamorarte del nombre: acervo de marcas del IMPI y en Amazon (que no exista ya). Revisa
   también EUA (USPTO) si piensa vender allá.
2. **Registra en IMPI** la marca en la clase del producto (clasificación de Niza). El trámite tarda meses; la
   solicitud tiene número desde que se presenta.
3. **Brand Registry** pide marca registrada **o solicitud en trámite** de una oficina aceptada. Amazon acepta
   solicitudes pendientes explícitamente cuando se presentan por **IP Accelerator** (despachos que Amazon lista).
   Si se presenta directo en IMPI, confirma en la página de Brand Registry si esa solicitud pendiente se acepta
   hoy (no se pudo verificar en dic 2026).
4. Con Brand Registry: A+, Sponsored Brands, tienda de marca, herramientas contra copias y, en EUA/MX según
   disponibilidad, Vine. Sin él, no prometas esas herramientas.
5. Claude no llena trámites legales por el usuario: explica, prepara la información y recomienda un despacho de
   propiedad intelectual si hay dudas de clase o de parecido con otra marca.

## Reseñas: lo permitido y lo que suspende

Permitido:
- Botón "Solicitar una reseña" de Seller Central (uno por pedido) o el mensaje automático equivalente.
- Vine (si está disponible y hay Brand Registry).
- Inserto en la caja que pide opinión **neutral**, sin pedir 5★ y sin ofrecer nada.

Prohibido (motivo frecuente de suspensión):
- Reembolsos, regalos, descuentos o sorteos a cambio de reseña; pedir solo reseñas positivas; pedir a amigos y
  familia; desviar a los insatisfechos para que no reseñen; comprar reseñas o "servicios de reseñas".
- Cambiar un listing con reseñas a otro producto para heredar sus reseñas.

## Precios que no disparan alertas

- Política de precios justos: Amazon puede desactivar ofertas con precio mucho mayor que precios recientes o que
  el de otros sitios. Nada de subir precio de golpe por poco stock, "precio de fin de semana" o temporada sin
  causa de costo.
- No subas el precio antes de una oferta para que el descuento se vea más grande: las ofertas comparan contra
  precios recientes y eso es justo lo que la política castiga.
- Si se usa una herramienta de reprecio automático, con piso (costo + margen mínimo) y tope de cambio diario.

## Métricas de salud (revisa cada semana)

- En Seller Central → Rendimiento → Salud de la cuenta: índice de salud (escala propia de Amazon), tasa de
  defectos de pedido, cancelaciones, envíos tardíos (en FBA los maneja Amazon) y **quejas de propiedad
  intelectual o de autenticidad** (las más graves).
- Responde mensajes de clientes en < 24 h (con FBA, Amazon atiende logística; el producto y las dudas son tuyos).
- Cualquier aviso de política: no respondas al momento. Lee el aviso completo con el usuario, reúne evidencia
  (facturas del proveedor, fotos, registro de marca) y redacta una respuesta concreta: causa, qué se corrigió y qué
  se hará para que no vuelva a pasar. El usuario la envía.

## Lo fiscal mínimo para vender (México)

- RFC con actividad empresarial (o RESICO si califica); sin RFC, Amazon retiene 20% de ISR y 100% del IVA.
- Con RFC, en 2026 la plataforma retiene ISR 2.5% y 50% del IVA cobrado a personas físicas (LIF 2026 art. 25).
- RESICO: ingresos hasta 3.5 millones al año, ISR 1–2.5% sin deducciones. Con costos altos de importación,
  Actividad Empresarial (que deduce costos) puede convenir más: **la decisión es con un contador**, Claude solo
  prepara la comparación con números del proyecto.
- El RFC también es requisito del Padrón de Importadores (ver `importar-china-a-mexico`).

## Qué NO hacer

- No escribir reclamos de propiedad intelectual contra otros vendedores sin pruebas (un reclamo falso también
  suspende).
- No crear una segunda cuenta de vendedor (prohibido salvo excepción aprobada por Amazon).
- No compartir credenciales de Seller Central con herramientas o personas; usa los permisos de usuario de Seller
  Central si alguien más ayuda.

## Verifica antes de confiar

- Requisitos de Brand Registry y políticas de reseñas y precios cambian: abre las páginas oficiales en la sesión.
- Retenciones y regímenes: LIF y LISR vigentes; para decidir régimen, contador.

## Fuentes (verificado dic 2026)

- Requisitos de Brand Registry (8 ago 2025): https://sell.amazon.com/es/blog/brand-registry-requirements
- Retenciones plataformas 2026: https://www.diputados.gob.mx/LeyesBiblio/pdf/LIF_2026.pdf (art. 25-VI)
- RESICO (LISR 113-E): https://wwwmat.sat.gob.mx/articulo/58780/articulo-113-e
- Marcas en México: https://acervomarcas.impi.gob.mx
- Riesgos de precios y ofertas: identificados al revisar nexscope-ai/Amazon-Skills (sus tácticas de precio NO se adoptan).
