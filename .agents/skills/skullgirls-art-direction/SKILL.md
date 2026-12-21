# Skullgirls Wiki Art Direction
- Mantén 100% offline y conserva `assets/img/logo.jpg`, `av/*.jpg`, `sets/*.jpg` (incluido `u1.jpg`) y los 8 personajes con Umbrella en `builds.json`.
- Estética editorial oscura: alto contraste, divisores de 1px, índices numéricos, glassmorphism sobrio y jerarquía rojo (general) / dorado (único) / negro (específico).
- Animaciones solo en GPU (`transform: translate3d`, `clip-path`, FLIP) y respeto a `prefers-reduced-motion`. Nunca animes `box-shadow` en `@keyframes`.
- Antes de reescribir `app.js` o `builds.json`, muestra un diff corto de qué cambia visualmente.
