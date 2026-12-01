---
name: forex-y-brokers
description: Forex desde México sin caer en estafas - pips, lotes, apalancamiento, spreads y swaps, sesiones del mercado, cómo verificar que un bróker esté regulado y señales de fraude (cuentas administradas, señales pagadas). Usa con forex, divisas, bróker, apalancamiento, lotes, pips, MetaTrader.
disable-model-invocation: true
arana: suspendida
---

# Forex y brókers

Lo que corrige: Claude explica forex como si el apalancamiento fuera ganancia gratis, no advierte de brókers sin
regulación ni de "cuentas administradas" y señales pagadas, que son la estafa más común con mexicanos.

## Lo básico, con números

- **Pip**: cuarta decimal en la mayoría de pares (0.0001); segunda en pares con JPY. El valor del pip depende del par,
  del tamaño y de la moneda de la cuenta: confírmalo en la plataforma.
- **Lotes**: estándar 100,000 unidades, mini 10,000, micro 1,000. Calcula lotes con
  `riesgo-y-diario-de-trading` (`riesgo.mjs forex`), nunca a ojo.
- **Apalancamiento**: no es dinero extra, es deuda con el bróker. 1:100 significa que un movimiento de 1% contra
  la posición sin stop borra el margen. Lo que limita la pérdida es el tamaño y el stop.
- **Spread y comisión**: el costo de cada operación; se abre en noticias y en horarios de poca liquidez.
- **Swap**: interés por mantener la posición de un día a otro (puede cobrar o pagar); revisa antes de operar a días.
- **Sesiones**: Asia, Londres y Nueva York; la mayor liquidez es cuando Londres y Nueva York coinciden. En
  noticias fuertes (ver `analisis-fundamental`) el precio salta.

## Verificar un bróker (antes de depositar un peso)

1. ¿Está regulado y por quién? Pide el número de licencia y verifícalo **en el sitio del regulador**, no en el del
   bróker. Reguladores con supervisión fuerte: FCA (Reino Unido), ASIC (Australia), CySEC (UE), NFA/CFTC (EUA).
   Licencias de jurisdicciones con poca supervisión (algunas islas) dan poca protección.
2. México: revisa en CONDUSEF (SIPRES) y en las alertas de la CNBV si la entidad está autorizada o si hay avisos
   contra ella. La mayoría de brókers de forex al menudeo que atienden mexicanos operan desde el extranjero: dilo.
   [verifica en los sitios oficiales en la sesión; las listas cambian]
3. Busca quejas recientes sobre retiros: el problema típico no es depositar, es poder retirar.
4. Prueba con poco: deposita lo mínimo, opera poco y **haz un retiro** antes de meter más.

## Señales de estafa (si aparece una, se detiene la conversación de operar)

- "Asesor" o "gestor" que contacta por WhatsApp, Instagram o Telegram y ofrece manejar la cuenta.
- Rendimientos garantizados o "2% diario", capturas de ganancias, presión para depositar más "para desbloquear".
- Piden contraseñas, acceso remoto a la computadora, o cobrar "impuestos" o "comisiones" para liberar un retiro.
- Señales pagadas o bots que "nunca pierden"; cursos que en realidad reclutan para un bróker.
- Cuentas a nombre de terceros o depósitos en cripto a billeteras personales.

## Qué NO hacer

- No recomendar un bróker específico como "el bueno": explica cómo verificar y deja que el usuario decida.
- No pedir ni manejar credenciales de MetaTrader, del bróker o del banco.
- No ejecutar órdenes ni configurar bots con dinero real sin que el usuario entienda y confirme cada paso.

## Fuentes (verificado dic 2026)

- CONDUSEF (SIPRES y alertas): https://www.condusef.gob.mx · CNBV: https://www.gob.mx/cnbv
- Registros de reguladores: FCA https://register.fca.org.uk · NFA https://www.nfa.futures.org/BasicNet/
- Definiciones de pip, lote, apalancamiento y swap: estándar del mercado; confirma valores en la plataforma.
