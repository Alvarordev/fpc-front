# Hallazgos de la auditoría (2026-12-21)

Bugs y huecos encontrados al documentar el código. La sección 1 está verificada
leyendo el código (y el contrato del backend cuando hacía falta). La sección 4
es la salida bruta de los agentes de extracción: **sin verificar**. Sus
referencias de línea son de antes de quitar los comentarios, así que pueden
estar unas líneas desplazadas.

## 1. Corregidos en esta auditoría

| Hallazgo | Corrección |
| --- | --- |
| Fechas "de hoy" calculadas con `toISOString()` (UTC): en Lima, desde las 19:00 el enrolamiento fecha la llamada al día siguiente, la disponibilidad rechaza "hoy" y "Mis pacientes" salta un día. Constantes `TODAY` congeladas al cargar el módulo. | Helper único `src/lib/local-date.ts` (`toLocalDateKey`) y regla de lint que prohíbe `toISOString().slice(0, 10)`. |
| Termómetro de distrés: "Omitir" cerraba sin completar la sesión y se perdía lo cargado; "Finalizar" cerraba antes de saber si el guardado falló. | Ambos completan la sesión y el diálogo se cierra sólo si el guardado tuvo éxito. |
| Fusión de catálogos: el destino elegido en una fusión anterior quedaba preseleccionado en la siguiente (acción irreversible). | El diálogo se reinicia por ítem. |
| Pestaña "Documentos" en blanco para quien no puede editar al paciente. | La pestaña se oculta sin permiso. |
| Tras expirar la sesión, el login siempre llevaba a `/` y se perdía el enlace (p. ej. una ficha). | Vuelve a la ruta original. |
| Cerrar sesión no vaciaba la caché de TanStack Query: otra cuenta en la misma pestaña podía ver datos de la anterior. | `queryClient.clear()` en `clearSession`. |
| FOUNDATION veía "Enrolamiento" (sidebar) y "Enrolar" (prospecto), pero la ruta lo rebotaba a `/`. | Botones sólo para ADMIN y AGENT. |
| `pathTitles["/inscripcion"]` apuntaba a una ruta inexistente. | Eliminado. |
| `historical-reminder-dialog`: si la cita completa llegaba tarde, un efecto pisaba lo que el usuario ya había editado. | Se espera la cita antes de montar el formulario (estado inicial perezoso). |
| Tras iniciar sesión desde un enlace profundo, `GuestGuard` redirigía a `/` antes de que el formulario navegara a la ruta original (encontrado al probar el PR). | La redirección vive en `GuestGuard` (`redirectAfterLogin`), que lee `location.state.from`. |
| Las franjas de disponibilidad se comparaban como UTC (`T…Z`) en el front y como hora de Lima (`-05:00`) en el backend: desde las 19:00 las franjas de esa noche no aparecían al agendar psicooncología. | `isAvailabilitySlotInFuture` usa `-05:00`, con test. |
| La hora de la sesión se mostraba cortando el ISO en UTC (`scheduledAt.slice(11, 16)`): una sesión de las 16:10 aparecía a las 21:10. | `formatLocalTime` en `src/lib/local-date.ts`, usado en el registro de sesión y en "Mis pacientes". |
| Base UI avisa en consola en todas las pantallas: `Button`/`SidebarMenuButton` con `render={<Link/>}` sin `nativeButton={false}` (`app-sidebar.tsx`, `nav-main.tsx`). | `nativeButton={false}` en el botón de enrolar; sin avisos en consola. |
| `pnpm lint` fallaba en `main` (7 errores preexistentes). | Corregidos. Lint en verde. |
| README con Playwright/`test:e2e` inexistentes; `check-legacy-refs.mjs` remitía a un archivo inexistente. | Corregidos. |

## 2. Decisiones sobre los hallazgos verificados

| # | Hallazgo | Decisión | Estado |
| --- | --- | --- | --- |
| D1 | Webhook n8n hardcodeado en `src/pages/citas/_components/appointment-calendar.tsx` (`REMINDER_WEBHOOK`): envía nombre y DNI del paciente desde el navegador a un host de terceros, sin autenticación. | Se mantiene así. | Sin cambios. |
| D2 | El termómetro de distrés de la agenda no se guardaba: el backend no tiene campo para el puntaje. | Era una prueba de concepto: eliminarlo del front. | Hecho. El registro de sesión es un solo formulario. |
| D3 | Completar un seguimiento eran más de 10 llamadas en secuencia; un fallo a mitad dejaba datos parciales y reintentar duplicaba registros. | Debe ser transaccional. | Hecho. `POST /follow-ups/{id}/complete` guarda todo en una transacción; sólo la cita de psicooncología y los recordatorios son opcionales y vuelven como avisos. |
| D4 | El enrolamiento avisaba que un fallecido no se puede reenrolar, pero no bloqueaba el paso. | Un fallecido no se enrola ni reenrola; la opción no debe aparecer. | Hecho. `validatePaciente` bloquea el paso y no hay botón "Reenrolar". |
| D5 | El borrador de enrolamiento arrancaba con seguro `SIS` respondido. | La pregunta empieza vacía. | Hecho. |
| D6 | Sólo FOUNDATION podía resolver alertas. | ADMIN también. | Hecho en front y backend. |
| D7 | Listados con `limit=100` sin paginar. | Paginar antes de que falle. | Hecho. Usuarios e interesados en charlas cargan todas las páginas. `GET /psychooncology-appointments` pagina (`limit`/`offset`, `{ data, total }`) y acepta `from`: el resumen del agente pide solo las 6 próximas con su total y las demás pantallas cargan todas las páginas. `GET /prospects` acepta `limit`. |
| D8 | El listado de pacientes descargaba todo y filtraba en el navegador. | Filtros en el backend. | Hecho. `GET /patients` filtra (incluido `followUp`) y pagina de a 50; opciones y conteos salen de `GET /patients/facets`. |
| D9 | Sin ruta comodín: una URL desconocida mostraba el error por defecto de React Router. | Pantalla 404 con el design system y botón a `/`. | Hecho. |
| D10 | El access token vivía en `localStorage`. | Cookie, como el refresh; sin rastro en `localStorage`. | Hecho. Cookie httpOnly `access_token`; el backend rechaza escrituras con cookie desde otro `Origin`; se borra el token viejo de `localStorage`. |
| D11 | `vercel.json` sin uso. | Eliminarlo. | Hecho. |
| D12 | Imagen `ghcr.io/alvarordev/fpc-front`, variables `VITE_*` y environments cambian al migrar. | Repo en `Soluciones-Inteligentes-SCS`; imagen en `ghcr.io/soluciones-inteligentes-scs/fpc-front`. | Hecho. Secrets, variables y environments se conservaron con la transferencia; las `VITE_*` no dependen de la organización. |
| D13 | `src/pages/design-lab/` (laboratorio con mocks). | Eliminarlo: el design system ya está definido. | Hecho. |

## 3. Descartados

- "El backend restringe la disponibilidad a ADMIN y el voluntario recibe 403":
  falso. `volunteer-availability.controller.ts` admite ADMIN, FOUNDATION, AGENT y
  VOLUNTEER. El comentario que lo afirmaba estaba desactualizado y se borró.

## 4. Salida bruta de la extracción

Los puntos marcados **[Hecho]** se corrigieron; los demás siguen pendientes de
revisar. Las referencias de línea son de antes de los cambios.


### auth-y-shell

- **[Hecho]** `src/components/app-sidebar.tsx:47-58` y `src/router.tsx:205-212` — FOUNDATION ve el botón rojo "Enrolamiento" (el sidebar sólo lo oculta a VOLUNTEER) pero la ruta exige ADMIN o AGENT, así que `RoleGuard` lo devuelve a `/` sin explicación. Severidad media. Decidir si FOUNDATION debe enrolar (añadir el rol a la ruta) o si el botón debe ocultarse.

-- Foundation no debe poder enrolar, esconder el boton.

- **[Hecho]** `src/components/auth-guard.tsx:90` y `src/pages/login/_components/login-form.tsx:44` — `AuthGuard` guarda `state.from` pero el login siempre hace `navigate("/")`; nunca se lee `location.state`. Tras vencer la sesión, el usuario pierde el deep link (por ejemplo una ficha de paciente). Severidad media.

-- Arreglar eso, la navegacion debe guardarse con el ultimo lugar donde se estaba viendo.

- **[Hecho]** `src/router.tsx` (todo el archivo) — no hay ruta comodín `*` ni `errorElement`; una URL desconocida autenticada deja el layout con el `Outlet` vacío (y, sin sesión, `/ruta-inexistente` casa con `/` y redirige a `/login`). Comprobar en el navegador el comportamiento exacto de React Router sin `errorElement` (muestra la pantalla de error por defecto). Severidad media.

-- Ya se explico arriba, se agregara una pantalla 404.

- **[Hecho]** `src/lib/navigation.ts:117` — `pathTitles["/inscripcion"]` apunta a una ruta que no existe en el router (la ruta real es `/enrolamiento`, que ya tiene su entrada en línea 118). Severidad baja.

-- Corregirlo

- **[Hecho]** `src/lib/navigation.ts:114` y `src/components/app-topbar.tsx:104` — el título de `/` es "Dashboard" también para AGENT, cuyo menú lo llama "Mi agenda" (`navigation.ts:27`); además cualquier ruta sin entrada (por ejemplo una URL desconocida) cae a "Dashboard". Severidad baja.

-- Corregir

- **[Hecho]** `src/lib/navigation.ts:90-110` y `src/router.tsx:157-164` — FOUNDATION puede abrir `/hospitales` por URL (el router lo permite) pero no tiene el ítem en su menú; y no tiene acceso ni menú a `/citas`. Puede ser intencional, pero es una incoherencia menú/router. Confirmar con negocio. Severidad baja.

-- Foundation si debe poder abrir hospitales y debe estar en su menu. Que no tenga acceso a citas no es un problema.

- **[Hecho]** `src/components/app-topbar.tsx:38-60` — las migas de paciente se construyen para cualquier ruta bajo `/pacientes/<algo>`, incluido el rol VOLUNTEER; si el paciente no es accesible el nombre queda en "…" indefinidamente (`patient?.fullName ?? "…"`, línea 49). Severidad baja.

-- Corregir las migas para el rol de volunteer, este solo ve sus pacientes y accede de esa manera para solo para verlo. 

- **[Hecho]** `src/providers/query-provider.tsx:5-17` y `src/store/auth-store.ts:370-383` — `clearSession` y `logout` no vacían la caché de TanStack Query. Si otra cuenta inicia sesión en la misma pestaña sin recargar, las claves compartidas (por ejemplo `["patients", id]`, catálogos) pueden mostrar datos de la sesión anterior durante hasta 60 s (`staleTime`) hasta refetch. Sólo el asistente limpia sus propias claves (`use-assistant.ts:147-152`). Comprobar: iniciar sesión como A, cerrar, iniciar como B y mirar si aparecen datos de A antes del refetch. Severidad media por privacidad (puede ser baja si el backend filtra y el refetch es inmediato).

-- Corregir

- **[Hecho]** `src/lib/auth-session.ts:3-5,189-192` — el token de acceso vive en `localStorage`, expuesto a cualquier XSS; el refresh ya va por cookie. Severidad baja (decisión de arquitectura; comprobar con el backend si basta con mantenerlo sólo en memoria y restaurar con `/auth/refresh`, como ya hace `restoreSession`).

-- Ya se indico arriba, corregir

- **[Hecho]** `src/api/client.ts:69` — en el reintento por 401 de las peticiones openapi-fetch se vuelve a usar `request` con `new Request(request, { headers })`; si la petición original tenía cuerpo y ya fue consumido por el primer `fetch`, el reintento podría fallar con "body already used". Comprobar con un POST con cuerpo que devuelva 401 con token vencido (según la versión de openapi-fetch puede venir clonado). Severidad baja.

-- Corregir

- **[Hecho]** `src/api/client.ts:19-27` — `isAuthPath` usa `includes("/auth/")` sobre el path completo: cualquier endpoint futuro cuyo path contenga `/auth/` quedaría sin reintento. Hoy sólo aplica a `/auth/*`. Severidad baja.

-- Corregir

- **[Hecho]** `src/store/auth-store.ts:413-414` — al sincronizar el usuario tras cambiar el JWT se hace `setUser(data as User)` sin validar; si el usuario cambió de cuenta en otra pestaña y `GET /users/me` falla (`catch(() => undefined)`, línea 416), el `user` en memoria sigue siendo el viejo con el token nuevo y no hay aviso. Severidad baja.

-- Corregir

- **[Hecho (ya usaba `clearSession`)]** `src/pages/restablecer-contrasena/page.tsx:279-281` — al restablecer se limpia el token pero se deja `user: null` por `setState` directo, saltando `clearSession`; no vacía caché ni usa la acción del store. Funcionalmente equivalente hoy. Severidad baja.\

-- Corregir

- **[Hecho]** `src/pages/recuperar-contrasena/page.tsx:224-234` y `src/pages/restablecer-contrasena/page.tsx:248` — `BackToLogin` se exporta desde una página y la importa otra (acoplamiento entre páginas; en rutas con code-splitting arrastraría la página). Severidad baja.

-- Corregir

- **[Hecho]** `vite.config.ts:23-27` — el proxy de desarrollo sólo cubre `/auth`, `/users`, `/agents`, `/patients`, `/prospects`; el resto (`/assistant`, `/alerts`, etc.) sólo funciona en desarrollo si `VITE_API_URL` apunta directo al backend. Severidad baja; comprobar si alguien desarrolla con `VITE_API_URL` vacío.

-- AHora solo estamos trabajando en prod, pero iguual corregir el proxy para desarrollo

- **[Hecho: mapa único en `src/lib/permissions.ts`]** `src/components/support-button.tsx:252` y `src/components/assistant/assistant-workspace.tsx:215` — la lista de roles permitidos (ADMIN, FOUNDATION, AGENT) está duplicada en dos componentes y en cada ruta del router en lugar de un único mapa de permisos; riesgo de deriva (ya hay incoherencias arriba). Severidad baja.

-- Debe ser un unico mapa, corregir en todos los lugares donde ocurra y las incoherencias.

### pacientes

- **[Hecho: el AGENT no responsable ve y descarga documentos, sin subir ni archivar; VOLUNTEER no ve la pestaña]** `[id]/_components/patient-detail-content.tsx:72-73` + `[id]/_components/patient-documents-tab.tsx:134` — un AGENT que no es el responsable ve la pestaña "Documentos" pero el componente devuelve `null` porque `canManage` (= `useCanEditPatient`) es falso: pestaña en blanco, sin mensaje. Los documentos tampoco se consultan (`:70-75`). Severidad media. Comprobar: entrar como AGENT a un paciente de otro agente y abrir `?tab=documentos`. Solución probable: ocultar la pestaña con `canEdit` o mostrar el aviso.

-- El agente debe poder ver los documentos pero no editarlos si es que no es el owner del paciente

- **[Hecho]** `_components/volunteer-patients-content.tsx:44,131,258` — `TODAY` es una constante de módulo calculada con `toISOString()` (UTC). Tras las 19:00 en Lima el "hoy" salta al día siguiente y las sesiones de hoy dejan de aparecer como próximas; además queda congelada si la pestaña permanece abierta días. Severidad media.

-- Corregir

- **[Hecho]** `_components/volunteer-patients-content.tsx:215` — la hora de la sesión se muestra con `scheduledAt.slice(11, 16)` (la parte horaria del ISO, en UTC si lleva `Z`), mientras `psico-tab.tsx` usa `formatTime` local. Posible desfase de 5 h. Severidad media. Comprobar: formato real de `scheduledAt` en la respuesta de `/psychooncology-appointments` (con `Z` o sin zona).

-- Corregir

- **[Hecho]** `[id]/_components/recordatorios-tab.tsx:61` — invalida `["patient", pacienteId]`, una clave que ninguna consulta usa (la ficha usa `["patient-profile", id]`); la ficha puede no refrescarse tras completar/crear recordatorios. Misma clave en `src/pages/agente-agenda/page.tsx:176`. Severidad baja. Comprobar si algún dato de la ficha depende de recordatorios.

-- Corregir

- **[Hecho]** `[id]/_components/recordatorios-tab.tsx:128` — `.sort()` sobre `remindersQuery.data` muta el arreglo en la caché de React Query. Severidad baja.

-- Corregir

- **[Hecho]** `[id]/_components/seguimiento-tab.tsx:94` — el interlocutor por defecto se busca con `link.isPrimaryContact`, mientras el resto de la ficha considera `contactRole === "PRIMARY" || isPrimaryContact` (`[id]/_lib/companion-groups.ts:3-5`). Si un vínculo trae solo `contactRole`, el seguimiento se agenda con el paciente como interlocutor. Además, mientras cargan los acompañantes el valor cae a `pacienteId`. Severidad baja a media.

-- Corregir

- **[Hecho (D8)]** `_components/admin-patients-content.tsx:37-45` + `_hooks/use-patients.ts:25-45` — el listado dispara tres consultas y cada una descarga todas las páginas de 100 pacientes (`everyone`, `pool`, `listed`). Con miles de pacientes son decenas de peticiones por cambio de filtro y los filtros de cliente solo operan sobre lo descargado. Severidad media (rendimiento / escalabilidad).

-- Corregir, hacerlo con lazy loading quizas o busca la solucion optima, investiga

- **[Hecho]** `[id]/_components/patient-referrals-section.tsx:36-38,253` — `today()` usa `toISOString()` (UTC): de noche en Lima la fecha solicitada por defecto es mañana. Ya existe `getLocalDateValue()` (`[id]/_components/schedule-follow-up-schema.ts:16`). Severidad baja.

-- Corregir, a este punto ya deberiamos tener una util de fechas para todo el proyecto y aplicar siempre porque veo errores de fecha, ademas de agregar una lint rule.

- **[Hecho (D8)]** `_components/patients-filters.tsx:81-90` + `_lib/patient-filters.ts:147` — el filtro de hospital se identifica por nombre (`healthCenterName`), no por id: dos centros con el mismo nombre se fusionan. Severidad baja.

-- Corregir

- **[Hecho]** `_components/patients-filters.tsx:240` — `chip.id === "search" ? "" : null`: `filterChips` nunca emite un chip `search` (`_lib/patient-filter-options.ts:52-92`), rama muerta. Severidad baja.

-- Corregir o quitarlo si no se usa.

- **[Hecho, con regla de lint `local/select-requires-items`]** `_components/patients-filters.tsx:165-186` (SearchSelect de diagnóstico y hospital) — las opciones salen del pool actual; si la URL trae `?diagnostico=` u `?hospital=` que ya no está en el pool (p. ej. por otra fase seleccionada) el trigger mostraría el valor crudo (código/nombre) en vez de la etiqueta, aunque `SearchSelect` sí pasa `items` (`src/components/ds/search-select.tsx:64`). Severidad baja. Comprobar: abrir un enlace con `diagnostico` fuera del pool.

-- No mostrar valores crudos, agregarlo como lint rule tambien si es posible. Y comprobar luego.

- **[Hecho]** `[id]/_components/patient-surveys-section.tsx:39-42` — `canManage` se basa en el rol (ADMIN/FOUNDATION/AGENT) y no en `useCanEditPatient`, así que un AGENT no responsable puede registrar encuestas aunque el resto de la ficha esté en solo lectura. Severidad baja. Comprobar si es intencional.

-- No deberia poder registrar encuestas sobre un paciente del cual no es owner.

- **[Hecho]** `[id]/_components/ficha/resumen-activity.tsx:151` — estados `PENDING` y `PROCESSING` del resumen se tratan como fallo ("No se pudo generar el resumen") si no hay texto previo. Severidad baja.

-- Corregir.

- **[Hecho]** `[id]/_components/acompanantes-tab.tsx:143-144` — la edición hace dos llamadas secuenciales (persona y vínculo); si la segunda falla, la persona ya cambió para todos sus pacientes y se muestra error genérico. Severidad baja.

-- Corregir.

- **[Hecho: teléfono flexible (6 a 15 dígitos)]** `[id]/_components/acompanantes-tab.tsx:54,57` — placeholders "8 dígitos"/"9 dígitos" sin validación de documento, teléfono ni correo en el formulario del acompañante (el del paciente sí valida: `patient-profile-dialog.tsx:172-174`). Severidad baja.

-- Corregir, con el numero hay que ser mas flexible

- **[Hecho]** `[id]/_components/schedule-follow-up-schema.ts:3-17` — el esquema zod `scheduleFollowUpSchema` no se usa para validar (solo para inferir el tipo); la validación real es `rowError` (`schedule-follow-ups-dialog.tsx:53-60`). Severidad baja (deuda, no bug).

-- Corregir la deuda.

- **[Hecho: `compareDateValues` y regla de lint]** `[id]/_lib/patient-care-journey.ts:272` y `[id]/_components/seguimiento-tab.tsx:40,125` — se ordenan fechas con `localeCompare` mezclando formatos `YYYY-MM-DD` y timestamps ISO; el orden relativo puede no ser el cronológico exacto dentro del mismo día. Severidad baja.

-- Lo mismo que se dijo arriba

- **[Confirmado: es la política, sin cambios]** `[id]/_components/patient-detail-content.tsx:72-75` — un VOLUNTEER ve la ficha completa (Resumen con datos personales, contacto, seguro, derivaciones; Recordatorios; Acompañantes) en modo solo lectura; solo se le oculta Documentos. Verificar que sea la política deseada. Severidad baja (hueco de definición).

-- Si, es lo deseado debe ver todo menos documentos personales.

- **[Hecho: `getAge` vive en `src/lib/patient-age.ts`]** `_lib/patient-filters.ts:170-181` — `ageYears` duplica la lógica de `getAge` (`src/pages/enrolamiento/_utils/patient-age.ts:20-34`) con diferencias (no rechaza fechas inválidas igual, trabaja sobre `slice(0,10)`). Severidad baja (duplicación).

-- Corregir

- **[Hecho: regla de lint `local/select-requires-items`]** Selects (regla de AGENTS.md): sin incumplimientos en este dominio. No hay `<Select>` directos en `src/pages/pacientes/**` fuera de seguimientos; todos pasan por `SelectField` (`src/components/ds/form.tsx:68`, `items={options}`), `SearchSelect` (`src/components/ds/search-select.tsx:64`, `items={options}`) o `CatalogPicker`/`QuestionForm` que delegan en ellos (`src/components/ds/question-form.tsx:132-134`). Revisados: `_components/patients-filters.tsx:148-218`, `[id]/_components/patient-activity-actions.tsx:87,160`, `schedule-follow-ups-dialog.tsx` (agente), `reminder-form-dialog.tsx:83`, `patient-profile-dialog.tsx`, `patient-address-dialog.tsx:38`, `patient-referrals-section.tsx:193-195`, `acompanantes-tab.tsx:66`, `patient-document-upload-dialog.tsx`, `schedule-psychooncology-dialog.tsx:115-125`, `treatment-medication-dialog.tsx:28-29`, `psycho-session-result-modal.tsx:35`. Severidad: ninguna.

-- Corregir y quizas agregarlo como lint rule si es que es necesario.

-

### seguimientos-alertas-citas

- **[Hecho (D3)]** `SEG/_components/follow-up-content.tsx:208-229` y `SEG/_lib/commit-follow-up-drafts.ts:143-425` — alta: completar no es transaccional ni idempotente. Son más de 10 llamadas secuenciales sin rollback; si una falla a mitad (p. ej. el reporte de síntomas tras crear diagnósticos y tratamientos), el `catch` muestra el toast pero NO resetea el store, y al pulsar "Completar" otra vez se reenvía todo y se duplican diagnósticos, tratamientos, notas sociales, seguro, direcciones y alertas. Solo el cambio de estado diagnóstico está protegido guardando `eventId` en el borrador (`commit-follow-up-drafts.ts:261-285`). Comprobar con el backend si algún endpoint es idempotente por `followUpId`.
- **[Hecho (D3)]** `SEG/_components/follow-up-content.tsx:217-218` — media: si `PATCH ... COMPLETED` tiene éxito y `recordAttempt` (`:218`) falla, el seguimiento queda completado sin su intento Contactado, el `catch` no ejecuta `refreshAfterFollowUpUpdate` (`:220`) y la pantalla sigue en modo registro con datos viejos; reintentar vuelve a ejecutar todo el commit. Mismo riesgo si falla `createReenrollment` (`:215`) tras guardar la ficha.
- **[Hecho (D3): fallan sin abortar el cierre y vuelven como aviso]** `SEG/_lib/commit-follow-up-drafts.ts:386-392,411-427` — media: la cita de psicooncología y los recordatorios que fallan solo muestran un toast y luego se resetea el store (`follow-up-content.tsx:219`); el usuario pierde el borrador y no puede reintentar. Además la cita puede fallar porque el horario ya fue tomado entre que se eligió y se completó.
- **[Hecho: Completar espera a los agentes y, si falta, avisa en vez de descartar]** `SEG/_lib/commit-follow-up-drafts.ts:397` y `follow-up-content.tsx:203-206` — media: si no hay `agentId` (AGENT cuyo perfil de agente aún no cargó o no existe) el siguiente seguimiento se descarta sin error, mientras el resumen de pendientes lo listó como "Siguiente seguimiento" (`pending-summary.ts:32`). Comprobar qué pasa si `agentsQuery` aún carga al pulsar Completar.

-- Corregir, en teoria no deberia ocurrir que no tenga un agentID. Revisalo

- **[Hecho: el no oncológico precargado solo se envía si cambió]** `SEG/_components/follow-up-content.tsx:88-111` y `SEG/_components/clinical-drafts.ts:182-201` — media: el seguimiento no oncológico vigente se precarga como borrador; eso hace `hasAnyClinicalDraft` verdadero (el paso 2 aparece como hecho aunque no se tocó) y `commitFollowUpDrafts` ejecuta un `PATCH` de ese registro sin cambios (`commit-follow-up-drafts.ts:~330-346`), generando una escritura y un cambio en el historial innecesarios. No aparece en `changedTabs`, por lo que el resumen de pendientes no lo lista. Comprobar si el backend ignora los PATCH sin cambios.

Comprueba. Y corrige en todo caso.

- **[Hecho: el interlocutor pasa al borrador; teléfonos, acompañantes, receta y "Otro familiar" siguen inmediatos porque no caben en `complete` (o la cita necesita el id) y lo dicen en pantalla]** `SEG/_components/ficha/contacto-tab.tsx:108`, `SEG/_components/ficha/tratamientos-tab.tsx:47`, `SEG/_components/derived-action-modals.tsx:264` — media: contradicen el mensaje "todo queda en borrador y se guarda al completar" (`follow-up-content.tsx:41-44`). El contacto (teléfonos, acompañante, interlocutor del seguimiento), la receta adjunta y el alta de un "Otro familiar" para psico se escriben al instante y no se revierten al cancelar el seguimiento.

-- Corregir, deberia de ser borrados, a menos que el flujo requiera que se llenen en ese momento por lo que si seria correcto este funcionamiento.

- **[Hecho: la alerta y el siguiente seguimiento usan el interlocutor del borrador]** `SEG/_components/follow-up-content.tsx:121,368-370` y `SEG/_components/ficha/contacto-tab.tsx:108` — baja: dos fuentes para el interlocutor (el borrador de "Habló con" y el `PATCH` inmediato de la pestaña Contacto); si el usuario usa ambas, el borrador de `NotesDock` pisa lo que guardó la pestaña al completar. Además la alerta creada desde el seguimiento manda `followUp.interlocutorId`, no el borrador (`commit-follow-up-drafts.ts:372-380`).
- **[Hecho]** `SEG/_components/follow-up-status-confirmation-dialog.tsx:14-16,54-59` y `follow-up-content.tsx:295-299` — media: al corregir el estado de un seguimiento cerrado (source `"edit"`) el diálogo reutiliza los textos del cierre: para COMPLETED lista los borradores como "Se guardará todo lo registrado en este contacto" (la edición solo cambia estado y nota) y para NO_ANSWER/CANCELLED dice que se descartan cambios de la ficha y borradores. Engañoso.

-- COrregir

- **[Hecho: eliminado; NO_ANSWER solo queda al corregir un cerrado]** `SEG/_components/follow-up-content.tsx:253-266` y `follow-up-actions.tsx:90` — baja: `discard("NO_ANSWER")` y la rama `NO_ANSWER` del diálogo no tienen disparador en la UI para seguimientos abiertos; posible código muerto parcial.

-- Si es codigo muerto eliminar.

- **[Hecho]** `SEG/_components/derived-action-modals.tsx:121` — baja: el siguiente seguimiento solo valida `date >= hoy`, no la hora; hoy a una hora pasada pasa la validación (el recordatorio sí valida fecha y hora, `:140`).
- **[Hecho: confirmación al quitar el diagnóstico, tratamiento marcado y error claro al completar]** `SEG/_components/ficha/tratamientos-tab.tsx:42` y `SEG/_lib/commit-follow-up-drafts.ts:188` — baja: un tratamiento en borrador asociado a un diagnóstico nuevo cuyo borrador se elimina después queda apuntando al id sentinela `__DRAFT_DIAGNOSIS__:<id>` (`clinical-drafts.ts:19`): el commit lo omite sin avisar, y el Select de diagnóstico asociado puede mostrar el valor crudo porque ya no está en `options`. Comprobar al eliminar un diagnóstico nuevo con tratamiento asociado.

-- Corregir, parece mas serio. Deberia de avisar que ese tratamiento apunta a un diagnostico que no existe si se elimina el otro borrador.

- **[Hecho]** `SEG/_components/follow-up-content.tsx:70-71` — baja: `useFollowUpDraftStore()` sin selector re-renderiza toda la pantalla (incluida la ficha) con cada tecla del borrador; riesgo de lentitud en fichas largas.

-- Corregir

- **[Hecho]** `SEG/_components/follow-up-content.tsx:73-75,88-111` — baja: `ensureFollowUp` se ejecuta en un efecto, así que el primer render al navegar de un seguimiento a otro puede mostrar brevemente los borradores del anterior; tras completar, `reset` deja `followUpId = null` y el efecto de precarga puede volver a cargar el borrador no oncológico en la vista cerrada.

-- Corregir

- **[Hecho]** `SEG/_components/follow-up-content.tsx:182` — baja: `canAct` depende de `agentsQuery`; mientras carga, `ownAgentId` es undefined y un AGENT dueño ve brevemente la vista cerrada o "otro agente" antes de que aparezca el modo registro.

-- Corregir

- **[Hecho (D3)]** `SEG/_components/follow-up-content.tsx:214-218` — baja: tras `createReenrollment` (que según `src/api/follow-ups.ts` "completa el seguimiento") el front hace otro `PATCH` a COMPLETED y un `POST attempts`; comprobar que el backend no rechaza actualizar un seguimiento ya completado.
- **[Hecho: comentarios eliminados]** `SEG/_components/ficha/clinical-sheet.tsx:22` — baja: el comentario dice "nueve pestañas" y `SHEET_TABS` tiene 10 (`ficha/sheet-tabs.ts`).
- **[Decidido: se mantiene (D1)]** `src/pages/citas/_components/appointment-calendar.tsx:67,95-105` — alta: hay una URL de webhook n8n externa y fija en el bundle (`jaffjos-n8n...easypanel.host/webhook/recordatorio`) que recibe nombre y DNI del paciente, especialidad, hospital y motivo, sin autenticación y sin pasar por el backend. Riesgo de privacidad de datos de salud y dependencia de un host personal. Mover al backend o a una variable de entorno, o eliminarlo si ya existe el envío de recordatorios de `reminders`.
- `src/api/medical-appointments.ts:16` y `src/pages/citas/_hooks/use-medical-appointments.ts:12` — media: `list()` no manda `limit`/`offset` y descarta `total` (el endpoint paginado devuelve `{ data, total }`, `schema.d.ts` `MedicalAppointmentListResponseDto`); si el backend tiene límite por defecto, el calendario y los KPI mostrarán solo una parte sin avisar. Comprobar el límite por defecto en el backend. Tampoco hay filtro por rango de fechas del mes visible.
- **[Hecho]** `src/pages/citas/_components/appointment-calendar.tsx:289` — media: una cita sin `appointmentDate` se dibuja el día de su `createdAt` como si fuera su fecha, mientras la tabla la muestra "Por confirmar" (`appointment-table.tsx`, `displayDate`). El calendario muestra una fecha falsa.
- **[Hecho: vaciar un campo manda `null` (el backend ya lo borraba; el DTO ahora lo declara)]** `src/pages/citas/_components/edit-appointment-dialog.tsx:62-68` — baja: los campos vacíos se mandan `undefined`, por lo que no se puede borrar `referredTo`, `difficulties` ni `nextAppointmentDate` una vez guardados. Comprobar si el backend interpreta un campo ausente como "sin cambio".

-- Revisalo, en teoria no deberia ser null?

- **[Hecho: fecha y hora obligatorias, sin fecha pasada ni hora ya pasada]** `src/pages/citas/_components/create-appointment-dialog.tsx:140-146` — baja: fecha y hora son opcionales y no se valida fecha pasada; con recordatorio (`reminderLead`) sin fecha de cita el cálculo del recordatorio queda indefinido. Comprobar la validación del backend.

-- Corregir y ahcer validacion en el front. fechas pasadas se pueden agregar pero desde carga historica.

- **[Decidido: sin cambio por ahora (las citas se crean desde el recordatorio)]** `src/pages/citas/` (todo el módulo) — baja: el estado de la cita (`SCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_ANSWER` en `MedicalAppointmentResponseDto`) nunca se muestra ni se edita; no hay forma de marcar una cita como realizada o cancelada. Hueco funcional.

-- Las citas ahora mismo solo se crean desde el recordatorio, y al momento de nosotros informar el recordatorio la cita debe quedar como completada, sin embargo esto es algo que puede cambiar en un futuro.

- **[Hecho: el módulo usa el design system y no quedan funciones duplicadas]** `src/pages/citas/citas-page.tsx:93` y `src/pages/citas/_components/*` — baja: usa componentes shadcn antiguos (`ui/button`, `ui/dialog`, `ui/searchable-select`), selects nativos y colores rojos propios en lugar de los componentes `ds/*` del design system Síntesis que usan seguimientos y alertas; inconsistencia visual. `formatTimeRange` está duplicado (`appointment-calendar.tsx:41`, `appointment-table.tsx:23`) y existe otro en `src/lib/calendar-helpers.ts`.

-- ELimina duplicidad y corrige lo demas, el ds es la fuente de diseno y verdad.

- **[Hecho (D6)]** `src/pages/alertas/_components/alert-detail-modal.tsx:20,144` — media: solo FOUNDATION puede resolver una alerta; ADMIN llega a la pantalla (`router.tsx:182-186`) pero no ve "Marcar resuelta". Comprobar si es intencional con el backend (`PATCH /alerts/{id}/resolve`).
- **[Hecho]** `src/pages/alertas/_components/alert-manage-panel.tsx:99,127,173,212` — baja: todos los botones muestran "Guardando…" mientras procesan, incluida la generación del resumen con IA, que tarda varios segundos; el texto no corresponde a la acción.
- `src/pages/alertas/_components/report-alert-modal.tsx:23` — baja: `usePatients()` sin filtros carga todos los pacientes (páginas de 100 hasta completar, `src/pages/pacientes/_hooks/use-patients.ts`) solo para llenar el buscador del modal; costoso con muchos pacientes. La citas usa `segment: CARE`.
- **[Hecho: `src/lib/alert-rules.ts`]** `src/pages/alertas/_components/report-alert-modal.tsx:37` y `derived-action-modals.tsx:99-100` — baja: las reglas de título >= 3 y descripción >= 5 están duplicadas en dos sitios sin esquema compartido; el modal de Alertas valida con `toast.error` mientras el formulario ya marca obligatorios.
- `src/pages/alertas/_components/alert-manage-panel.tsx:49` — baja: vincular reporte exige pegar el UUID de un seguimiento de otro paciente (`hint` "Identificador del seguimiento"); no hay buscador, fácil de equivocarse.
- Código de la capa de datos sin uso: ver sección siguiente.
- **[Hecho: regla de lint `local/select-requires-items`]** Auditoría de Selects (regla de `AGENTS.md`, `value !== label` con valor posiblemente ya asignado): NINGÚN `<Select>` de este dominio incumple. Revisado: no hay `<Select>` crudo en `seguimientos`, `alertas` ni `citas`; todos pasan por `SelectField` (`src/components/ds/form.tsx:68`, con `items` en la raíz) en `follow-up-closed-view.tsx:69`, `follow-up-actions.tsx:104`, `reenrollment-form.tsx` (fase y subcategoría), `alerts-filters.tsx:44`, `alert-manage-panel.tsx:107` y los `select` de `QuestionForm` (`src/components/ds/question-form.tsx:132-134`); por `CatalogSelect` (`src/components/catalog-select.tsx:105`, `items={itemsForSelect}`) en los catálogos del reenrolamiento y los de `MedicalAppointmentFields`; y por `SearchSelect` (`src/components/ds/search-select.tsx:43`, resuelve la etiqueta desde `options`) en `alerts-filters.tsx:56` y `report-alert-modal.tsx`. `SearchableSelect` de `src/components/ui/searchable-select.tsx` (`create-appointment-dialog.tsx:196`) y los `<select>` nativos de citas no usan Base UI y resuelven la etiqueta desde `options`/`<option>`. Residuos a comprobar: (1) el sentinela de diagnóstico en borrador descrito arriba; (2) `HealthCenterCombobox` de `edit-appointment-dialog.tsx:131` no fue revisado a fondo (baja): confirmar que muestra el nombre del hospital con el id precargado y no el UUID.

### enrolamiento-prospectos-historico

- **[Hecho (D4)]** `pages/enrolamiento/_components/steps/paciente/validate.ts:23-30` y `use-enrollment-dni-lookup.ts:36` — el estado `deceased` se muestra como aviso ("no se puede reenrolar") pero `validatePaciente` no lo bloquea (sólo `loading`, `blocked`, `prospect`, `reenroll`), así que el paso 5 deja continuar y el error recién llegaría del backend al finalizar. Severidad media. Comprobar: DNI de un paciente fallecido, completar el wizard y ver si el backend lo rechaza.
- **[Hecho]** `pages/enrolamiento/_components/steps/step-8-payload.ts:99` — `today` se calcula con `new Date().toISOString().slice(0, 10)` (fecha UTC) y se usa como fecha del evento operativo (`:118`, `:552`, `:792-797`) y para la edad (`:120-123`). Después de las 19:00 hora de Lima la fecha es la del día siguiente, con lo que `callStartedAt`/`callEndedAt`/`completedAt` quedan un día adelantados y la edad puede calcularse mal el día del cumpleaños. `first-treatment.ts:11-15` sí usa fecha local, lo que sugiere que es un descuido. Severidad media.
- **[Hecho: fin posterior al inicio y fecha histórica no futura, con aviso junto al campo]** `pages/enrolamiento/_components/steps/step-8-payload.ts:792-797` — no se valida que la hora de fin sea posterior a la de inicio (ni en operativo ni en histórico); en histórico tampoco hay tope de fecha futura en la fecha real del enrolamiento (`inicio/config.ts:11-16`, sin `max`). Severidad baja. Comprobar si el backend lo rechaza.

-- Revisalo y corrige.

- **[Hecho]** `pages/enrolamiento/_components/steps/atencion/index.tsx:31-34` — el paso 7 no tiene compuerta: los obligatorios de signos y síntomas, diagnósticos, consultas y tratamientos recién se exigen al pulsar "Finalizar" (lanzan `Error` en `step-8-payload.ts:358-466`), mostrados en una alerta en el paso 8 sin llevar al campo ni al paso. Severidad media (UX; el agente está en llamada).

-- Corrigelo

- **[Hecho (D5)]** `pages/enrolamiento/_components/steps/paciente/adapter.ts:78` y `_store/enrollment-store.ts:193` — el borrador arranca con seguro `SIS`, así que la pregunta obligatoria "¿cuenta con un seguro de salud?" aparece ya respondida "Sí" y nunca cuenta como faltante; si el paciente no la contesta se envía seguro SIS sin que nadie lo haya declarado. Severidad media. Comprobar con un enrolamiento nuevo: la opción llega preseleccionada.
- **[Hecho: se pregunta antes de descartar un borrador con datos; `VITE_HISTORICAL_UI` y `src/legacy` eliminados]** `pages/prospectos/_components/prospect-file.tsx:93-97` — "Enrolar" ejecuta `setEnrollmentMode`/`resetEnrollment`/`updateDraft` sin confirmar: pisa cualquier borrador de enrolamiento en curso del mismo navegador (la clave de `localStorage` es única). Algo parecido pasa al abrir `/enrolamiento` o `/carga-historica` con la UI nueva: cambiar de modo borra el borrador del otro (`_store/enrollment-store.ts:628-643`, `pages/enrolamiento/page.tsx:9`, `carga-historica/page.tsx:15-17`, `pacientes/[id]/page.tsx:10-12`). Severidad media. Con `VITE_HISTORICAL_UI=legacy` el histórico usa otra clave y el riesgo se reduce al caso del prospecto.

-- Corrigelo, vite_historical_ui ya no se usara en ningun aspecto asi que no deberia ser un problema, procederemos a deprecarlo y eliminarlo del codigo.

- **[Hecho]** `components/app-sidebar.tsx:47-56` vs `router.tsx:206-211` — el botón "Enrolamiento" de la barra lateral aparece para todo rol salvo VOLUNTEER, pero la ruta sólo admite ADMIN y AGENT; FOUNDATION es redirigido a `/`. Lo mismo con "Enrolar" en `prospect-file.tsx:121-125`, visible para FOUNDATION (que sí puede abrir prospectos). Severidad media. Comprobar entrando como FOUNDATION.
- **[Hecho]** `pages/enrolamiento/_components/steps/cierre/index.tsx:111` — en histórico, al terminar se navega a la ficha sin llamar `resetEnrollment`; el borrador queda persistido con `isComplete: true`. Si el ADMIN vuelve a `/carga-historica/nuevo` por URL o por el historial del navegador, el paso 8 mostrará "Registro exitoso" y los datos viejos (el botón "Nuevo paciente histórico" sí reinicia, `carga-historica/page.tsx:45-48`). Severidad baja.
- **[Hecho]** `pages/enrolamiento/_store/enrollment-store.ts:571-672` — `persist` sin `partialize` guarda también `isSubmitting` y `isComplete`; `setSubmitting` y `isSubmitting` no se usan en ningún componente (sólo la definición), y `historicalFollowUpId` se guarda pero nadie lo lee. Severidad baja (estado muerto que además termina en `localStorage`).
- **[Hecho]** `pages/carga-historica/_components/historical-follow-up-dialog.tsx:270` — compara la fecha de baja contra `new Date().toLocaleDateString("en-CA")` (zona del navegador) mientras el resto de la carga histórica usa `todayInLima()` (`historical-record-options.ts:116-118`). Severidad baja. Comprobar con navegador en otra zona horaria.
- **[Hecho]** `pages/carga-historica/_components/historical-follow-up-dialog.tsx:408-426`, `historical-reminder-dialog.tsx:407-419`, `historical-psychooncology-dialog.tsx:297-299` — los campos de fecha de seguimiento, recordatorio y sesión no tienen `max` ni validación de fecha futura, aunque el panel promete "sin crear actividad operativa futura" y las alertas y la baja sí lo validan. Severidad baja. Comprobar si el backend lo impide.
- **[Hecho]** `components/ds/form.tsx:68` — `SelectField` ignora el valor vacío (`v && onChange(v)`), por lo que una vez elegida una opción de un select opcional del wizard (p. ej. "Diagnóstico específico (opcional)", "Sin especificar", `atencion/diagnosis-config.ts:15`; establecimiento principal, `atencion/index.tsx:19`) no hay forma de volver a "sin valor". Severidad baja. Comprobar si hay botón de limpiar en el select.

-- Corregir

- **[Hecho]** `pages/enrolamiento/_components/steps/cierre/index.tsx:69-70` — si un AGENT no tiene registro de agente enlazado a su usuario, el error es "Seleccione un agente responsable antes de finalizar", pero el campo está oculto para AGENT (`cierre/config.ts:22`), así que el usuario no puede resolverlo. Severidad baja.
- **[Hecho]** `pages/carga-historica/_components/historical-records-panel.tsx:104-107` y `192-193` — la prop `enrollmentFollowUpId` nunca se pasa (la página sólo pasa `patientId`), así que el seguimiento de origen por defecto siempre es el primero de `followUpItems`. Severidad baja (código muerto o hueco de la página que debía pasarla).
- **[Hecho: `GET /prospects` acepta `limit` (1–100, 30 por defecto) y el front manda el tamaño de página]** `pages/prospectos/_components/prospects-content.tsx:298-314` y `api/prospects.ts:31` — la página de 30 es una constante mágica en el front y no se envía `limit`; si el backend cambia su límite por defecto, "Siguiente"/"Anterior" saltan mal. Severidad baja. Comprobar `limit` por defecto en el OpenAPI.

-- implementar en el baackend. → Hecho en fpc-backend#35.

- **[Hecho]** `pages/prospectos/_components/management-dialog.tsx:57` — `p.contacts[0].id` revienta si un prospecto no tiene contactos; en la práctica el alta siempre crea uno. Severidad baja.
- **[Hecho: catálogo `entry_source`; el filtro del listado sigue en texto porque también busca por campaña]** `pages/prospectos/_components/fields.tsx:128-149` — el punto de ingreso del prospecto es texto libre con 8 sugerencias fijas, mientras el wizard usa el catálogo `entry_source`/`entry_sub_source` (`paciente/profile.tsx:51-71`); los orígenes no coinciden ni se filtran igual. Severidad baja (hueco de consistencia).

-- Corregir, debe ser el catalago el que se use.

- **[Hecho: regla de lint `local/select-requires-items`]** Selects de AGENTS.md: revisados todos los `<Select>` de `pages/enrolamiento`, `pages/prospectos`, `pages/carga-historica` y los de `src/legacy` (84 `<Select>` y 84 con `items`). Todos cumplen: `ds/form.tsx:68` (`SelectField`), `catalog-select.tsx:104`, `identity-document-input.tsx:40`, `prospectos/_components/fields.tsx:40` (`Choice`) y `carga-historica/_components/historical-form-fields.tsx:55` (`SelectField`, y los 19 usos pasan `items`). No hay incumplimientos. Comprobar al agregar uno nuevo en la lista del enrolamiento.

### voluntariado

- **[Hecho (D2: termómetro eliminado)]** `src/pages/agenda/_components/agenda-session-result-dialog.tsx:184-186` (`handleTestCancel`) y `sheet:198-200` — "Omitir" en el termómetro cierra el diálogo sin completar la sesión: los datos del paso 1 se pierden y la sesión queda abierta. Esperable: "omitir" guarda la sesión sin test. Severidad: alta. Comprobar con una sesión real marcando "Termómetro" y pulsando "Omitir".
- **[Hecho (D2: termómetro eliminado)]** `src/pages/agenda/_components/distress-thermometer.tsx:87-95,127-129` vs `dialog:174-181` — el termómetro devuelve `{score, problems}` pero `handleTestSubmit` no recibe argumentos: el puntaje y los problemas marcados nunca se guardan ni se envían (el payload de `completeMutation` no tiene campo de distrés). Además "Finalizar" funciona con `score === null`. Severidad: alta (pérdida de dato clínico) / confirmar si el DTO backend tiene campo.
- **[Hecho]** `dialog:174-181` / `sheet:188-195` — `handleTestSubmit` usa `mutate` (sin await) y cierra enseguida con `handleOpenChange(false)`, que borra el borrador; si la mutación falla el usuario pierde todo lo escrito (solo ve un toast de error). Severidad: media.
- **[Hecho]** `src/pages/agenda/_components/agenda-session-result-dialog.tsx:55` y `sheet` — la prop `volunteerId` se declara y se pasa pero nunca se usa. Severidad: baja.
- **[Hecho]** `src/pages/agenda/_components/agenda-session-result-dialog.tsx:269-289` y `agenda-session-result-sheet.tsx:340-358` (Select de derivación) — Select con `value !== label` (`PSYCHIATRY` -> "Psiquiatría") sin `items` en la raíz; usa el patrón alternativo de pintar la etiqueta a mano (`referralLabels[field.value]`). Funciona pero AGENTS.md pide `items` en la raíz. Severidad: baja. El resto de Selects del dominio sí cumplen: outcome (`sheet:245-251`) y semanas (`add-availability-sheet.tsx:349-353`) llevan `items`.
- `src/pages/agenda/_components/agenda-status.ts:24-27` vs `agenda-content.tsx:70-73` — `canRegisterResult` incluye NO_SHOW, pero `pendingCount`/`todayCount` solo cuentan SCHEDULED y OVERDUE; sesiones NO_SHOW aparecen con botón "Registrar" y no suman en el resumen. Severidad: baja (confirmar la regla de negocio de NO_SHOW).


- **[Hecho: "No se presentó" y "Cancelar sesión" en móvil y escritorio]** `src/pages/agenda/_components/agenda-session-result-sheet.tsx:242-262` — en móvil no hay forma de marcar NO_SHOW: "No asistió / cancelar" cancela la sesión (`cancel`), mientras `canRegisterResult` trata NO_SHOW como estado abierto. Diferencia de comportamiento móvil/escritorio (en escritorio hay botón "Cancelar sesión" y no hay opción de inasistencia). Severidad: media.

-- Corregir

- **[Hecho]** `src/pages/agenda/_components/agenda-session-result-dialog.tsx:195` y `sheet:203` — `scheduledAt.slice(11,16)` asume que el ISO viene en la hora que se quiere mostrar (UTC), sin convertir a hora local; el resto de la agenda usa `toLocaleTimeString`. Posible hora desfasada 5 h (Lima). Severidad: media; comprobar con una sesión a las 15:00 hora Lima.
- **[No aplica: el archivo ya no existe]** `src/pages/agenda/_components/agenda-session-card.tsx` — sin ningún import; al cierre de esta lectura el archivo ya no existe (lo eliminó otra tarea en paralelo). Duplicaba `STATUS_LABELS` de `agenda-status.ts`.
- **[Hecho, ver Playwright]** `src/pages/agenda/_hooks/use-agenda.ts:21-39` — carga un `GET /patients/{id}` por cada paciente (N+1) y la query key `["agendaPatients", patientIds]` cambia al cambiar la lista; si un paciente falla, falla todo el `Promise.all` y el nombre cae a "Paciente desconocido". Severidad: baja/media.
- **[Hecho]** `src/pages/agenda/_components/agenda-content.tsx:42-56` — `scheduledAppointments` se recrea en cada render, por lo que el `useMemo` de `sortedAppointments` y `events` se recalcula siempre (dependencia inestable). Severidad: baja.
- **[Hecho]** `src/pages/disponibilidad/_components/add-availability-sheet.tsx:39` y `src/pages/disponibilidad/_components/disponibilidad-calendar.tsx:9`, `disponibilidad-day-cell.tsx:7` — `TODAY`/`NOW` se calculan al cargar el módulo: con la pestaña abierta pasada la medianoche, la validación "fecha >= hoy", los días pasados y `CURRENT_MONTH` quedan desactualizados. Además `TODAY` en `add-availability-sheet.tsx:39` usa `toISOString()` (UTC), que en Lima después de las 19:00 ya es el día siguiente: rechazaría o permitiría fechas equivocadas. Severidad: media.
- **[Hecho: regla de lint de fechas]** `src/pages/disponibilidad/_components/disponibilidad-content.tsx:85` (`handleDayClick`) y `disponibilidad-calendar.tsx:53`, `availability-calendar.tsx:34` (voluntarios), `volunteers-content.tsx:21-29,40-41` — se usa `date.toISOString().slice(0,10)` sobre fechas locales a medianoche: correcto solo en zonas UTC-; en zonas UTC+ el día se corre. Severidad: baja (la operación es en Perú); comprobar con TZ distinta.
- **[Hecho: `POST .../availability/batch`, todo o nada]** `src/pages/disponibilidad/_components/add-availability-sheet.tsx:205-220` y `use-disponibilidad.ts:48-55` — la creación masiva es secuencial sin transacción ni rollback: si falla el slot k, quedan k-1 creados y el usuario solo ve "Error al crear disponibilidad" sin saber cuántos. En la pestaña individual (`add-availability-sheet.tsx:185-191`) un fallo corta el bucle sin toast de error propio. Severidad: media.

-- Corregir esto, dedbe ser una transaccion.

- **[Hecho]** `src/pages/disponibilidad/_components/add-availability-sheet.tsx:59-63,241-247` — el esquema recurrente no valida que fin > inicio ni que `weeks` sea numérico; el botón queda deshabilitado solo porque no hay slots. Severidad: baja.
- **[Hecho: una sola forma (pestaña Recurrente con serie del servidor)]** `src/pages/disponibilidad/_components/add-availability-sheet.tsx` (pestaña "Recurrente") vs `recurring-availability-sheet.tsx` — dos implementaciones de recurrencia: la del sheet crea bloques sueltos sin `recurrenceId` (no se pueden quitar como serie) y la del servidor sí. Hay dos UX distintas ("Recurrente" botón vs pestaña) para la misma idea. Severidad: media (confusión de producto, deuda).

-- Corregir, la UX debe ser consistente.

- **[Hecho]** `src/pages/disponibilidad/_components/recurring-availability-sheet.tsx:49-69,124-138` — no invalida `["allSlots"]` como sí hacen los hooks; no valida que `startTime + hours` no cruce medianoche ni que `endDate` sea >= hoy (el input no tiene `min`). `hours` con campo vacío se convierte en 0 y solo deshabilita el botón. Severidad: baja.
- **[Hecho]** `src/pages/disponibilidad/_components/recurring-availability-sheet.tsx:17-25` y `add-availability-sheet.tsx:69-77` — la lista de días de la semana está duplicada. Severidad: baja.
- **[Descartado (sección 3)]** `src/pages/disponibilidad/_hooks/use-disponibilidad.ts:6-12` — el comentario afirma que el backend restringe a ADMIN y dará 403 a voluntarios; si el módulo ya funciona en producción, el aviso es falso; si no, la pantalla entera falla. Comprobar contra `fpc-backend/openapi`. Severidad: media (documentación o bug de permisos).
- **[Hecho]** `src/pages/disponibilidad/_components/disponibilidad-day-cell.tsx:37-101,124` — los chips AVAILABLE de días pasados siguen mostrando el botón de borrar (solo el clic del día usa `isPast`). Severidad: baja.
- **[Hecho]** `src/pages/disponibilidad/_components/disponibilidad-day-cell.tsx:92-101` — botón de borrar con `opacity-0 group-hover:opacity-100` y sin `aria-label`: inaccesible en táctil y teclado. Severidad: media (UX móvil).
- `src/pages/disponibilidad/_components/disponibilidad-content.tsx:55-63,186` — la cuenta "N bloques libres" por serie y el listado solo consideran bloques AVAILABLE; una serie con todos los bloques reservados desaparece del listado. Severidad: baja.
- **[Hecho]** `src/pages/voluntarios/_components/volunteers-content.tsx:112` (banner con `volunteers` sin filtrar) — el banner "Actas por vencer" incluye voluntarios inactivos. Severidad: baja/media (comprobar si es deseado).
- `src/pages/voluntarios/_components/volunteers-content.tsx:51` vs `usuarios` — AGENT ve el perfil pero no puede editar; el botón desaparece sin explicación. Severidad: baja (regla a documentar, no bug).
- **[Hecho]** `src/pages/voluntarios/_components/volunteers-content.tsx:21-29,45` — el calendario de la semana se calcula con `toISOString()` sobre fechas locales y el `useMemo(() => weekRange(), [])` queda fijo mientras la pestaña esté abierta. Severidad: baja.
- `src/pages/voluntarios/_components/volunteer-profile-dialog.tsx:31-37` — el perfil siempre consulta el mes en curso, aunque la pestaña calendario esté en otro mes; "Pacientes" y "Sesiones próximas" dicen "este mes" pero "Sesiones próximas" no filtra por fecha futura (incluye sesiones OVERDUE del mes). Severidad: baja.
- `src/pages/voluntarios/_components/volunteer-profile-dialog.tsx:93-107` — `FormModal` usa `userEditGroups()` (formulario de usuarios) con `role: "VOLUNTEER"`; si el voluntario no tiene correo, `values.email!.trim()` (línea 67) podría lanzar. Severidad: baja; comprobar.
- **[Hecho]** `src/pages/voluntarios/_components/volunteers-content.tsx:147` — `<DataTable isLoading={false}>` fijo: la tabla muestra "Ningún voluntario coincide" mientras carga. Severidad: baja.
- **[Decidido: se mantiene; la tarjeta muestra las citas de todo el programa]** `src/pages/agente-agenda/page.tsx:99-100` + `_components/agenda-summary.tsx:55-59` — la tarjeta "Psicooncología – citas próximas del programa" y el texto "para tus pacientes" usan `list({status:"SCHEDULED"})` sin filtro de agente ni de paciente; si el backend no filtra por rol, el agente ve todas las sesiones de la fundación. Severidad: media; comprobar el filtrado del backend.
- **[Hecho: la respuesta trae `patientFullName` y el resumen lo usa si el paciente no está entre los cargados]** `src/pages/agente-agenda/page.tsx:110` y `agenda-summary.tsx:65` — el resumen de sesiones resuelve el paciente solo desde los primeros 100 CARE; el resto aparece "Paciente desconocido" (el parche por id existe solo para recordatorios). Severidad: media.
- **[Hecho, ver Playwright]** `src/pages/agente-agenda/page.tsx:90-96` — `useQuery(["agent-reminders"])` pide `remindersApi.list()` sin filtros y filtra en cliente por agente y PENDING; coste y exposición de recordatorios de otros agentes. Severidad: baja/media.
- `src/pages/agente-agenda/page.tsx:271-274` — `overdueCount` y la etiqueta "vencida" cuentan eventos cuya hora ya pasó, no solo estados OVERDUE; en el resumen `isOverdue` marca "Vencida" un recordatorio de hoy a las 08:00 si ahora son las 09:00. Severidad: baja (decisión de producto).
- `src/pages/agente-agenda/_lib/agenda.ts:165-167` — `toIsoDateTime` crea la fecha en hora local del navegador; si el agente trabaja desde otra zona horaria cambia el instante. Severidad: baja.
- **[Hecho (D7)]** `src/pages/charlas/_components/talk-interests-content.tsx:35-40,68-75` — la query "everyone" (`limit: 1`) solo sirve para el total; con búsqueda activa y `limit: 100` no hay paginación: los resultados de más de 100 interesados no se pueden ver. Severidad: media.
- `src/pages/charlas/_components/talk-interests-content.tsx:68` — `SearchSelect` con `options` que incluyen `all` como valor sentinela; no es un `<Select>` de Base UI por lo que la regla de `items` no aplica. Sin hallazgo.
- `src/api/talk-interests.ts:17-37` — `listByPatient`, `create` y `remove` no tienen ningún consumidor en `src/` (solo `list`). Ver código muerto. Severidad: baja.
- **[Hecho]** `src/api/volunteers.ts:30` — el mensaje de error por defecto de `VolunteersApiError` ("No se pudo obtener la disponibilidad de psicooncología") se usa para todas las operaciones (crear/actualizar voluntario, borrar recurrencia). Severidad: baja.
- `src/api/volunteers.ts:62-65` — el `filter` descarta silenciosamente bloques con horas nulas; pueden quedar ocultos para el voluntario sin aviso. Severidad: baja.
- **[Hecho]** `src/lib/volunteer-commitment.ts:5-8,27` — `dateAtStartOfDay` toma solo `value.slice(0,10)` y lo interpreta como fecha local; correcto, pero `isCommitmentExpiring` usa `new Date()` implícito (no testeable) y considera "por vencer" a los ya vencidos sin límite inferior (un acta vencida hace años seguirá generando alerta). Severidad: baja.
- **[Hecho: `src/components/sepa-team-table.tsx`]** `src/pages/equipo-sepa/page.tsx:1` — la página importa un componente de `pages/voluntarios/_components` (acoplamiento entre pages); el endpoint `GET /foundations` debe permitir el rol VOLUNTEER. Severidad: baja; comprobar permiso en backend.
- `src/pages/agente-agenda` — la carpeta se llama como una ruta pero no tiene ruta propia; es la home del AGENT (`home/page.tsx:10`) y además exporta utilidades usadas por `pages/agenda`, `pages/pacientes` (`psychooncology-session-detail-dialog.tsx:9`) y `month-calendar`. Severidad: baja (confusión de navegación para quien lee el repo).

### administracion

- **[Hecho (D7)]** `api/users.ts:10` y `pages/usuarios/_hooks/use-users.ts:12` — el listado de usuarios pide `limit = 100` sin paginar ni avisar: con más de 100 usuarios quedan fuera de la tabla, de los contadores y de los filtros. Severidad media. Comprobar el máximo real del backend y el total.
- **[Hecho]** `pages/usuarios/_components/users-content.tsx:120` vs `users-columns.tsx:70` — la fila de un ADMIN no tiene menú, pero el clic en la fila abre el modal de edición (correo editable). Inconsistente con la regla de que los ADMIN no se gestionan desde la UI. Severidad baja.
- **[Hecho, ver Playwright]** `pages/usuarios/_components/users-content.tsx:49-64` y `user-form-modal.tsx:75-79` — si el perfil no se encuentra en `agents`/`foundations`/`volunteers` (p. ej. usuario inactivo si el backend filtra inactivos, o listas aún cargando), `profileMatch` es `null`, el formulario abre con nombre/teléfono vacíos y la validación de `submit` impide guardar aunque sólo se quiera cambiar el correo. Severidad media-baja. Comprobar si `GET /agents` y `GET /volunteers` devuelven inactivos.
- **[Hecho, ver Playwright]** `pages/usuarios/_components/user-form-modal.tsx:121-156` — la edición hace dos `PATCH` secuenciales (usuario y luego perfil) sin rollback; si el segundo falla, el correo ya cambió y el modal muestra error. Severidad baja.
- **[No aplica: el backend permite esas acciones a ADMIN, FOUNDATION y AGENT]** `pages/hospitales/_components/health-centers-content.tsx:35,55-64` — AGENT y FOUNDATION ven "Nuevo hospital", "Editar" y "Desactivar" sin condición de rol; si el backend los restringe a ADMIN el usuario sólo se entera por el error. Severidad baja. Comprobar permisos en `fpc-backend`.
- **[Hecho]** `lib/navigation.ts:90-110` vs `router.tsx:158-163` — la ruta `/hospitales` admite FOUNDATION pero el menú de FOUNDATION no la enlaza (sí el de ADMIN y AGENT). Severidad baja; puede ser intencional.
- `pages/hospitales/_lib/hospital-filters.ts:59` y `hospital-form-modal.tsx:48,56` — el filtro "Nivel de atención" usa `careLevel`, pero el formulario sólo envía `careCategory`; el nivel debe derivarse en el backend. Severidad baja. Comprobar que `careLevel` se calcula a partir de la categoría.
- **[Hecho]** `pages/hospitales/_utils/departments.ts:1-27` y `lib/peru-departments.ts:1-` — dos listas duplicadas de departamentos (una con código para el mapa, otra para formularios y filtros de hospitales y enrolamiento). Riesgo de divergencia. Severidad baja.
- **[Hecho]** `pages/catalogos/_components/merge-catalog-item-dialog.tsx:24,73` — `targetId` es estado del diálogo que sigue montado cuando `source` es `null`; no se reinicia al abrir otro ítem, así que "Se conserva" puede aparecer preseleccionado con el destino de la fusión anterior, en una acción irreversible. Severidad media. Comprobar abriendo dos fusiones seguidas.
- `pages/catalogos/_components/catalogs-content.tsx:103,124` y `api/catalogs.ts:94-98` — FOUNDATION ve todos los tipos de catálogo y "Nuevo ítem"/editar/desactivar, pero el error 403 sólo dice "Pide al administrador"; la UI no anticipa qué catálogos puede escribir. Severidad baja. Comprobar permisos de FOUNDATION en el backend.
- **[Hecho]** `pages/catalogos/_components/catalogs-content.tsx:36` — para catálogos sin padre se lanza igualmente la consulta de `entry_source` (activos) como valor de relleno. Costo menor. Severidad baja.
- **[Hecho]** `pages/catalogos/_components/edit-catalog-item-dialog.tsx:29,48` y `catalogs-content.tsx:36,52` — las opciones de padre sólo incluyen padres activos; un ítem cuyo padre está inactivo abre el select de padre sin etiqueta (valor sin opción). Severidad baja.
- **[Hecho]** `pages/catalogos/_components/edit-catalog-item-dialog.tsx:28` — un orden vacío se envía como `0` (al crear el valor vacío cae a 900, `create-catalog-item-dialog.tsx:81`); comportamiento distinto entre alta y edición. Severidad baja.
- **[Hecho]** `pages/dashboard/page.tsx:233-246` — el bloque "Perfil de programa" sólo se renderiza si llegan las cuatro consultas (productividad, adherencia, abandono, gestión) pero sólo se muestra error para `management`; si fallan las otras tres el bloque desaparece sin mensaje. Severidad media.
- **[Hecho]** `pages/dashboard/page.tsx:117-121` — los KPIs "Pacientes en vista" y "Enrolados antes" muestran `0` mientras carga la demografía (valor por defecto `?? 0`), indistinguible de un cero real. Severidad baja.
- `pages/dashboard/_lib/dashboard-filters.ts:88-116` — con rango personalizado, `indicatorQuery` omite `period/year/month` pero `summaryQuery` los sigue enviando junto con `from/to`; si el backend prioriza distinto, KPIs y tendencia podrían no coincidir con los indicadores. Severidad baja. Comprobar la precedencia en `GET /dashboard`.
- **[Hecho]** `pages/dashboard/page.tsx:35-50,233` — cuando hay filtro de departamento, el error de demografía del bloque de perfil no se muestra (sólo se evalúa `mapDemographics.isError`, que pasa a ser la consulta del mapa). Severidad baja.
- **[Hecho]** `api/knowledge.ts:132-135` — `openKnowledgeDocument` agrega `#page=N` pero también fuerza `anchor.download`, así que el archivo se descarga y la página citada nunca se abre (lo usa `components/assistant/assistant-citations.tsx:51`). Severidad baja. Comprobar con una cita que traiga página.
- **[Hecho]** `pages/biblioteca/page.tsx:104-108` — tras eliminar el último documento de la página se retrocede, pero al retirar o filtrar una página que queda vacía no se ajusta el `offset`. Severidad baja.
- **[Hecho]** `pages/tickets/_components/ticket-detail-modal.tsx:169` — Ctrl/Cmd+Enter llama `send()` sin comprobar `addMessage.isPending`, permitiendo envíos duplicados. Severidad baja.
- `pages/tickets/_components/create-ticket-modal.tsx:63` — "Cancelar" cierra sin limpiar tipo, texto ni imágenes (sólo se limpian tras enviar, `:40-43`); al reabrir reaparece el borrador. Puede ser deseado. Severidad baja.
- **[Hecho]** `api/support-tickets.ts:60-70,93-99` — `update` y `markSeen` descartan el error y el status; el mensaje del usuario siempre es genérico. Severidad baja.
- **[Hecho]** `pages/callcenter/page.tsx:71,86-90` — tras una reasignación exitosa se limpia la selección pero se conserva el agente destino; no se impide reasignar al mismo agente de origen. Severidad baja.
- `pages/callcenter/page.tsx:182` — la tarjeta de call center muestra la lista de prospectos (`ProspectList pending="all"`) importada de otra página; dependencia cruzada entre páginas. Severidad baja.
