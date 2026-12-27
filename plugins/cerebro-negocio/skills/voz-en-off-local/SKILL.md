---
name: voz-en-off-local
description: Voz en off y narración con IA local y gratis (TTS) en español latino - elegir voz por oído, acento y seseo, calidez, mezcla con música y efectos, revisar palabras. Usa con voz, narrador, locución, acento, suena española, VoxCPM2.
disable-model-invocation: true
arana: suspendida
---

# Voz en off local en español latino

Lo que corrige: Claude elige la voz por una medición ("tiene seseo"), rehace el lote completo antes de que el usuario
la escuche, intenta volver "juvenil" una voz grave subiéndole el tono, y entrega audios que el usuario no puede abrir.

Para guion y ganchos usa `contenido-para-redes`; para montar con ffmpeg, `video-ffmpeg-y-clipping`; para servicios
que cobran por créditos, `videos-con-ia-generativa`.

## Reglas duras

1. **La voz la elige el usuario por oído.** Las mediciones solo descartan (palabras mal dichas, acento, ruido); nunca
   aprueban. Mientras no elija, no rehagas videos ni proceses la cola.
2. **Sin clonar a personas reales.** Diseña la voz con una descripción de texto. No imites a actores ni locutores.
3. **Una aprobación vale para lo que se aprobó.** "Me gusta para datos curiosos" no autoriza usarla en historias.
   Guarda la voz por categoría y bloquea el render de las categorías sin voz aprobada.
4. **Voz rechazada, voz retirada.** Bórrala de las opciones y no vuelvas a ofrecer variantes de ella salvo que lo pida.
5. **Avisa que la voz es generada con IA** donde la plataforma lo pida.
6. No gastes: si una opción cuesta créditos, dilo y espera un sí.

## Pedir bien la voz

Antes de generar, llena esto con lo que ya dijo el usuario y pregunta solo lo que falte:

| Dato | Ejemplo |
|---|---|
| Uso | datos curiosos, historias, anuncio |
| Edad y tono | adulto joven, ni grave ni agudo |
| Acento | latinoamericano neutro, con seseo, sin marca regional |
| Intención | cercano, conversacional, cálido, narrativo |
| Lo que NO | que suene de España, caricaturesco, acelerado, de comercial |

Traduce la intención a la descripción de la voz (muchos motores la entienden mejor en inglés): edad, origen, timbre,
ritmo y emoción. Ejemplo: "young adult Latin American man, warm mid-range voice, close and conversational, unhurried".

## Flujo barato primero

1. **Casting corto.** 3 voces de verdad distintas, no tres variantes de la misma. Todas leen el mismo texto: una frase
   común y una mini escena original del tipo de contenido real.
2. **Descarta antes de enviar.** Transcribe cada toma y compárala con el guion; tira las que cambian o se comen
   palabras. Escúchalas en busca de "s" española, cortes y respiraciones raras.
3. **Compara parejo.** Mismo volumen percibido (mismo valor de LUFS), sin música ni efectos.
4. **Entrega UN ZIP** con nombres claros (`Voz-1_historia.mp3`) y un LEEME de tres líneas. No dependas de un
   reproductor incrustado ni de "descargar todo".
5. **Espera la elección.** Mientras, avanza en lo que no depende de la voz (guiones, imagen, subtítulos).
6. **Fija la voz elegida**: guarda audio de referencia, descripción, semilla, pasos y versión del motor. Sin eso no
   podrás repetirla.
7. **Un video piloto** con la voz aprobada. El lote, solo cuando el piloto guste.

## Si no le gusta

- "Suena española": cambia el origen en la descripción y revisa la "s", la "z" y el ritmo. El seseo ayuda pero no basta.
  No cambies letras del guion para forzarlo ("sapato").
- "Le falta calidez": cambia intención y ritmo, no el volumen ni el ecualizador.
- "La quiero más joven": diseña **otra** voz. Subir el tono suena artificial.
- Tras dos rondas rechazadas, pide una referencia de estilo (un video que le guste) para describirlo, no para clonarlo.

## Mezcla

- La voz manda: baja música y efectos cuando habla.
- Datos curiosos aguantan música de fondo; en historias, poca o nada.
- No metas pausas para que luzca un efecto: voz y efecto conviven.
- Revisa en bocina de celular, no solo en audífonos.

## Motor local

VoxCPM2 (a dic 2026): Apache-2.0, incluye español, crea voces desde una descripción sin audio de referencia, sale a
48 kHz y pide unos 8 GB de video, CUDA 12 o superior y Python 3.10 a 3.12. La misma descripción puede dar resultados
distintos: genera de 1 a 3 tomas. Úsalo en su propio entorno de Python para no romper otros proyectos.

Para comprobar palabras: faster-whisper (MIT). Si falla al abrir un archivo, decodifica antes con ffmpeg y pásale el
audio ya decodificado.

Antes de generar, mira la memoria de video libre (`nvidia-smi`): si otro chat o un juego la ocupa, espera o avisa.

## Antes de decir "listo"

- [ ] La voz está aprobada por el usuario para esta categoría.
- [ ] La transcripción coincide con el guion, incluidos números y marcas.
- [ ] Los subtítulos siguen la voz real, no una duración estimada.
- [ ] El archivo se abre fuera de Claude y el volumen es parejo entre videos.

Al usuario dile qué cambió y qué escuchar: "Abre el ZIP y dime cuál te gusta; las tres dicen lo mismo".

## Verifica antes de confiar

Licencias, versiones y requisitos cambian: confírmalos en la página del modelo antes de instalar o vender algo con él.

## Fuentes (verificado dic 2026)

- VoxCPM: https://github.com/OpenBMB/VoxCPM
- VoxCPM2: https://huggingface.co/openbmb/VoxCPM2
- faster-whisper: https://github.com/SYSTRAN/faster-whisper
- Las reglas de elección, entrega y mezcla salen de trabajo real en esta configuración, no de una fuente externa.
