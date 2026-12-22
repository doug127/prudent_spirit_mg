# Capa Controlador (`src/controllers/`)

Orquesta la lógica de negocio de la aplicación conectando las **Vistas móviles** (`src/views/`) con los **Modelos** (`src/models/`) y los **Servicios externos** (`src/services/`).

## Reglas de esta capa
- Valida roles (`superadmin`, `president`) y permisos delegados antes de ejecutar acciones.
- Coordina flujos compuestos (ej. Geocodificar Partida/Llegada en OpenStreetMap -> Calcular km -> Guardar `pending` en `mileageModel` -> Disparar notificación Push).
- Expone estado reactivo limpio (`loading`, `error`, datos y acciones) a las Vistas mediante *Custom Controller Hooks* (`use*Controller`).

## Módulos planificados
- `useAuthController.js`
- `usePermissionController.js`
- `useAnnouncementController.js`
- `useRideController.js`
- `useFormationController.js`
- `useMileageController.js`
- `usePushController.js`
