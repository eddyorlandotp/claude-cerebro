---
name: micro-saas-en-vps
description: Rehacer una herramienta web con marca propia (solo propia, open source o con permiso), publicarla en un VPS con SSH seguro y monetizarla con anuncios o suscripción. Usa con micro-SaaS, clonar app, VPS, SSH, AdSense.
disable-model-invocation: true
arana: suspendida
---

# Micro-SaaS propio en un VPS

Lo que corrige: Claude acepta "copia este software" sin revisar si se puede, pide la contraseña root o la llave
privada por el chat, deja el servidor con login por contraseña, conecta funciones de IA a la cuenta personal del
usuario sin tope de gasto, y activa cobros reales antes de que alguien haya mostrado interés.

## Paso 0: ¿se puede rehacer? (antes de escribir código)

Pregunta y anota en `NOTAS.md` del proyecto:

| Caso | ¿Se puede? | Cómo |
|---|---|---|
| Software del propio usuario | Sí | Normal |
| Open source | Sí, **respetando su licencia** | Lee el archivo `LICENSE`. MIT/BSD/Apache: conserva el aviso de copyright. GPL: si lo distribuyes, tu código también queda GPL. **AGPL: si lo ofreces como servicio web, debes publicar tu código fuente** |
| Software comercial ajeno | **No se copia** su código, textos, imágenes, logo ni nombre | Solo se puede hacer una herramienta propia que resuelva el mismo problema, escrita desde cero, con diseño y marca propios. Las ideas y funciones genéricas (ej. "generador de códigos QR") no son de nadie; el código y la marca sí |
| Con permiso por escrito del dueño | Sí | Guarda el permiso |

Si el usuario pide copiar un producto comercial "igualito", explícale en 1–2 frases el riesgo (demanda, baja del
hosting, rechazo de AdSense) y ofrece la versión propia. No descargues ni descompiles software de pago.

## Paso 1: validar antes de construir en grande

Usa `validar-idea` (cerebro-negocio): landing + lista de espera o la herramienta mínima gratis primero. Las
herramientas chicas que mejor funcionan con anuncios resuelven **una** tarea que la gente busca en Google
(convertir, generar, calcular) y cargan rápido.

## Paso 2: el servidor (VPS)

Para una herramienta estática o con poco backend, primero considera Cloudflare Workers/Pages (gratis, sin servidor
que mantener; ver `cloudflare-gratis-decisiones`). Usa VPS si necesitas procesos largos, base de datos propia o
binarios del sistema.

- Imagen: **Ubuntu LTS** (24.04 a nov 2026) o la que el usuario ya conozca.
- **Llaves SSH, nunca contraseñas por chat:**
  1. Genera la llave en la PC del usuario: `ssh-keygen -t ed25519 -C "vps-<proyecto>"` (en Windows funciona igual
     en PowerShell o Git Bash; queda en `~/.ssh/`).
  2. Al usuario solo le muestras el contenido de **`~/.ssh/<llave>.pub`** (la pública) para que la pegue en el panel
     del proveedor. La privada (sin `.pub`) **nunca** se imprime, se copia al chat ni se sube a git.
  3. Pide al usuario solo la IP o el hostname. Si el proveedor le dio una contraseña root, que la use él en su
     terminal; tú no la pides.
- **Endurecer en la primera sesión** (explica cada paso en una línea y confirma antes de cerrar el acceso root):
  usuario no-root con `sudo`, `PasswordAuthentication no` y `PermitRootLogin prohibit-password` en sshd,
  firewall (`ufw allow OpenSSH`, `ufw allow 80,443/tcp`, `ufw enable`), actualizaciones automáticas
  (`unattended-upgrades`). **Antes de desactivar el login por contraseña, comprueba en una segunda conexión que la
  llave entra**; si no, te quedas fuera del servidor.
- HTTPS con Caddy (certificados automáticos) o Nginx + certbot. Dominio propio apuntando a la IP.
- Respaldos: snapshot del proveedor + copia de la base de datos fuera del VPS (ver `base-de-datos-practica`).

## Paso 3: funciones de IA dentro de la herramienta

- **No conectes la web pública a la suscripción personal de Claude del usuario** (Pro/Max). Esos planes son para su
  uso personal; para un producto que usan otras personas usa la **API con su propia API key**, con tope de gasto
  mensual en la consola y límite por usuario en tu código. Revisa los términos vigentes de Anthropic si hay duda.
- La API key vive en una variable de entorno del servidor, nunca en el frontend.
- Límite por IP/usuario (rate limit) desde el día 1: un bot puede vaciar el presupuesto en una noche.
- Para elegir modelo, caching y costos: `apps-con-llms` (cerebro-ia) y la skill `claude-api`.

## Paso 4: monetizar

Dos caminos, se pueden combinar (gratis con anuncios + plan pagado sin anuncios):

**Anuncios (Google AdSense)**
- Requisitos a nov 2026: contenido propio que cumpla las políticas del programa, ser mayor de 18 y poder editar el
  HTML del sitio. Desde junio de 2026 puede pedir verificación de identidad.
- La revisión suele tardar unos días y a veces 2–4 semanas. Mientras, la web funciona sin anuncios.
- Una web con poco contenido propio (solo la herramienta) suele ser rechazada: agrega páginas útiles (cómo se usa,
  preguntas frecuentes, política de privacidad, contacto).
- Si usas cookies de anuncios con visitantes de la UE, necesitas banner de consentimiento.

**Suscripción**
- Merchant of Record (MoR): Polar y Paddle cobran, emiten recibo y manejan impuestos internacionales por ti (Polar a
  nov 2026: plan gratis, 5% + USD 0.50 por transacción). Conviene si vendes a otros países.
- Stripe o Mercado Pago: tú eres el vendedor; ver `cobros-y-suscripciones` (cerebro-web) para webhooks, estados y
  modo prueba.
- **Primero en modo prueba** con el botón de pago visible: si nadie hace clic en "Comprar", no hace falta activar
  cobros reales. Pasar a producción requiere confirmación explícita del usuario.
- Lo fiscal (facturas, régimen, IVA) con un contador.

## Checklist antes de anunciarlo

- [ ] Paso 0 resuelto y anotado (licencia o permiso)
- [ ] HTTPS funcionando en el dominio
- [ ] Login SSH solo con llave, firewall activo, probado desde una segunda conexión
- [ ] Respaldo probado (restaurar una vez)
- [ ] Tope de gasto de API y rate limit activos
- [ ] Política de privacidad y página de contacto
- [ ] Cobros en modo prueba probados de punta a punta

Al terminar, dile al usuario cómo comprobarlo él mismo: abrir la URL en el celular con datos móviles, ver el candado
de HTTPS, intentar `ssh root@IP` con contraseña (debe fallar) y hacer una compra de prueba.

## Verifica antes de confiar

Requisitos de AdSense, comisiones de Polar/Paddle/Stripe, precios de VPS y versiones de Ubuntu cambian. Confírmalos
con Context7 (si está instalado) o WebFetch a la página oficial antes de decirlos como hecho o de escribir código
contra su API.

## Fuentes (verificado nov 2026)

- AdSense, requisitos de elegibilidad: https://support.google.com/adsense/answer/9724
- AdSense, tiempo de revisión: https://support.google.com/adsense/answer/10162
- Polar (Merchant of Record, precios): https://polar.sh/
- Paddle (Merchant of Record): https://www.paddle.com/
- Licencia AGPL (uso en red): https://www.gnu.org/licenses/agpl-3.0.html
- Idea del flujo VPS + llave pública + monetización: recursos públicos de skilio.com (resumido, sin copiar; aquí se
  agregan las reglas de licencias y seguridad que la fuente no detalla)
