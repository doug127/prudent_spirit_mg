# MG-Biker — Aplicación Móvil PWA para Grupo Motero

Aplicación móvil progresiva (**PWA Mobile-First**) diseñada exclusivamente para dispositivos **Android** y **iPhone (iOS)**, orientada a la gestión integral de un club o grupo motero: control y autorización de kilometraje por rutas reales, anuncios oficiales, planificación de rodadas con mapas, orden/formación de motos en ruta, gestión de rangos, panel dinámico de permisos y notificaciones push, operando 100% sobre infraestructura de alojamiento gratuito.

---

## Enfoque del Producto

- **100% Mobile-First (Sin vista de PC):** Toda la experiencia de usuario está diseñada para uso vertical a una mano (navegación inferior para el pulgar, controles táctiles de mínimo `44x44px`, estética de alto contraste). Si alguien accede desde un navegador ancho, la app se mantiene contenida en un *viewport* móvil (`max-w-[430px]`) sin layouts de escritorio.
- **Multiplataforma Costo $0:** Instalable desde Chrome (Android) y Safari (iPhone iOS 16.4+) mediante *"Agregar a la pantalla de inicio"*, funcionando a pantalla completa con ícono propio y **Notificaciones Web Push** nativas sin costos de tiendas (App Store / Google Play).
- **Arquitectura MVC (Modelo - Vista - Controlador):** Separación estricta entre acceso a datos/reglas de dominio (`src/models`), lógica de orquestación/permisos (`src/controllers`) e interfaz móvil (`src/views`).
- **Desarrollo Ágil:** Construcción incremental controlada por Épicas, Historias de Usuario y Sprints verificables.

---

## Índice de Documentación

Toda la especificación técnica, funcional y de gestión se encuentra estructurada en la carpeta [`docs/`](./docs):

1. [**01 - Arquitectura, Tecnologías y Patrón MVC**](./docs/01-arquitectura-y-tecnologias.md)
   - Stack gratuito (React + Vite PWA, Tailwind CSS, Supabase BaaS, OpenStreetMap + OpenRouteService, Web Push VAPID, Vercel/Cloudflare).
   - Estructura detallada de carpetas bajo el patrón **MVC**.
   - Estrategia de instalación y notificaciones Push en Android y iPhone.
2. [**02 - Reglas de Negocio, Roles y Permisos**](./docs/02-reglas-de-negocio-y-roles.md)
   - Roles del sistema (**Superadmin**, **Presidente**, **Miembros Autorizados**, **Miembros/Prospectos**) y Rangos moteros.
   - **Panel de Permisos** granular (RBAC dinámico).
   - Flujo de registro y autorización de kilometraje (Punto de Partida -> Punto de Llegada -> Cálculo OSM -> Aprobación).
   - Planificación de rutas y **Panel de Orden/Formación de Rodada** (posición exacta de cada moto).
   - Módulo de anuncios y disparadores de notificaciones push.
3. [**03 - Modelo de Datos y Backend en Supabase**](./docs/03-modelo-de-datos-supabase.md)
   - Diagrama Entidad-Relación (PostgreSQL).
   - Definición de tablas, relaciones, Triggers SQL, Políticas de Seguridad (`RLS`) y Supabase Edge Functions.
4. [**04 - Metodología Ágil, Product Backlog y Sprints**](./docs/04-metodologia-agil-y-backlog.md)
   - Marco de trabajo Scrum/Kanban, *Definition of Done (DoD)*, Épicas, Historias de Usuario con criterios de aceptación y tablero de Sprints (`Sprint 0` a `Sprint 6`).

---

## Estructura General de Carpetas (MVC)

```text
mg-biker/
├── docs/                       # Documentación viva de arquitectura, negocio y metodología ágil
├── public/                     # Manifest PWA, iconos Android/iOS (Apple Touch) y Service Worker Push
├── src/
│   ├── models/                 # [M] Modelos de dominio, esquemas y consultas a Supabase
│   ├── views/                  # [V] Interfaz Mobile-First (pages, components, layouts)
│   ├── controllers/            # [C] Lógica de orquestación, hooks controladores y validación de permisos
│   ├── services/               # Clientes externos (OpenStreetMap/Ruteo, Web Push, Compresión de imágenes)
│   ├── routes/                 # Enrutamiento móvil y guardias de seguridad (Auth, Permisos, Superadmin)
│   └── assets/                 # Estilos globales mobile-first e imágenes estáticas del club
└── supabase/
    ├── migrations/             # Scripts SQL versionados (tablas, RLS, triggers)
    ├── functions/              # Edge Functions (cálculo seguro de rutas OSM y envío de Web Push)
    └── seed.sql                # Datos iniciales (permisos base, rangos moteros y rol superadmin)
```
