---
name: videos-con-ia-generativa
description: Producir videos, fotos de producto y anuncios con IA generativa que cobra por créditos (Higgsfield u otro MCP) - documental, anuncio de negocio local, maqueta y costo antes de gastar. Usa con video IA, documental, anuncio, créditos, Higgsfield.
disable-model-invocation: true
arana: suspendida
---

# Videos e imágenes con IA generativa (servicios por créditos)

Lo que corrige: Claude lanza generaciones caras sin decir cuánto cuestan, genera todo de golpe y después
descubre que el guion no servía, mete testimonios inventados en anuncios, y entrega clips sueltos en vez de
un video montado.

Aplica a cualquier servicio que cobre por créditos o por segundo (Higgsfield, generadores de video/imagen/voz
por MCP o API). Para el montaje final con comandos usa `video-ffmpeg-y-clipping`; para ganchos y guiones de
redes, `contenido-para-redes`.

## Reglas duras (gastan dinero real)

1. **Nada se genera sin cotizar primero.** Antes de cada lote, di: qué vas a generar, cuántas piezas, el costo
   estimado en créditos (usa la herramienta de estimación del servicio si existe, por ejemplo una de
   `estimate_*_cost`) y el saldo que queda. **Espera un "sí" explícito.** Un "sí" vale para ese lote, no para los siguientes.
2. **Barato primero, caro al final.** Guion, storyboard, voz de prueba y 1–2 imágenes clave antes de pedir video.
   El video es lo más caro: genéralo solo cuando el usuario aprobó guion y estilo.
3. **Un cambio = una regeneración cotizada.** Si algo sale mal, explica por qué crees que salió mal y qué vas a
   cambiar en el prompt antes de volver a gastar. No reintentes en bucle.
4. **Sin personas reales ni marcas ajenas** sin permiso: no clones la voz ni la cara de alguien que no dio su
   consentimiento, ni uses logos o personajes con derechos.
5. **Sin testimonios inventados.** Un anuncio "estilo testimonio" con un cliente que no existe es publicidad
   engañosa; Meta prohíbe en sus anuncios los "apoyos no autorizados". Usa formato demostración o voz de marca, o
   testimonios reales con permiso por escrito.
6. **Avisa que es IA** cuando la plataforma lo pida (etiquetas de contenido generado con IA en TikTok, Meta, YouTube).
   Revisa la regla vigente de la plataforma antes de publicar.

Explícale al usuario en 1–2 frases: "Primero armamos guion y una maqueta barata; te digo cuántos créditos cuesta
el video completo y solo genero cuando digas que sí."

## Conectar el servicio

- Higgsfield tiene conector MCP oficial para Claude: `https://mcp.higgsfield.ai/mcp` (en claude.ai: Personalizar →
  Conectores → conector personalizado). Si ya ves herramientas `generate_video`, `generate_image` o
  `estimate_video_cost` en la sesión, ya está conectado: no lo vuelvas a configurar.
- Antes de usar un modelo, consulta las herramientas de exploración del propio servicio (lista de modelos,
  precios, duración máxima, relaciones de aspecto). Los modelos y precios cambian cada pocas semanas: **no los
  escribas de memoria**.

## Flujo de producción (cualquier pieza)

1. **Brief** (en `produccion/<proyecto>/brief.md`): objetivo, público, plataforma y formato (9:16, 4:5, 16:9, 1:1),
   duración, tono, presupuesto máximo en créditos.
2. **Guion con gancho**: los primeros 1–2 s deciden si lo ven (ver `contenido-para-redes`). Guion por escenas con
   duración de cada una.
3. **Maqueta y costo**: lista de planos (escena → tipo: imagen fija animada, video, solo texto), voz y música.
   Suma créditos por plano. Muestra la tabla y el total.
4. **Rodaje** por lotes aprobados: primero voz en off (así sabes la duración real), luego imágenes, luego video.
5. **Montaje** local con ffmpeg (música, subtítulos, textos, cortes): no gasta créditos. Normaliza audio y exporta
   al formato de la plataforma.
6. **Entrega**: archivo final, miniatura, texto para publicar y un registro `costos.md` con créditos gastados por
   pieza (sirve para cotizar al cliente la próxima vez).

## Plantilla: documental corto para YouTube

Pídele al usuario (o propón y confirma) estos bloques. Es el esqueleto del prompt y del guion:

| Bloque | Qué lleva |
|---|---|
| Tema, fecha y contexto | Qué pasó, cuándo, dónde, por qué importa hoy |
| Intro (gancho) | La pregunta o imagen más fuerte, en 10–15 s |
| Hitos | 3–6 momentos en orden, cada uno con una imagen clara |
| Giro final | Lo que el espectador no esperaba o la consecuencia |
| Estética | Época, paleta, tipo de plano, música |
| Fuentes | Notas de prensa, documentos, entrevistas que respaldan cada hecho |

Reglas del documental:
- **Cada afirmación factual lleva fuente** en `fuentes.md`. Lo que solo cuenta una parte se narra como su versión
  ("según él…", "según la empresa…"), no como hecho.
- Las imágenes generadas de hechos reales son **recreaciones**: dilo en pantalla o en la descripción.
- Para 10+ minutos, cotiza por capítulos y genera capítulo por capítulo.

## Plantilla: anuncio para un negocio local

Entrada por negocio: su web, su ficha de Google Maps (nombre, giro, reseñas, fotos, horario) y el formato.

- **Datos del negocio**: si hay que leer muchas fichas de Google Maps, el actor de Apify `compass/crawler-google-places`
  lo hace (a nov 2026: cobro por evento desde USD 1.50 por 1,000 lugares; el plan gratis de Apify trae USD 5 de uso al
  mes sin tarjeta; verifica en apify.com/pricing). Para 1–5 negocios basta con leer la ficha a mano.
  La API key de Apify va en un secreto o variable de entorno, nunca en el chat ni en git.
- **Usa solo lo que el negocio ya publicó** (sus fotos, sus reseñas públicas citadas tal cual, con permiso del dueño si
  el anuncio se va a pagar). No inventes premios, años de experiencia ni precios.
- Primer anuncio: el más caro (definir estilo). Los siguientes reusan estilo y estructura y salen más baratos:
  cotízalos aparte.
- **Como servicio de venta** ("le hago el anuncio y se lo enseño"): el anuncio de muestra va con marca de agua o en
  baja resolución hasta que el negocio acepta. Precio y alcance por escrito (ver `propuestas-freelance`).

## Fotos de producto con IA

- Parte de fotos reales del producto (ángulos, etiqueta legible). La IA cambia fondo, luz y escena, **no el producto**:
  compara forma, color, tamaño y texto de la etiqueta contra el original antes de entregar. Si cambia, no sirve para vender.
- Genera 2–4 variantes de prueba, elige con el usuario y luego genera el set completo.

## Errores comunes

| Error | Qué hacer |
|---|---|
| Video con duración distinta a la voz | Genera la voz primero y corta los planos a su duración |
| Texto deforme dentro del video generado | Pon los textos en el montaje con ffmpeg, no en el prompt |
| Personaje cambia de cara entre planos | Usa la función de referencia/personaje del servicio, o planos sin cara |
| Se acabaron los créditos a mitad | Cotiza todo antes; genera por capítulos; guarda lo ya generado |
| Formato equivocado para la plataforma | Fija el formato en el brief y revísalo antes de cada lote |

## Verifica antes de confiar

Modelos, precios en créditos, límites de duración y reglas de etiquetado de IA cambian seguido. Antes de cotizar
o publicar, confírmalos con las herramientas del propio servicio, Context7 (si está instalado) o WebFetch a la página
oficial. Al terminar, dile al usuario cómo comprobar el resultado: abrir el archivo final, ver que dura lo previsto, que
el audio se escucha parejo y que el saldo de créditos bajó lo cotizado.

## Fuentes (verificado nov 2026)

- Conector MCP de Higgsfield para Claude: https://higgsfield.ai/mcp?tab=claude
- Higgsfield (precios en créditos): https://higgsfield.ai/
- Apify Google Maps Scraper: https://apify.com/compass/crawler-google-places
- Apify precios y plan gratis: https://apify.com/pricing
- Meta, prácticas comerciales prohibidas en anuncios: https://transparency.meta.com/es-la/policies/ad-standards/deceptive-content/prohibited-commercial-practices/
- Idea del flujo idea → guion → maqueta con costo → rodaje → montaje: recursos públicos de skilio.com (resumido, sin copiar)
