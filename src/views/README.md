# Capa Vista (`src/views/`)

Contiene exclusivamente la interfaz de usuario **100% Mobile-First** para dispositivos **Android** y **iPhone** (sin layouts de escritorio).

## Reglas de esta capa
- Prohibido importar `supabaseClient` o escribir consultas de datos aquí; toda interacción pasa por `src/controllers/`.
- Todo diseño debe ajustarse al contenedor móvil (`max-w-[430px]`, `100dvh`), respetar `safe-area-inset` para iPhone/Android y ofrecer controles táctiles mínimos de `44x44px`.

## Subcarpetas
- `layouts/` — Carcasa móvil (`MobileShellLayout` con `BottomNav`, `AuthMobileLayout`).
- `pages/` — Pantallas principales (Anuncios, Rodadas, Orden de Rodada, Mi Kilometraje, Aprobaciones, Panel de Permisos, Superadmin, Perfil).
- `components/` — Componentes visuales reutilizables (Mapas Leaflet móviles, tarjetas de moto en formación, guía PWA iOS, selectores Bottom Sheet).
