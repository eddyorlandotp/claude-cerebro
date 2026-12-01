---
name: importar-china-a-mexico
description: Importar productos de China a México para vender en Amazon - proveedor y muestras, Incoterms, flete, padrón de importadores, agente aduanal, IGI 2026, IVA, NOM de etiquetado e importador de registro para FBA. Usa con importar, Alibaba, aduana, pedimento, arancel, proveedor.
disable-model-invocation: true
arana: suspendida
---

# Importar de China a México (para Amazon FBA)

Lo que corrige: Claude da por hecho que Amazon importa por ti (no lo hace), supone aranceles de 2024, recomienda
DDP "porque es más fácil", olvida la NOM de etiquetado y deja que el usuario pague un lote completo sin muestra.

Datos fechados: `datos/importacion-mx.json` (padrón, IGI, IVA, DTA, mensajería, NOM, retenciones, Incoterms).

## Antes de contactar proveedores: ¿se puede importar esto?

1. **Fracción arancelaria**: pide al agente aduanal la fracción del producto y su IGI vigente. Desde el 1-ene-2026
   México subió aranceles a países sin tratado (China incluida): 5–50% según fracción, muchas en ~35%, y otro
   decreto en abr-2026. Nunca uses una tasa de memoria ni de un blog.
2. **Regulaciones no arancelarias**: NOM (etiquetado, eléctricos, juguetes), permisos (COFEPRIS en cosméticos,
   alimentos, suplementos, dispositivos médicos), padrón sectorial (calzado, textil y confección, entre otros).
3. **Restricciones de Amazon**: baterías de litio, líquidos y aerosoles (hazmat), categorías que piden aprobación.
   Si algo de esto aplica, dilo antes de seguir: cambia costos y tiempos.

Si el usuario es principiante, recomienda empezar por un producto **sin** NOM especial, sin baterías, sin
COFEPRIS, no frágil y que pese poco.

## El importador de registro (lo más olvidado)

- **Amazon no es importador** en envíos FBA a México ni recibe mercancía sin impuestos pagados. Amazon Global
  Logistics **no** llega a México.
- Opciones: (a) importar con su propio RFC + Padrón de Importadores + agente aduanal; (b) contratar una
  comercializadora/importadora que sea el importador (cuesta más; pide contrato y que el CFDI salga a su nombre).
- Padrón de Importadores (SAT): gratis, ~6 días hábiles. Requisitos en el JSON (RFC activo, e.firma, buzón
  tributario validado, domicilio localizado, al corriente, agente aduanal designado).

## Proveedor: cómo no perder el dinero

1. **3–5 proveedores** del mismo producto; compara precio, MOQ, tiempo de producción y comunicación.
2. Prefiere fabricante sobre trading company cuando el producto lleva tu marca o cambios; verifica años
   en la plataforma, auditorías de terceros y fotos reales de fábrica.
3. **Muestra siempre** antes del lote (ideal de 2 proveedores). Mide, pesa empacado (define la tarifa FBA) y
   pruébala de verdad. Fotos de la muestra al proyecto.
4. Especificación escrita antes de pagar: materiales, medidas, colores (Pantone), empaque, etiquetas en español
   (NOM-050), código FNSKU impreso o etiquetado, cajas máster con medidas y peso.
5. Pago: 30% anticipo / 70% contra inspección o contra BL es lo común; nunca el 100% por adelantado a un
   proveedor nuevo. Paga por la plataforma con protección (Trade Assurance o similar), no por transferencia
   a una cuenta personal.
6. Inspección previa al embarque (empresa de terceros) en lotes grandes o productos con defectos caros.

**Seguridad**: Claude no paga, no envía RFQ ni acepta cotizaciones por el usuario. Puede redactar mensajes y
comparar cotizaciones; el usuario los envía.

## Incoterms (dilo así de simple)

- **FOB** (recomendado al empezar con forwarder propio): el proveedor lo pone en el barco en China; desde ahí
  pagas flete y riesgo. Transparente para comparar.
- **EXW**: tú pagas desde la fábrica; solo si tu forwarder recoge en China.
- **CIF**: el proveedor paga flete y seguro mínimo, pero el riesgo ya es tuyo desde el puerto chino y no controlas
  al transportista. Úsalo con cuidado.
- **DDP**: el proveedor tendría que importar en México; uno chino sin RFC mexicano no puede legalmente. Un "DDP
  barato a México" suele ser subvaluación o contrabando: riesgo de decomiso y multas. **No lo recomiendes.**

## Flete

- Marítimo LCL (consolidado) o FCL (contenedor) a Manzanillo o Lázaro Cárdenas; aéreo para lotes chicos o
  urgentes; mensajería (courier) solo para muestras o lotes muy pequeños.
- Mensajería con régimen simplificado: tasa global 33.5% (19% en ciertos casos > USD 117 con guía), hasta
  USD 2,500 por destinatario (vigente desde 15-ago-2025; confirma RGCE 2026). Para inventario de Amazon casi
  siempre conviene importación formal con agente aduanal.
- Cotiza con 2–3 forwarders puerta a puerta hasta el almacén de Amazon, con agente aduanal incluido o separado.
  Pide desglose: flete, seguro, gastos en origen y destino, maniobras, almacenaje en puerto, honorarios.

## En la aduana

- Impuestos (el agente los calcula en el pedimento): IGI sobre valor en aduana; DTA 0.8% (con mínimo); IVA 16%
  sobre valor + IGI + DTA. El IVA es acreditable si el usuario tiene RFC con IVA, pero se paga en ese momento.
- Factura comercial y lista de empaque con valor **real**. Nunca subvaluar: multas, retención y pérdida de padrón.
- Etiquetado NOM-050 (y NOM-024 si es eléctrico) se revisa en aduana: si no cumple, retienen. Que el proveedor
  imprima la etiqueta en español o que la ponga un almacén de etiquetado autorizado antes del despacho.

## Llegada a Amazon

- La mercancía debe llegar ya despachada, con etiquetas FNSKU, cajas según los requisitos de envío y con la cita
  del plan de envío de Seller Central. Ver skill `amazon-fba-inventario`.
- Registra en `datos/envios.csv` del proyecto los costos reales y compáralos con lo estimado.

## Verifica antes de confiar

- IGI y regulaciones por fracción: agente aduanal (pide la respuesta por escrito).
- Reglas de mensajería y DTA: RGCE y RMF vigentes (SAT). Datos del JSON con fecha: si pasaron > 3 meses, reabre.
- Si una página de proveedor o blog dice algo distinto al SAT/DOF, manda el SAT/DOF.

## Fuentes (verificado dic 2026)

- Padrón de importadores: https://www.sat.gob.mx/minisitio/PadronImportadoresExportadores/pi_inscripcion.html
- Decreto IGI (DOF 29-dic-2025): https://dof.gob.mx/nota_detalle.php?codigo=5777376&fecha=29/12/2025
- Resumen aranceles 2026 (secundaria): https://www.ey.com/es_mx/technical/tax/boletines-fiscales/nuevos-aranceles-importacion
- Mensajería (RGCE 2025, 4a modificación): https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/documentos2025/rgce/rgce/4taRMRGCE_2025.pdf
- NOM en aduana (Anexo 26 RGCE 2026): https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/documentos2026/rgce/anexos/Anexo26delasRGCEpara2026.pdf
- Amazon no es importador (respuesta de Amazon en foro): https://sellercentral.amazon.com.mx/seller-forums/discussions/t/83d2a900-2124-4425-9b83-38f3d8102865
- Amazon Global Logistics (sin México): https://sell.amazon.com/programs/amazon-global-logistics
- Incoterms 2020 (ICC): https://iccwbo.org/business-solutions/incoterms-rules/incoterms-2020/
