# 02. Reglas de Negocio, Roles y Permisos

Este documento define la totalidad de las reglas funcionales y operativas de **MG-Biker** para asegurar que el desarrollo en cada sprint respete exactamente la dinámica de la organización motera.

---

## 1. Modelo de Autoridad: Roles de Sistema, Rangos y Panel de Permisos

En la aplicación se separan dos conceptos clave para máxima flexibilidad:
1. **Rango Motero (`rank`):** Es el grado jerárquico u honorífico del integrante dentro de la organización (visible en su perfil, parches y formación de rodada).
2. **Rol de Sistema y Permisos (`system_role` + `permissions`):** Define qué botones, paneles y acciones puede ejecutar dentro de la aplicación móvil.

### 1.1 Roles Base del Sistema

| Rol de Sistema | Propósito | Alcance en la Aplicación |
| :--- | :--- | :--- |
| **`superadmin`** | Soporte técnico y control maestro de la plataforma. | Acceso total e irrestricto a todos los módulos, configuración técnica, gestión de usuarios, asignación del rol de Presidente, logs de auditoría y diagnóstico de notificaciones push. No necesariamente participa en el ranking de km (configurable como perfil técnico oculto o miembro activo). |
| **`president`** | Máxima autoridad de la organización motera. | Posee de forma nativa todos los permisos operativos del club: publicar anuncios, planificar rutas, armar el orden de rodada, autorizar kilometraje, gestionar rangos de miembros y **otorgar/revocar permisos** a otros integrantes desde el **Panel de Permisos**. No puede alterar cuentas `superadmin`. |
| **`member`** | Integrante del grupo motero. | Por defecto puede ver anuncios, ver rutas y su posición en la formación, confirmar asistencia a rodadas, registrar sus solicitudes de kilometraje (partida/llegada), ver el ranking y recibir notificaciones push. Además, puede recibir **cualquier permiso operativo** si el Presidente o Superadmin se lo habilita en el Panel de Permisos. |

### 1.2 Rangos de la Organización (Configurables)
El club contará con un catálogo editable de rangos ordenados por nivel jerárquico (`hierarchy_order`), por ejemplo:
1. Presidente
2. Vicepresidente
3. Sargento de Armas
4. Capitán de Ruta
5. Secretario / Tesorero
6. Miembro Oficial (*Full Patch*)
7. Prospecto (*Prospect*)
8. Aspirante / Invitado (*Hangaround*)

> [!NOTE]
> El Superadmin o el Presidente pueden renombrar, agregar o ajustar los rangos para que coincidan al 100% con la nomenclatura oficial del grupo.

### 1.3 Panel de Permisos (RBAC Dinámico)
El **Panel de Permisos** es una pantalla móvil exclusiva para `superadmin`, `president` y usuarios con permiso de delegación, donde se busca a un miembro y mediante interruptores táctiles (*toggles*) se le activan o desactivan permisos específicos:

| Código de Permiso | Nombre en el Panel | Qué permite hacer al usuario autorizado |
| :--- | :--- | :--- |
| `announcements.manage` | **Gestionar Anuncios** | Crear, editar, fijar (*pin*) y eliminar anuncios de reuniones, comunicados o viajes próximos, y disparar su notificación push. |
| `rides.plan` | **Planificar Rutas y Rodadas** | Crear eventos de rodada, trazar rutas con paradas en OpenStreetMap, editar horarios y cambiar el estado de la rodada (Programada, En curso, Finalizada, Cancelada). |
| `rides.formation` | **Ordenar Formación de Rodada** | Acceder al **Panel de Orden de Rodada** para asignar y mover la posición exacta en la que rodará cada motocicleta confirmada. |
| `mileage.approve` | **Autorizar Kilometraje** | Acceder a la bandeja de kilometrajes pendientes, revisar la ruta partida-llegada de cada miembro y **Autorizar** o **Rechazar** la suma de kilómetros. |
| `members.manage` | **Gestionar Miembros y Rangos** | Aprobar nuevos registros al club, cambiar el rango motero de un integrante o desactivar miembros retirados. |
| `permissions.manage` | **Administrar Panel de Permisos** | Otorgar o revocar permisos operativos a otros miembros `member` (por defecto exclusivo de `president` y `superadmin`). |

**Reglas de seguridad del Panel de Permisos:**
- Toda validación se aplica doblemente: en el Controlador/Vista móvil (ocultando acciones no permitidas) y en **Supabase Row Level Security (RLS)** (rechazando cualquier petición directa no autorizada).
- Un usuario con `mileage.approve` **puede o no** auto-aprobar su propio kilometraje según política configurable del club (por defecto: **requiere que lo apruebe el Presidente u otro autorizador distinto**, salvo que sea el propio Presidente o Superadmin, para mantener transparencia total).
- Cada cambio de permisos queda registrado en `audit_logs` indicando quién otorgó o revocó el permiso y cuándo.

---

## 2. Flujo de Contabilización y Autorización de Kilometraje

El registro de kilómetros es transparente, auditable y basado en rutas reales calculadas sobre cartografía de **OpenStreetMap**:

```mermaid
sequenceDiagram
    actor M as Miembro (Móvil)
    participant App as Controlador + OSM
    participant DB as Supabase (PostgreSQL)
    actor A as Presidente / Autorizado

    M->>App: Ingresa Punto de Partida y Punto de Llegada (+ Ida o Ida/Vuelta)
    App->>App: Geocodifica y traza ruta por carretera (OpenStreetMap / ORS)
    App-->>M: Muestra mapa con trazado y km exactos calculados
    M->>DB: Confirma solicitud (estado = 'pending')
    DB-->>A: Notificación Push: "Nuevo km pendiente de revisión"
    A->>DB: Revisa mapa Partida->Llegada en bandeja móvil
    alt Autorizado
        A->>DB: Aprueba registro (estado = 'approved')
        DB->>DB: Trigger suma km al total oficial del miembro
        DB-->>M: Notificación Push: "¡Kilometraje autorizado!"
    else Rechazado
        A->>DB: Rechaza con motivo (estado = 'rejected')
        DB-->>M: Notificación Push: "Solicitud observada: ver motivo"
    end
```

### Reglas Detalladas de Kilometraje
1. **Datos de la Solicitud:**
   - **Punto de Partida:** Nombre/dirección + coordenadas (`lat, lng`) obtenidas vía buscador OpenStreetMap, marcador en mapa o ubicación GPS actual.
   - **Punto de Llegada:** Nombre/dirección + coordenadas (`lat, lng`).
   - **Puntos intermedios opcionales:** Hasta 3 puntos de paso por si la ruta tomada no fue la vía más directa.
   - **Modalidad de trayecto:** *Solo Ida* (distancia A -> B) o *Ida y Vuelta* (distancia A -> B -> A).
   - **Vínculo opcional:** Puede asociarse a una *Rodada Oficial* existente (precargando automáticamente el punto de partida y llegada de esa rodada para ahorrarle tiempo al miembro, o permitiéndole ajustar su punto real de salida desde su casa) o marcarse como *Ruta Individual*.
   - **Motocicleta y Fecha:** Fecha del viaje y moto utilizada.
2. **Cálculo Imparcial:**
   - La distancia base (`calculated_km`) proviene siempre del motor de ruteo OpenStreetMap y se almacena junto con la geometría (`route_polyline`) para que el autorizador vea el mapa real en 1 segundo.
3. **Estados del Registro:**
   - `pending`: Creado por el miembro. Visible en su historial personal como *"Pendiente de autorización"*. No suma aún al ranking oficial. El miembro puede cancelarlo o editarlo mientras siga en `pending`.
   - `approved`: Autorizado por el Presidente, Superadmin o usuario con permiso `mileage.approve`. Queda bloqueado contra edición y suma inmediatamente al kilometraje oficial acumulado del miembro (histórico y de la temporada/año actual).
   - `rejected`: Rechazado con un comentario obligatorio (`review_notes`). No suma km; el miembro puede duplicar/corregir la solicitud para reenviarla.

---

## 3. Planificación de Rutas y Rodadas Oficiales

Quienes posean `rides.plan`, `president` o `superadmin` pueden crear rodadas oficiales:
1. **Información del Viaje:**
   - Título de la rodada, descripción/recomendaciones (nivel de dificultad, cilindrada mínima si aplica, equipo obligatorio).
   - Fecha, **Hora de Encuentro** y **Hora de Salida (KSU)**.
   - **Trazado en Mapa OSM:** Punto de concentración -> Paradas programadas (repostaje de combustible, descanso, comida) -> Destino final.
   - Distancia total calculada automáticamente en km y tiempo estimado en ruta.
2. **Confirmación de Asistencia (RSVP Móvil):**
   - Cada miembro confirma con un toque: **Asistiré**, **Tal vez** o **No puedo asistir**, indicando con qué motocicleta rodará y si lleva acompañante (*copiloto/mochila*).
   - Los miembros confirmados con *"Asistiré"* alimentan automáticamente la lista disponible en el **Panel de Orden de Rodada**.

---

## 4. Panel de Orden de Rodada (Formación de Motos)

Para garantizar seguridad vial y disciplina en carretera, cada rodada incluye un panel dedicado para organizar la formación exacta:

### 4.1 Tipos de Formación
- **Escalonada / Zigzag (Estándar por defecto):** Dos filas desfasadas dentro del carril.
  - Posición impar (`#1, #3, #5...`): **Carril Izquierdo** (empezando por el Líder/Punta en `#1`).
  - Posición par (`#2, #4, #6...`): **Carril Derecho** (1 segundo detrás de la moto impar anterior, 2 segundos detrás de la moto de su misma huella).
- **Fila India (1 Columna):** Una moto detrás de otra para rutas de montaña estrechas o lluvia.

### 4.2 Roles Tácticos en la Formación
Al ordenar las motos en el panel móvil, el organizador (`president`, `superadmin` o permiso `rides.formation`) puede asignar etiquetas tácticas a cualquier posición:
- **Líder / Punta de Ruta** (usualmente Posición `#1`).
- **Capitán de Ruta / Guía**.
- **Cortador / Seguridad de Cruces** (motos encargadas de asegurar intersecciones).
- **Rodador** (posición estándar).
- **Sargento / Paramédico / Apoyo Mecánico**.
- **Escoba / Cierre** (última posición obligatoria que cierra el grupo).

### 4.3 Funcionamiento Mobile-First del Panel
1. **Para quien organiza la formación:**
   - Ve la lista de motociclistas confirmados (con su nombre/apodo, rango, modelo y cilindrada de moto, y si lleva acompañante).
   - Reordena las tarjetas táctilmente (subir/bajar posición o arrastrar) y elige si la formación es *Zigzag* o *Fila India*.
   - Si llega un motociclista de último minuto al punto de encuentro sin haber confirmado antes en la app, el organizador puede agregarlo rápidamente desde el buscador de miembros al orden de la rodada.
   - Al pulsar **"Publicar Orden de Rodada"**, se guarda el orden oficial y se envía una **Notificación Push** a todos los participantes.
2. **Para cada motociclista asistente:**
   - Abre la pestaña **"Formación"** dentro de la rodada en su celular.
   - Ve un esquema visual vertical de carretera donde **su tarjeta brilla destacada**, mostrándole de un vistazo:
     - Su **Número de Posición** (ej. `#5`).
     - Su **Ubicación en el carril** (ej. *Huella Izquierda*).
     - **Quién rueda justo delante** y **quién rueda justo detrás** (con foto, apodo y moto para identificarlos fácilmente con casco puesto).

---

## 5. Módulo de Anuncios Oficiales

Gestionado por `president`, `superadmin` o usuarios con permiso `announcements.manage`:
- **Categorías:** `Reunión`, `Viaje / Rodada`, `Comunicado Oficial`, `Urgente`.
- **Anuncios Fijados (`is_pinned`):** Aparecen siempre en la parte superior de la pantalla de inicio móvil.
- **Datos opcionales:** Fecha/hora del evento anunciado, ubicación (enlace rápido a mapa), imagen/flyer comprimido automáticamente en el cliente antes de subir.
- **Confirmación de Enterado:** Botón rápido *"Enterado"* para que la directiva sepa cuántos miembros ya leyeron un anuncio importante.

---

## 6. Reglas de Notificaciones Push (Android & iPhone)

Las notificaciones push mantienen al grupo conectado sin depender de que los mensajes importantes se pierdan en chats largos:

| Evento Disparador | Destinatarios | Mensaje Ejemplo |
| :--- | :--- | :--- |
| Nuevo anuncio publicado | Todos los miembros activos | *"Nuevo anuncio oficial: Reunión general este jueves 20:00h"* |
| Nueva rodada planificada | Todos los miembros activos | *"Nueva rodada: Ruta de la Montaña (210 km) - Confirma tu asistencia"* |
| Orden de rodada publicado o modificado | Miembros en la formación de esa rodada | *"Formación lista: Vas en Posición #4 (Derecha) en la rodada del domingo"* |
| Solicitud de km enviada | Presidente + usuarios con `mileage.approve` | *"Juan 'Lobo' registró 145 km pendientes de autorización"* |
| Kilometraje autorizado o rechazado | El miembro solicitante | *"¡Tus 145 km fueron autorizados! Nuevo total: 3,420 km"* |
| Cambio de rango o permisos | El miembro afectado | *"Tu rango en el club ha sido actualizado a Miembro Oficial"* |

---

## 7. Panel de Superadmin (Soporte Técnico)

Pantalla protegida exclusivamente para cuentas `superadmin`:
1. **Gestión de Usuarios y Presidencia:** Crear cuentas de soporte, activar/desactivar usuarios bloqueados, asignar o transferir el rol `president`.
2. **Auditoría del Sistema (`Audit Logs`):** Historial inmutable de acciones sensibles (cambios en permisos, aprobaciones/rechazos de km, cambios de rango, ediciones de formación).
3. **Configuración Global del Club:** Nombre del grupo, logo/parche, reglas de auto-aprobación (activada/desactivada), temporada activa de kilometraje.
4. **Herramientas de Soporte Técnico:** Ver qué usuarios tienen PWA/Push activo (Android vs. iOS), probar envío de notificación push individual y verificar cuota de uso de base de datos/storage gratuito.
