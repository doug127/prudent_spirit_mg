# Capa Modelo (`src/models/`)

Contiene la representación de entidades del dominio motero, validaciones de datos y **todas las consultas y mutaciones hacia Supabase**.

## Reglas de esta capa
- Es la **única** capa autorizada para importar `supabaseClient`.
- No importa nada de `views/` ni de `controllers/`.
- Devuelve objetos de dominio normalizados o errores tipados para que los Controladores los procesen.

## Módulos planificados
- `supabaseClient.js` — Cliente único de Supabase.
- `authModel.js` — Autenticación y sesión.
- `userModel.js` — Perfiles, rangos y motocicletas del miembro.
- `permissionModel.js` — Catálogo de permisos, Panel de Permisos y auditoría.
- `announcementModel.js` — Anuncios, fijados y confirmaciones de lectura.
- `rideModel.js` — Rodadas oficiales, paradas (`waypoints`) y asistencia (`RSVP`).
- `formationModel.js` — Orden y posiciones tácticas de cada moto en una rodada.
- `mileageModel.js` — Solicitudes de kilometraje, bandeja de autorización y rankings.
- `pushSubscriptionModel.js` — Suscripciones Web Push por dispositivo (Android / iOS).
