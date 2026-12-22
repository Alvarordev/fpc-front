# Administración

Este dominio agrupa las pantallas con las que la fundación gestiona su propia operación. Incluye usuarios, hospitales, catálogos, tickets de soporte, call center, la biblioteca de documentos del asistente y el dashboard de indicadores. Los catálogos alimentan casi todos los formularios del CRM, así que lo que se cambia aquí se ve en toda la app.

## Pantallas

| Ruta | Roles | Para qué |
| --- | --- | --- |
| `/` | ADMIN, FOUNDATION | Dashboard de KPIs, estado del programa, mapa e indicadores (`pages/dashboard/page.tsx` · `DashboardPage`). AGENT y VOLUNTEER no ven este dashboard desde `pages/home/page.tsx`. |
| `/usuarios` | ADMIN | Alta, edición, restablecer contraseña y activar o desactivar usuarios de los 4 roles (`pages/usuarios/_components/users-content.tsx`). |
| `/hospitales` | ADMIN, AGENT, FOUNDATION | Centros de salud: listado con filtros, alta, edición y baja (`pages/hospitales/_components/health-centers-content.tsx`). |
| `/catalogos` | ADMIN, FOUNDATION, AGENT | Ítems de catálogo: alta, edición, desactivar, reactivar y fusionar (`pages/catalogos/_components/catalogs-content.tsx`). |
| `/tickets` | ADMIN, AGENT, FOUNDATION | Reportes de error y pedidos de cambio con hilo, adjuntos y estado (`pages/tickets/page.tsx` · `TicketsPage`). |
| `/callcenter` | ADMIN, FOUNDATION | Carga por agente, reasignación de seguimientos y prospectos pendientes (`pages/callcenter/page.tsx` · `CallcenterPage`). |
| `/biblioteca` | ADMIN, FOUNDATION | Documentos que respaldan al asistente: subir, publicar, retirar, reintentar, eliminar y descargar (`pages/biblioteca/page.tsx` · `LibraryPage`). |

Los roles salen de `lib/permissions.ts` · `ACCESS` (los aplica `router.tsx` · `RoleGuard`). El menú lateral sale de `lib/navigation.ts`.

- ADMIN ve Usuarios y Biblioteca en "Gestión". Ve Call center, Hospitales, Catálogos y Tickets en "Operaciones".
- FOUNDATION ve Dashboard, Biblioteca, Call center, Catálogos y "Mis tickets". Puede entrar a `/hospitales`, pero su menú no lo enlaza.
- AGENT ve Hospitales, Catálogos y "Mis tickets".
- VOLUNTEER no ve ninguna pantalla de este dominio.

## Flujos

### Alta de usuario (ADMIN)
1. "Nuevo usuario" abre `UserFormModal` (`pages/usuarios/_components/users-content.tsx` · `UsersContent`). El rol por defecto es AGENT.
2. Los campos salen de `lib/user-questions.ts` · `userCreateGroups`. El grupo "Perfil" aparece para AGENT, FOUNDATION y VOLUNTEER. El grupo "Voluntariado" aparece solo para VOLUNTEER.
3. El envío crea el usuario según el rol (`pages/usuarios/_components/user-form-modal.tsx` · `UserFormModal`). AGENT usa `POST /agents`, VOLUNTEER usa `POST /volunteers`, FOUNDATION usa `POST /foundations` y ADMIN usa `POST /users` (`api/users.ts` · `usersApi`).
4. Se invalidan `users`, `agents`, `volunteers` y `foundations` y sale un aviso de éxito.

### Edición de usuario
1. El clic en la fila o "Editar" del menú (`pages/usuarios/_components/users-columns.tsx`) abre el modal con el perfil emparejado por `userId`.
2. La pantalla espera a que carguen los perfiles del rol. Si falla la consulta, ofrece reintentar. Para una cuenta que realmente carece de perfil vinculado, el formulario permite editar su correo mediante `PATCH /users/{id}`.
3. Con perfil vinculado, un único `PATCH` de `/agents`, `/volunteers` o `/foundations` guarda el correo y el perfil en la misma transacción. Si falla una escritura se revierten ambas.

### Restablecer contraseña
1. Menú de fila → "Restablecer contraseña" abre `ResetPasswordModal` (`pages/usuarios/_components/reset-password-modal.tsx`).
2. Pide mínimo 8 caracteres y envía `{ password }` con `PATCH /users/{id}` (`pages/usuarios/_hooks/use-users.ts` · `useUpdateUser`).

### Desactivar o reactivar usuario
1. Menú de fila → "Desactivar" o "Reactivar" abre una confirmación (`users-content.tsx` · `UsersContent`).
2. Al confirmar se envía `PATCH /users/{id}` con `{ isActive }` invertido.

### Alta, edición y baja de hospital
1. "Nuevo hospital" o el clic en una fila abre el detalle (`pages/hospitales/_components/hospital-detail-modal.tsx`). "Editar" abre `HospitalFormModal` (`pages/hospitales/_components/hospital-form-modal.tsx`).
2. Los campos salen de `lib/health-center-questions.ts` · `hospitalGroups`. Se guardan nombre, departamento, categoría de atención, institución y, si aplica, institución "Otro".
3. Desactivar y reactivar usan `PATCH /health-centers/{id}` con `isActive` (`pages/hospitales/_hooks/use-health-centers.ts`).

### Flujo de un catálogo
Un catálogo es una lista de opciones que viene del backend. Hay dos caminos de lectura y uno de alta.

```mermaid
flowchart TD
  B[("Backend<br/>GET /catalogs?kind=")] --> U["useCatalog<br/>hooks/use-catalog.ts"]
  U --> S["catalogSelectItems<br/>activos, sin OTRO, orden por sortOrder"]
  S --> CS["CatalogSelect<br/>formularios clásicos"]
  B --> A["AppCatalogProvider<br/>components/app-catalog-source.tsx"]
  HC[("GET /health-centers")] --> A
  A -->|"CatalogSourceContext"| QF["QuestionForm + CatalogPicker<br/>formularios nuevos"]
  CS --> F["Formulario guarda el código del ítem"]
  QF --> F
  F --> L["catalogLabel resuelve etiqueta<br/>por código o por alias"]

  CS -->|"botón +, catálogo abierto"| D["CreateCatalogItemDialog"]
  QF -->|"canAdd + requestAdd"| M["Modal de AppCatalogProvider"]
  D -->|"POST /catalogs"| N["Ítem nuevo"]
  M -->|"POST /catalogs o /health-centers"| N
  N -->|"invalida ['catalogs', kind]"| U
  N -->|"onCreated: queda seleccionado"| F
```

1. `useCatalog` pide los ítems activos de un tipo y los cachea 5 minutos (`hooks/use-catalog.ts` · `useCatalog`, `catalogQueryKey`).
2. `catalogSelectItems` filtra los activos, quita `OTRO`, ordena por `sortOrder` y luego por etiqueta en español. Para subcatálogos filtra por `parentCode`.
3. `AppCatalogProvider` publica la fuente de opciones para los formularios nuevos (`components/app-catalog-source.tsx` · `AppCatalogProvider`). Está montado en `App.tsx`.
4. Cada formulario recibe esa fuente con `useCatalogSource` (`components/ds/catalog-source.ts`). `CatalogPicker` dibuja el select y el botón "+" (`components/ds/catalog-picker.tsx`).
5. Los formularios clásicos usan `CatalogSelect` (`components/catalog-select.tsx`). Su botón "+" abre `CreateCatalogItemDialog` (`components/create-catalog-item-dialog.tsx`).
6. Si el valor guardado ya no está en la lista, `CatalogSelect` lo muestra igual con su código crudo, con borde de error.
7. Tras el alta se invalida la clave `["catalogs", kind]`. El ítem nuevo queda seleccionado en el campo desde el que se creó.

### Alta, edición, desactivación y fusión de ítem (pantalla Catálogos)
1. "Nuevo ítem" abre `CreateCatalogItemDialog`. La etiqueta propone el código con `slugifyCatalogCode` mientras el usuario no lo toque (`lib/catalog-code.ts`).
2. Se rechaza el código `OTRO`. Si el catálogo tiene padre, se exige el padre. El orden por defecto es 900. El alta es `POST /catalogs` (`api/catalogs.ts` · `catalogsApi`).
3. Editar cambia etiqueta, orden y padre. El código no se edita (`pages/catalogos/_components/edit-catalog-item-dialog.tsx`, `lib/catalog-item-questions.ts` · `catalogItemEditGroups`). Es `PATCH /catalogs/{id}`.
4. Desactivar pide confirmación y llama `catalogsApi.archive` (`POST /catalogs/{id}/archive`). Reactivar es `PATCH /catalogs/{id}` con `isActive: true`.
5. Fusionar es solo para ADMIN (`pages/catalogos/_components/merge-catalog-item-dialog.tsx`). Elige el ítem que se conserva y reasigna los registros (`POST /catalogs/{id}/merge-into/{targetId}`). Al cambiar el ítem de origen, el destino elegido se reinicia.
6. El historial de fusiones se lista en `catalog-merges.tsx` con `GET /catalogs/merges`.

### Crear y seguir un ticket de soporte
1. "Nuevo ticket" o el botón Reportar de la barra superior abre `CreateTicketModal` (`pages/tickets/_components/create-ticket-modal.tsx`). Pide tipo, título, descripción y hasta 6 capturas. La ruta actual se guarda como `pagePath`.
2. `useCreateSupportTicket` envía `multipart/form-data` con `POST /support-tickets` (`api/support-tickets.ts`).
3. Al abrir un ticket con novedades se llama `POST /support-tickets/{id}/seen` y se apaga su punto rojo (`pages/tickets/_components/ticket-detail-modal.tsx` · `TicketDetailModal`).
4. Cualquiera de los participantes responde con texto e imágenes (`POST /support-tickets/{id}/messages`). Si quien reporta responde a un ticket cerrado, el ticket vuelve a Recibido.
5. Solo ADMIN cambia el estado (`PATCH /support-tickets/{id}`).

### Reasignar seguimientos desde el call center
1. Se marcan los seguimientos programados con casillas. Aparece la tarjeta "Reasignar N seguimientos" (`pages/callcenter/page.tsx` · `CallcenterPage`).
2. Se elige el agente destino y se pulsa "Reasignar". Sale un resumen y hay que pulsar "Confirmar reasignación".
3. Se envía `POST /call-center/reassign` y se invalida `callcenter-workload` (`api/call-center.ts`).

### Ciclo de vida de un documento de la biblioteca
```mermaid
stateDiagram-v2
  [*] --> Preparando: Subir (borrador)
  Preparando --> BorradorListo: indexStatus READY
  Preparando --> NoPreparado: indexStatus FAILED
  NoPreparado --> Preparando: Reintentar
  BorradorListo --> Publicado: Publicar
  Publicado --> Retirado: Retirar
  BorradorListo --> [*]: Eliminar
  NoPreparado --> [*]: Eliminar
  Retirado --> [*]: Eliminar
```
1. "Subir documento" acepta PDF o .docx y lo guarda como borrador. La lista salta al filtro "Borradores" (`pages/biblioteca/_components/upload-document-modal.tsx`).
2. Mientras `indexStatus` es PENDING o PROCESSING, la lista se refresca cada 5 segundos (`pages/biblioteca/page.tsx` · `LibraryPage`).
3. Las acciones por estado están en `pages/biblioteca/_components/document-row.tsx`. Publicar, retirar y eliminar piden confirmación. Reintentar es directo.
4. Endpoints en `api/knowledge.ts`: `GET` y `POST /knowledge/documents`, `POST /knowledge/documents/{id}/publish`, `/archive` y `/retry`, `DELETE /knowledge/documents/{id}`, `GET /knowledge/documents/{id}/content`.

### Consulta del dashboard
```mermaid
flowchart LR
  URL["Filtros en la URL<br/>readDashboardFilters"] --> SQ["summaryQuery"]
  URL --> IQ["indicatorQuery"]
  SQ --> D1["GET /dashboard<br/>KPIs y tendencia"]
  IQ --> D2["9 consultas GET /dashboard/indicators/*"]
  IQ -->|"sin department"| D3["demografía para el mapa"]
  D1 --> P["DashboardPage"]
  D2 --> P
  D3 --> P
  P -->|"clic en departamento"| URL
  IQ --> X["GET /exports/patients<br/>Exportar a Excel"]
```
1. Los filtros viven en la URL (`pages/dashboard/_lib/dashboard-filters.ts` · `readDashboardFilters`, `writeDashboardFilters`).
2. `summaryQuery` alimenta `GET /dashboard` (`pages/dashboard/_hooks/use-dashboard-data.ts` · `useDashboardData`). `indicatorQuery` alimenta las 9 consultas de indicadores (`pages/dashboard/_hooks/use-dashboard-indicators.ts` · `useDashboardIndicators`).
3. Si hay filtro de departamento, el mapa pide la demografía otra vez sin ese filtro, para seguir comparando regiones. Un clic en un departamento del mapa lo aplica como filtro.
4. "Exportar a Excel" descarga `GET /exports/patients` con la query de indicadores (`pages/dashboard/_components/dashboard-export-button.tsx`).

### Historial de cambios del paciente
Este dominio solo aporta la capa de datos y las etiquetas. La pantalla vive en la ficha del paciente (`pages/pacientes/[id]/_components/patient-change-log.tsx`).
1. `changeLogApi.list` trae las entradas con `GET /patients/{patientId}/change-log` (`api/change-log.ts`).
2. `isVisibleChangeLogEntry` decide qué entradas se muestran y `describeChangeLogEntry` las redacta (`lib/change-log-labels.ts`).

## Reglas de negocio

### Usuarios
- Hay 4 roles: ADMIN "Administrador", AGENT "Agente", VOLUNTEER "Voluntario" y FOUNDATION "Fundación". (`lib/user-questions.ts` · `userRoleLabels`)
- Solo ADMIN entra a Usuarios. El componente además muestra "No tienes permisos" si el rol no es ADMIN. (`router.tsx` · `RoleGuard`, `users-content.tsx` · `UsersContent`)
- El rol se elige al crear y no se cambia al editar. (`lib/user-questions.ts` · `userEditGroups`)
- Contraseña de alta y de restablecimiento: mínimo 8 caracteres. (`user-form-modal.tsx` · `UserFormModal`, `reset-password-modal.tsx`)
- Los roles distintos de ADMIN exigen nombre y apellido de al menos 2 caracteres y un teléfono de al menos 9. (`user-form-modal.tsx` · `UserFormModal`)
- VOLUNTEER exige especialidad. La fecha de fin del acta no puede ser anterior al inicio. (`user-form-modal.tsx` · `UserFormModal`)
- Un VOLUNTEER nuevo nace con certificado y módulos de sostenibilidad y design thinking en "no". (`user-form-modal.tsx` · `UserFormModal`)
- AGENT guarda un solo nombre completo. Al editar se separa en nombre y apellido por el primer espacio. (`user-form-modal.tsx` · `UserFormModal`)
- Las filas ADMIN no tienen menú de acciones: no se restablecen ni se desactivan desde la UI. (`users-columns.tsx`)
- Desactivar no borra. La persona deja de poder entrar y sus registros se conservan. Reactivar le permite entrar con el mismo correo. (`users-content.tsx` · `UsersContent`)
- La lista pide `GET /users` por páginas de 100 hasta cubrir el `total` (`usersApi.listAll`), porque la búsqueda por nombre se hace en el cliente con los perfiles; la tabla pagina de 25 en 25. No hay tope de 100 usuarios. (`api/users.ts`, `use-users.ts`)
- El filtro por defecto muestra solo activos. Los filtros viven en la URL (`q`, `rol`, `estado`). La búsqueda ignora tildes y mayúsculas y mira correo y nombre. (`pages/usuarios/_lib/user-filters.ts` · `readUserFilters`, `matchesUser`)
- El nombre mostrado sale del perfil (agente, voluntario o fundación). Sin perfil se muestra el correo. (`users-content.tsx` · `UsersContent`, `user-profile.ts`)
- La pantalla muestra un aviso de actas de voluntariado por vencer. (`users-content.tsx` · `UsersContent`)

### Hospitales
- Los departamentos son una lista fija de 25: 24 departamentos y el Callao. (`lib/peru-departments.ts` · `DEPARTMENTS`)
- Categorías de atención válidas: I-1, I-2, I-3, I-4, II-1, II-2, II-E, III-1, III-2 y III-E. Los niveles son I, II y III. (`lib/health-center-labels.ts` · `CARE_CATEGORIES`, `CARE_LEVELS`)
- Instituciones: MINSA, EsSalud, FFAA / PNP, Privado, Gobierno regional y Otro. (`lib/health-center-labels.ts` · `HEALTH_CENTER_INSTITUTIONS`)
- El texto libre de institución solo se guarda con "Otro". Se pide en mayúsculas, con máximo 120 caracteres. Con otra institución se envía vacío, y el backend lo limpia si la institución cambia. (`lib/health-center-questions.ts` · `hospitalGroups`, `hospital-form-modal.tsx`)
- Nombre y departamento son obligatorios. Categoría e institución son opcionales. (`lib/health-center-questions.ts` · `hospitalGroups`)
- Desactivar un hospital lo saca del registro de pacientes nuevos. Los pacientes ya asociados lo conservan. Reactivar lo vuelve a mostrar. (`hospital-detail-modal.tsx`, `use-health-centers.ts`)
- El filtro por defecto muestra solo activos. Los filtros viven en la URL (`q`, `departamento`, `nivel`, `institucion`, `estado`). El nivel filtra por `careLevel`, no por categoría. (`pages/hospitales/_lib/hospital-filters.ts` · `readHospitalFilters`, `matchesHospital`)
- La tabla muestra "Nivel / categoría" y el número de pacientes asociados. (`hospitals-columns.tsx`)
- Los selectores de hospital en formularios buscan por texto (mínimo 2 letras en `HealthCenterCombobox`) y solo ofrecen hospitales activos. (`components/health-center-combobox.tsx` · `HealthCenterCombobox`)

### Catálogos
- AGENT solo ve los catálogos "abiertos" (16 tipos). ADMIN y FOUNDATION ven todos, con los prioritarios primero: diagnóstico general, diagnóstico específico, especialidad médica y tipo de tratamiento. (`api/catalogs.ts` · `OPEN_CATALOG_KINDS`, `ALL_CATALOG_KINDS`; `catalogs-content.tsx` · `CatalogsContent`)
- En los formularios, el botón "+" para agregar una opción solo aparece en catálogos abiertos y para ADMIN, AGENT o FOUNDATION. En los formularios nuevos, ADMIN puede agregar a cualquier catálogo y la categoría de alerta también es ampliable. (`components/catalog-select.tsx` · `CatalogSelect`; `components/app-catalog-source.tsx` · `AppCatalogProvider`)
- Toda lista que el usuario puede ampliar va con `CatalogPicker`, para que nunca quede bloqueado por una opción que falta. Sin `onAdd` no se muestra el botón. (`components/ds/catalog-picker.tsx` · `CatalogPicker`)
- Agregar un establecimiento de salud desde un formulario lo deja disponible para todos los pacientes. (`app-catalog-source.tsx` · `AppCatalogProvider`)
- El único catálogo jerárquico es la subfuente de ingreso, que cuelga de la fuente de ingreso. Al crear o editar, el padre es obligatorio. (`lib/catalog-item-questions.ts` · `CATALOG_PARENT_KIND`)
- El código de un ítem se propone desde la etiqueta (sin tildes, en mayúsculas, con guiones bajos) y no cambia después. (`lib/catalog-code.ts` · `slugifyCatalogCode`)
- `OTRO` es un código reservado del sistema. No se puede crear y nunca aparece como opción en los selects. (`lib/catalog-code.ts` · `RESERVED_CATALOG_CODE`; `hooks/use-catalog.ts` · `catalogSelectItems`)
- Un ítem nuevo nace con orden 900. Las listas se ordenan por `sortOrder` y luego por etiqueta en español. (`create-catalog-item-dialog.tsx` · `CreateCatalogItemDialog`, `catalogSelectItems`)
- Los ítems de sistema (`isSystem`) no se desactivan ni se fusionan. (`pages/catalogos/_components/catalog-columns.tsx`, `merge-catalog-item-dialog.tsx`)
- Solo ADMIN fusiona. ADMIN y FOUNDATION ven el historial de fusiones. La fusión es irreversible: reasigna los registros al ítem que se conserva y deja el original inactivo. (`catalogs-content.tsx` · `CatalogsContent`)
- Desactivar un ítem lo quita de los formularios. Los registros existentes lo conservan. (`catalogs-content.tsx` · `CatalogsContent`)
- Los datos migrados guardan códigos viejos (por ejemplo `URBAN`). El catálogo vigente los declara en `metadata.aliases`, y `catalogLabel` los resuelve. Sin coincidencia se muestra el código crudo. (`hooks/use-catalog.ts` · `catalogLabel`)
- La descripción de un ítem (`metadata.description`) se muestra como subtítulo de la opción, por ejemplo qué significa cada resultado de una derivación. (`app-catalog-source.tsx` · `useAppOptions`)
- Mensajes de error: un 403 remite al administrador, un 409 dice que el código ya existe, y los errores del backend sobre catálogos desconocidos u `OTRO` sin texto se traducen a español. (`api/catalogs.ts` · `catalogError`; `lib/catalog-api-error.ts` · `humanizeCatalogApiMessage`)
- Los filtros viven en la URL (`catalogo`, `q`, `estado`; por defecto activos). Si el `catalogo` de la URL no está permitido para el rol, se usa el primero permitido. (`pages/catalogos/_lib/catalog-filters.ts` · `readCatalogKind`)

### Tickets
- Tipos: Error bloqueante, Error, Error visual, Cambio, Nueva funcionalidad y Consulta. El bloqueante se pinta en rojo. (`pages/tickets/_lib/ticket-labels.ts`)
- Estados: Recibido, En revisión, Requiere reunión, Completado y Descartado. Completado y Descartado cuentan como cerrados. (`ticket-labels.ts`, `ticket-detail-modal.tsx`)
- Solo ADMIN cambia el estado y ve la columna "Reportado por". Los demás ven solo sus tickets, bajo el título "Mis tickets". (`ticket-detail-modal.tsx`, `pages/tickets/page.tsx` · `TicketsPage`, `ticketColumns`)
- Si quien reporta responde a un ticket cerrado, lo reabre. El hilo muestra "Reabriste el ticket". (`ticket-detail-modal.tsx` · `TicketDetailModal`)
- A quien no es ADMIN, las respuestas de un ADMIN le aparecen como "Equipo técnico" en vez del correo. (`ticket-detail-modal.tsx` · `TicketDetailModal`)
- El punto rojo "Con novedades" se apaga al abrir el ticket. (`ticket-detail-modal.tsx` · `TicketDetailModal`)
- Título obligatorio de hasta 160 caracteres, descripción y tipo obligatorios. Adjuntos: hasta 6 imágenes JPG, PNG o WEBP de hasta 10 MB. (`create-ticket-modal.tsx`, `pages/tickets/_hooks/use-image-drafts.ts`, `api/support-tickets.ts`)
- La pantalla de origen se guarda con la ruta y se muestra con el título de `pathTitles`. (`create-ticket-modal.tsx`, `lib/navigation.ts` · `pathTitles`)
- Las imágenes de un ticket están protegidas. Se piden como data URL para no tener que revocar object URLs. (`pages/tickets/_hooks/use-support-tickets.ts`)
- Las previsualizaciones de imágenes pendientes se liberan al desmontar. (`use-image-drafts.ts`)

### Call center
- Los seguimientos con un agente desconocido o sin agente se agrupan en "Sin agente asignado". (`pages/callcenter/page.tsx` · `CallcenterPage`)
- Solo los seguimientos programados se pueden reasignar. Los recordatorios no. (`callcenter/page.tsx` · `CallcenterPage`)
- La reasignación exige elegir agente destino y confirmar en un segundo paso con un resumen. Cambiar la selección o el agente cancela la confirmación. (`callcenter/page.tsx` · `CallcenterPage`)
- "Carga por agente" cuenta seguimientos y recordatorios de hoy, de la semana (hasta el domingo) y vencidos. (`pages/callcenter/_components/call-center-load-table.tsx`)
- La pantalla incluye la lista de prospectos pendientes. (`callcenter/page.tsx` · `CallcenterPage`)

### Biblioteca
- Solo los documentos publicados se usan en las respuestas del asistente. Para actualizar una versión se sube el archivo nuevo y se retira el anterior. (`pages/biblioteca/page.tsx` · `LibraryPage`)
- Archivo: solo `.pdf` o `.docx`, no vacío, máximo 10 MB. Título de al menos 2 caracteres (máximo 200). Versión obligatoria, con valor inicial "1". (`upload-document-modal.tsx`)
- El título se sugiere desde el nombre del archivo. (`upload-document-modal.tsx`)
- Estados visibles: Publicado, Retirado, "No se pudo preparar", "En preparación" y "Borrador listo". (`document-row.tsx`)
- Solo se publica un documento con índice READY. Solo se elimina uno que no esté publicado ni en preparación. (`document-row.tsx`)
- Eliminar borra el archivo y el índice. Las citas históricas se conservan, pero el archivo ya no se descarga. (`biblioteca/page.tsx` · `LibraryPage`)
- La lista pagina de 20 en 20 y se refresca cada 5 segundos si algún documento está en preparación. (`biblioteca/page.tsx` · `LibraryPage`)

### Dashboard
- ADMIN y FOUNDATION ven el mismo dashboard. El front no distingue roles dentro de él. (`pages/home/page.tsx`)
- Valores por defecto: periodo "año" del año en curso y población "Todos los activos". (`dashboard-filters.ts` · `defaultDashboardFilters`)
- El periodo es mes o año. Los años elegibles van desde el año en curso hacia atrás hasta 2015, porque la carga histórica trae pacientes de años anteriores. Si la URL trae un año fuera de esa ventana, se agrega para que el select no quede sin etiqueta. (`pages/dashboard/_lib/dashboard-period.ts` · `yearOptions`)
- El rango personalizado solo aplica si "Desde" y "Hasta" están completos y en orden. Reemplaza al mes o año en todo el dashboard. "Hasta" es inclusivo en la pantalla y se envía como el día siguiente, porque la API toma `to` como fecha exclusiva. (`dashboard-filters.ts` · `hasCustomRange`, `indicatorQuery`, `summaryQuery`)
- Todas las consultas fijan la zona horaria `America/Lima`. (`dashboard-filters.ts` · `indicatorQuery`)
- Población: "Todos los activos" (foto al cierre), "Con actividad en el periodo" y "Enrolados en el periodo" (cohorte). (`pages/dashboard/_components/dashboard-controls.tsx`)
- Los indicadores de "flujo" cuentan eventos con fecha dentro del periodo. Los de "estado" son una foto al cierre del periodo. (`pages/dashboard/_components/dashboard-shell.tsx` · `DashboardSection`)
- Filtros de pacientes: departamento, hospital, agente, fase de salud y subcategoría. Se aplican igual a KPIs e indicadores. (`dashboard-filters.ts` · `patientFilterParams`)
- Estado del programa: total = activos + fallecidos + drop out. Los activos se reparten por fase de salud. (`program-status.tsx` · `ProgramStatus`)
- Monitoreo: contactos totales = efectivas + no respondidas + otras sin éxito. Las llamadas por día se muestran en barras diarias hasta 62 días, y en barras mensuales con promedio diario más allá. (`monitoring.tsx` · `Monitoring`)
- Cobertura de datos: la barra se pinta ámbar si es menor al 100 %. (`coverage-card.tsx`)
- El mapa compara regiones, así que ignora el filtro de departamento. Hacer clic en un departamento lo aplica como filtro. (`pages/dashboard/page.tsx` · `DashboardPage`, `regional-indicators-map.tsx`)
- Un rango de enrolamientos puede cruzar meses o años. La etiqueta de cada barra incluye el mes o el año cuando hace falta. (`enrollment-bars.tsx` · `EnrollmentBars`)
- Un agente que llega por la URL antes de cargar la lista, o que ya no existe, se muestra como "Cargando agente…" o "Agente no disponible", nunca como UUID. (`dashboard-filter-bar.tsx` · `DashboardFilterBar`)
- La exportación incluye a todos los pacientes del filtro, también fallecidos y retirados. (`dashboard-export-button.tsx`)
- Cada indicador trae su definición del backend y se ve en el tooltip "¿Cómo se calcula?". (`indicator-definition.tsx` · `IndicatorDefinition`)

### KPIs y bloques del dashboard

| Qué mide | Dónde se ve | Endpoint |
| --- | --- | --- |
| Enrolamientos: eventos de enrolamiento registrados en el periodo | KPI "Enrolamientos" (`dashboard-kpis.tsx` · `DashboardKpis`) | `GET /dashboard` (`summary.enrollmentEvents`) |
| Sesiones con fecha en el periodo | KPI "Sesiones" | `GET /dashboard` (`summary.sessions`) |
| Tendencia de enrolamientos por día o por mes | `EnrollmentBars` | `GET /dashboard` (`trend`, `meta.granularity`) |
| Pacientes en vista, según la población elegida | KPI "Pacientes en vista" | `GET /dashboard/indicators/demographics` (`meta.populationCount`) |
| Pacientes enrolados antes del periodo que siguen en la vista | KPI "Enrolados antes" | `GET /dashboard/indicators/demographics` (`meta.enrolledBeforePeriod`) |
| Total, activos, fallecidos y drop out; activos por fase de salud | `ProgramStatus` | `GET /dashboard/indicators/program-status` |
| Cobertura de diagnóstico, situación, tratamiento y estadio | `CoverageCard` | `GET /dashboard/indicators/epidemiology` |
| Distribución por residencia (departamento) | `RegionalIndicatorsMap` | `GET /dashboard/indicators/demographics` |
| Diagnóstico, estadio, tratamiento, situación y búsqueda diagnóstica; cruces diagnóstico por departamento y por estadio | `ProfileClinical`, `DashboardCrossTable` | `GET /dashboard/indicators/epidemiology` |
| Provincia, distrito, zonificación, grado instructivo, lengua, traducción, estatus laboral y EPS | `ProfileDemographic` | `GET /dashboard/indicators/demographics` |
| Beneficios recibidos y tiempo desde signos y síntomas hasta cada resultado de búsqueda | `ProfileProgram` (Productividad, Beneficios) | `GET /dashboard/indicators/productivity` |
| Cumplimiento de quimio y radio, hormonal, barreras de acceso | `ProfileProgram` (Adherencia) | `GET /dashboard/indicators/adherence` |
| Bajas del periodo por motivo | `ProfileProgram` (Abandono) | `GET /dashboard/indicators/abandonment` |
| Gestiones hechas por SEPA: SIS, EsSalud, consulta primaria, referencias, traslado, albergue | `ProfileProgram` (Gestión SEPA) | `GET /dashboard/indicators/management` |
| Contactos totales, efectivas, no respondidas, otras sin éxito, llamadas por día | `Monitoring` | `GET /dashboard/indicators/monitoring` |
| Promedio y distribución de satisfacción de 1 a 5 | `DashboardSatisfaction` | `GET /dashboard/indicators/satisfaction` |

## Datos y estado

- Query keys de usuarios: `["users"]`, `["agents"]`, `["foundations"]`, `["volunteers"]`.
- Query keys de hospitales: `["healthCenters", filters]` en la pantalla. Las mutaciones también invalidan `"health-centers"` y `"health-center"`, que usan los selectores de `components/`.
- Query keys de catálogos: `["catalogs", kind, includeInactive]` con `staleTime` de 5 minutos (`hooks/use-catalog.ts` · `catalogQueryKey`), y `["catalog-merges"]`.
- Query keys de tickets: `["support-tickets"]` y `["support-tickets", ticketId, "attachments", attachmentId]` con `staleTime: Infinity`.
- Otras: `["callcenter-workload"]`, `["knowledge", userId, "documents", search, status, offset]`, `["dashboard", query]` y `["dashboard-indicators", indicador, query]`. Los del dashboard usan `staleTime` de 30 segundos.
- Estado en la URL (`useSearchParams`): usuarios `q`, `rol`, `estado`. Hospitales `q`, `departamento`, `nivel`, `institucion`, `estado`. Catálogos `catalogo`, `q`, `estado`. Dashboard `period`, `year`, `month`, `population`, `from`, `to`, `department`, `healthCenterId`, `agentId`, `healthPhase`, `healthSubcategory`.
- Estado local, sin store ni almacenamiento: filtro de estado del ticket, selección y agente destino del call center, filtros y página de la biblioteca, borradores de imágenes del ticket.
- Store: solo se lee `useAuthStore` para el rol y el id.
- No hay feature flags en este dominio.
- Los selects de este dominio llevan `items` en la raíz a través de `SelectField` (`components/ds/form.tsx`), según la regla de `AGENTS.md`.

## Dónde tocar

| Quiero cambiar… | Archivo |
| --- | --- |
| Campos o validación del alta de usuario | `lib/user-questions.ts`, `pages/usuarios/_components/user-form-modal.tsx` |
| Qué roles ven una pantalla | `lib/permissions.ts` (`ACCESS`), `lib/navigation.ts` |
| Filtros de usuarios | `pages/usuarios/_lib/user-filters.ts` |
| Campos del formulario de hospital | `lib/health-center-questions.ts`, `lib/health-center-labels.ts` |
| Lista de departamentos | `lib/peru-departments.ts` (única fuente: código para el mapa y nombre para formularios) |
| Qué catálogos ve o amplía cada rol | `api/catalogs.ts` (`OPEN_CATALOG_KINDS`), `components/app-catalog-source.tsx` (`canAdd`) |
| Etiquetas de los catálogos | `api/catalogs.ts` (`CATALOG_KIND_LABELS`) |
| Orden, filtro de activos o alias de un catálogo | `hooks/use-catalog.ts` |
| Alta de opción nueva desde un formulario | `components/create-catalog-item-dialog.tsx`, `components/app-catalog-source.tsx` |
| Regla de código de ítem y `OTRO` | `lib/catalog-code.ts` |
| Fusión de catálogos | `pages/catalogos/_components/merge-catalog-item-dialog.tsx` |
| Tipos y estados de ticket | `pages/tickets/_lib/ticket-labels.ts` |
| Adjuntos de ticket | `pages/tickets/_hooks/use-image-drafts.ts`, `api/support-tickets.ts` |
| Reasignación del call center | `pages/callcenter/page.tsx`, `api/call-center.ts` |
| Subida y estados de documentos | `pages/biblioteca/_components/upload-document-modal.tsx`, `pages/biblioteca/_components/document-row.tsx` |
| Filtros, periodo y rango del dashboard | `pages/dashboard/_lib/dashboard-filters.ts`, `pages/dashboard/_lib/dashboard-period.ts` |
| Un KPI o bloque del dashboard | `pages/dashboard/_components/` (ver tabla de KPIs) |
| Etiquetas del historial de cambios | `lib/change-log-labels.ts` |
