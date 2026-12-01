---
name: negocio-amazon-proyecto
description: Arrancar o retomar el proyecto del negocio en Amazon (FBA, importación) - carpeta con CLAUDE.md, productos, proveedores, envíos y decisiones en CSV que Claude lee y actualiza. Usa con nuevo proyecto Amazon, negocio FBA, mi tienda en Amazon.
disable-model-invocation: true
arana: suspendida
---

# Proyecto del negocio en Amazon

Lo que corrige: Claude analiza el mismo producto tres veces en tres sesiones, inventa costos "aproximados" y
pierde lo que ya se decidió. La solución es una carpeta del negocio con datos en archivos simples (CSV y
Markdown) que se leen al empezar y se actualizan al terminar.

Separa siempre:
- **El plugin `cerebro-amazon`** = conocimiento general (cómo investigar, importar, anunciar). Igual para todos.
- **La carpeta del proyecto** = los datos del usuario (sus productos, proveedores, costos reales, decisiones).
  Nunca va dentro del repo de claude-cerebro (es público).

## Arrancar un proyecto nuevo

1. Pregunta dónde quiere la carpeta (por defecto `~/Documents/negocio-amazon` en Windows o `~/negocio-amazon`).
   Explícale en una frase: "Aquí van a vivir tus datos del negocio; yo los leo cada vez que trabajemos en esto".
2. Copia la plantilla que viene con esta skill (carpeta `plantilla/` junto a este SKILL.md):
   ```bash
   arana leer cerebro-amazon:negocio-amazon-proyecto   # la primera línea dice la carpeta de la skill
   cp -r "<carpeta de la skill>/plantilla/." "<carpeta del proyecto>/"
   ```
   En PowerShell: `Copy-Item -Recurse "<carpeta de la skill>\plantilla\*" "<carpeta del proyecto>"`.
3. `git init` en la carpeta y primer commit (red de seguridad; usa la skill `red-de-seguridad-git`). Agrega a
   `.gitignore` cualquier archivo con credenciales (SP-API, Ads API) — mejor: no guardes credenciales ahí.
4. Llena `notas/pendientes.md` con el usuario en 5 minutos: marketplace (Amazon.com.mx, .com o ambos), si ya
   tiene RFC con actividad empresarial, presupuesto para el primer lote, y qué tipo de producto le interesa.
5. Pídele que abra esa carpeta como proyecto en la app de Claude (o cambia de carpeta con la herramienta de la
   app) para que el `CLAUDE.md` se cargue solo cada vez.

## Retomar (cada sesión en el proyecto)

- Lee `notas/pendientes.md` y las últimas 10 líneas de `notas/decisiones.md` antes de proponer nada.
- Si el usuario pregunta por un producto, búscalo primero en `datos/productos.csv`. Si ya se descartó, di por qué
  (con la fecha) en vez de reanalizarlo desde cero.

## Reglas de los datos

- **Un renglón por cosa, una columna por dato.** No metas párrafos en celdas; para eso está `notas/`.
- **Fechas en `AAAA-MM-DD`**, dinero en MXN salvo columnas `_usd`. Sin símbolos de moneda en las celdas.
- **Estimado vs. real**: `envios.csv` guarda ambos (`costo_estimado_por_unidad_mxn` y `costo_real_por_unidad_mxn`).
  Cuando llegue un embarque, compara y avisa si la diferencia pasa de 10%: eso cambia los márgenes de todo.
- **Edita CSV con un script o con cuidado**: comas dentro de un texto van entre comillas. Antes de reescribir un
  CSV, léelo completo; después, verifica que las columnas siguen igual (`head -1`).
- **Las decisiones no se borran**, se agregan: "2026-12-10 — descarto termo X — margen 9% con IGI 35%".

## Al cerrar una sesión de trabajo

1. Actualiza los CSV con lo que cambió (nuevo producto, cotización, embarque).
2. Agrega a `notas/decisiones.md` lo que se decidió, con el porqué.
3. Reescribe `notas/pendientes.md` en orden de prioridad.
4. Commit con mensaje claro. Dile al usuario en 2 líneas qué quedó y qué sigue.

## Qué NO hacer

- No guardes contraseñas, tokens de SP-API/Ads API, datos bancarios ni el RFC completo del usuario en estos
  archivos. Si el usuario los pega, pídele que los quite (usa `secretos-y-llaves`).
- No compres, pagues, publiques ni lances campañas desde aquí: el proyecto registra; las acciones con dinero
  las confirma el usuario en el chat.
- No uses datos de otro proyecto o de memoria cuando el CSV dice otra cosa: el CSV manda.

## Fuentes (verificado dic 2026)

- Estructura propia de claude-cerebro (CONVENCIONES.md); recetas: `arana receta` (cerebro-panel).
