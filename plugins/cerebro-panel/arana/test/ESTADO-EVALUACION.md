# Estado de la evaluación de la araña (2026-12-01)

Terminado. El trabajo completo está en el commit `0b7e7a4` de la rama `arana-evaluacion` (sin push).

- Arnés: `arana/lib/evaluar.mjs` y `arana evaluar [archivo] [--json] [--fallos] [--reserva|--todo]`. Hecho.
- Casos: `casos-arana.json`, 337 casos en 7 clases. Cada skill `cerebro-*` aparece al menos dos veces (las manuales, como `prohibidas`). Reserva: 82 casos (24.3%), marcados antes de afinar. Incluye el caso real "¿me conviene cerrar la anterior?" y 4 análogos (Amazon, Roblox, web, Solana), que van en el conjunto de ajuste. Hecho.
- Línea base: medida con el código del commit e005aab, en ajuste y en reserva. Está en `evaluacion-arana.json`. Hecho.
- Mecanismos agregados (en `recomendar.mjs` y `texto.mjs`), todos hechos:
  - una palabra cuenta una vez (no se suman sus sinónimos);
  - verbos de decisión sin peso de concepto;
  - si hay tema claro, un tema nunca mencionado pide evidencia fuerte;
  - palabras de dos sentidos;
  - tema de la conversación por skill;
  - nombre del plugin tal cual con más peso;
  - en charla larga, 3 conceptos regados cuentan como evidencia;
  - corrección de faltas;
  - raíces de verbos conjugados, frases de charla, "base de datos" como un solo concepto y sinónimos mexicanos;
  - índice v5.
- Reserva: corrida una sola vez al final. Recall 76.8% → 89.9%, precisión 69.6% → 70.1%, silencio igual (92.3%). Hecho.
- Pisos: `casos-arana.test.mjs`. `node --test`: 176/176 en verde. `claude plugin validate`: pasa. Hecho.
- README: sección "Evaluación de la araña". Hecho.

## Qué falta o empeoró

- La precisión en `platica` bajó: de 76.7% a 66.7% en el ajuste y de 87.5% a 71.4% en la reserva.
- Fallos conocidos: `d-cod-rendimiento`, `c-ia-rag`, `c-tra-fundamental`, `p-emp-marketing`, `p-web-bd`, `p-emp-ventas`, `p-neg-validar`, `n-renombra`, `n-largo-filosofia` y `m-cv-rfc`.
