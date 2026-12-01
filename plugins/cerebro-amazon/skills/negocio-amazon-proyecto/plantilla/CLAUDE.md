# Negocio en Amazon (proyecto)

Este folder es el negocio del usuario: datos reales, decisiones y pendientes. El conocimiento general vive en el
plugin `cerebro-amazon` (skills `amazon-*`, `importar-china-a-mexico`); aquí solo van SUS datos.

## Cómo trabajar aquí
- Antes de opinar de un producto, abre `datos/productos.csv` y `notas/decisiones.md`: no repitas análisis ya hechos.
- Números de dinero: siempre con la calculadora (`amazon-costos-y-margen`), nunca de memoria. Guarda el resultado
  en `datos/productos.csv` (columnas de margen) con la fecha.
- Tarifas, aranceles y reglas cambian: cada cifra lleva fecha y fuente. Si tiene más de 3 meses, re-verifícala.
- Nada que gaste dinero o publique (comprar inventario, pagar flete, lanzar campañas, publicar un listing) sin que
  el usuario diga que sí en el chat.
- Cuando algo costó trabajo descubrirlo (un requisito de aduana, un error de Seller Central), guárdalo como receta:
  `arana receta agregar --cuando "..." --hacer "..."`.

## Archivos
- `datos/productos.csv` — candidatos y productos: estado, costos, margen, decisión.
- `datos/proveedores.csv` — proveedores contactados, precios, MOQ, muestras, calificación.
- `datos/envios.csv` — cada embarque: fechas, unidades, costos reales (para comparar contra lo estimado).
- `notas/decisiones.md` — qué se decidió y por qué (una línea por decisión, con fecha).
- `notas/pendientes.md` — lo que falta, en orden.
