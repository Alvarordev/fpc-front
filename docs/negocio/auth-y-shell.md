# Auth y shell

Este módulo controla quién entra al CRM y qué ve cada rol. Incluye el inicio de sesión, la recuperación de contraseña, el ciclo de sesión con renovación del token, el router con sus guards, el layout (sidebar y topbar), el asistente de IA y el botón de soporte.

## Pantallas

| Ruta | Roles | Para qué |
| --- | --- | --- |
| `/login` | Sólo sin sesión (`GuestGuard`) | Correo y contraseña. Con sesión redirige a `/`. |
| `/recuperar-contrasena` | Sólo sin sesión (`GuestGuard`) | Pide el correo y solicita el enlace de restablecimiento. |
| `/restablecer-contrasena?token=` | Cualquiera, sin guard | Verifica el token y fija la nueva contraseña. |
| `/` | Todos los autenticados | ADMIN y FOUNDATION: `DashboardPage`. AGENT: `AgentAgendaPage`. VOLUNTEER: redirige a `/agenda`. |
| `*` (cualquier otra URL) | Cualquiera, sin guard | `NotFoundPage`: "No encontramos esta página" con botón "Volver al inicio" hacia `/`. |
| Layout de las rutas autenticadas | Autenticados (`AuthGuard`) | `DashboardLayout`: sidebar, topbar, panel del asistente y `Outlet`. |

### Matriz rol → pantallas

Las rutas salen de `src/router.tsx` · `router`. Qué roles entran a cada área sale de un único mapa, `src/lib/permissions.ts` · `ACCESS`: lo usan `RoleGuard`, el botón "Enrolamiento", el de soporte, el asistente y la home. El menú sale de `src/lib/navigation.ts` · `navConfig`, y `navigation.test.ts` comprueba que cada ítem apunte a un área permitida para ese rol.

```mermaid
flowchart LR
  ADMIN([ADMIN])
  FOUNDATION([FOUNDATION])
  AGENT([AGENT])
  VOLUNTEER([VOLUNTEER])

  ADMIN --> A1["Dashboard (/)"]
  ADMIN --> A2["Pacientes, Prospectos, Voluntarios"]
  ADMIN --> A3["Usuarios, Carga histórica, Biblioteca"]
  ADMIN --> A4["Call center, Alertas, Citas, Charlas"]
  ADMIN --> A5["Hospitales, Catálogos, Tickets"]
  ADMIN --> A6["Enrolamiento"]

  FOUNDATION --> F1["Dashboard (/)"]
  FOUNDATION --> F2["Pacientes, Prospectos, Voluntarios"]
  FOUNDATION --> F3["Biblioteca, Call center"]
  FOUNDATION --> F4["Alertas, Catálogos, Charlas, Hospitales"]
  FOUNDATION --> F5["Mis tickets"]
  FOUNDATION -.->|"ruta sin menú"| F6["Hospitales"]

  AGENT --> G1["Mi agenda (/)"]
  AGENT --> G2["Pacientes, Prospectos, Voluntarios"]
  AGENT --> G3["Alertas, Citas, Charlas"]
  AGENT --> G4["Hospitales, Catálogos, Mis tickets"]
  AGENT --> G5["Enrolamiento"]

  VOLUNTEER --> V1["Mi Agenda (/agenda)"]
  VOLUNTEER --> V2["Mis Pacientes"]
  VOLUNTEER --> V3["Disponibilidad"]
  VOLUNTEER --> V4["Equipo SEPA"]
```

Detalle por ruta. "Guard" es lo que declara el router.

| Ruta | Guard | ADMIN | AGENT | VOLUNTEER | FOUNDATION |
| --- | --- | --- | --- | --- | --- |
| `/` | `AuthGuard` | Dashboard | Mi agenda | redirige a `/agenda` | Dashboard |
| `/pacientes`, `/pacientes/:id`, seguimientos | Sin `RoleGuard` | sí | sí | sí ("Mis Pacientes") | sí |
| `/prospectos/:id?` | ADMIN, AGENT, FOUNDATION | sí | sí | no | sí |
| `/voluntarios` | ADMIN, AGENT, FOUNDATION | sí | sí | no | sí |
| `/alertas` | ADMIN, AGENT, FOUNDATION | sí | sí | no | sí |
| `/citas` | ADMIN, AGENT | sí | sí | no | no |
| `/charlas` | ADMIN, AGENT, FOUNDATION | sí | sí | no | sí |
| `/hospitales` | ADMIN, AGENT, FOUNDATION | sí | sí | no | sí |
| `/catalogos` | ADMIN, FOUNDATION, AGENT | sí | sí | no | sí |
| `/tickets` | ADMIN, AGENT, FOUNDATION | "Tickets" | "Mis tickets" | no | "Mis tickets" |
| `/callcenter` | ADMIN, FOUNDATION | sí | no | no | sí |
| `/biblioteca` | ADMIN, FOUNDATION | sí | no | no | sí |
| `/usuarios` | ADMIN | sí | no | no | no |
| `/carga-historica`, `/nuevo`, `/pacientes/:id` | ADMIN | sí (menú sólo la primera) | no | no | no |
| `/enrolamiento` | ADMIN, AGENT | botón del sidebar | botón del sidebar | no | no |
| `/agenda`, `/disponibilidad`, `/equipo-sepa` | VOLUNTEER | no | no | sí | no |

## Flujos

### Inicio de sesión
1. `GuestGuard` muestra el formulario sólo si no hay usuario. (`src/components/auth-guard.tsx` · `GuestGuard`)
2. Valida con zod: correo válido y contraseña no vacía. (`src/pages/login/_components/login-form.tsx` · `loginSchema`)
3. `useLogin` llama a `login` del store, que usa `authApi.login`. (`src/pages/login/_hooks/use-login.ts` · `useLogin`, `src/store/auth-store.ts` · `login`)
4. El backend deja el token de acceso en una cookie httpOnly. `authApi.login` guarda en memoria el usuario, el rol y el vencimiento, y devuelve el usuario. (`src/api/auth.ts` · `authApi`, `src/lib/auth-session.ts` · `startSession`)
5. Errores: 401 "Correo o contraseña incorrectos."; 429 "Demasiados intentos. Espera un momento y vuelve a probar."; otro error, mensaje genérico de autenticación. (`src/api/auth.ts` · `AuthApiError`)
6. Al éxito, `GuestGuard` lleva a la ruta de origen (`location.state.from`) si es interna; si no, a `/`. (`auth-guard.tsx` · `redirectAfterLogin`)

### Ciclo de sesión

```mermaid
sequenceDiagram
  actor U as Usuario
  participant F as Front
  participant API as Backend

  U->>F: Envía correo y contraseña
  F->>API: POST /auth/login
  API-->>F: user + accessTokenExpiresAt (access y refresh en cookies httpOnly)
  F->>F: Guarda usuario y vencimiento en memoria

  U->>F: Navega o consulta datos
  F->>API: Petición con credentials include (cookie de acceso)
  API-->>F: 401
  F->>API: POST /auth/refresh (cookie)
  alt Renovación correcta
    API-->>F: Cookies nuevas + user + vencimiento
    F->>F: Si cambia el usuario o el rol, recarga GET /users/me
    F->>API: Reintenta una vez con X-Auth-Retry
    API-->>F: Respuesta
  else Falla la renovación o el reintento vuelve a dar 401
    F->>F: expireAuthSession: clearSession
    F-->>U: Redirige a /login
  end

  U->>F: Cerrar sesión
  F->>API: POST /auth/logout
  API-->>F: Responda o no el servidor
  F->>F: clearSession: borra la sesión en memoria, vacía caché, user null
  F-->>U: Navega a /login
```

### Restauración de sesión (recarga de página)
1. `App` ejecuta `restoreSession` al montar. El estado inicial es `isLoading: true` y `user: null`. (`src/App.tsx` · `App`, `src/store/auth-store.ts` · `useAuthStore`)
2. Sin usuario, renueva la sesión por cookie y pide el perfil. Con usuario, sólo renueva. (`src/api/auth.ts` · `authApi.restoreSession`, `src/lib/auth-session.ts` · `refreshSession`)
3. Si falla, `clearSession` deja `user: null` y `AuthGuard` redirige a `/login` guardando el origen en `state.from`. (`auth-guard.tsx` · `AuthGuard`)
4. Las llamadas concurrentes comparten una sola promesa. (`auth-store.ts` · `restoreSessionPromise`, `auth-session.ts` · `refreshPromise`)
5. `AuthGuard` vuelve a restaurar cuando no hay usuario o la sesión venció según `accessTokenExpiresAt`. Mientras no hay usuario y carga, no pinta nada. (`auth-guard.tsx` · `AuthGuard`, `auth-session.ts` · `isSessionExpired`)

### Renovación y reintento ante 401
1. Cada petición va con `credentials: "include"`: el navegador manda la cookie de acceso. El front no ve ni guarda el token. `apiFetch` hace lo mismo fuera de openapi. `fetch` recibe una copia de la petición para que el reintento conserve el cuerpo. (`src/api/client.ts` · `api`, `apiFetch`)
2. Ante 401 actúa `recoverFromUnauthorized`:
   - Rutas `/auth/*` no se reintentan. (`client.ts` · `isAuthPath`)
   - Si la petición ya lleva `X-Auth-Retry`, expira la sesión. (`client.ts` · `AUTH_RETRY_HEADER`)
   - Renueva con `POST /auth/refresh`; las renovaciones simultáneas comparten una promesa.
   - Si la renovación falla, `expireAuthSession`.
   - Reintenta una sola vez; si vuelve 401, `expireAuthSession`.
3. `expireAuthSession` borra el token y llama a `clearSession`. (`auth-session.ts` · `expireAuthSession`, `auth-store.ts` · `registerAuthExpiredHandler`)
4. Tras renovar, si `sub` o `role` del JWT difieren del usuario en memoria, recarga `GET /users/me`. (`auth-store.ts` · `registerTokenRefreshedHandler`, `auth-session.ts` · `registerTokenRefreshedHandler`)

### Cierre de sesión
1. "Cerrar sesión" en el menú del usuario llama a `logout` y navega a `/login`. (`src/components/nav-user.tsx` · `NavUser`)
2. `logout` intenta `POST /auth/logout` y, falle o no, ejecuta `clearSession`. (`auth-store.ts` · `logout`, `src/api/auth.ts` · `authApi.logout`)
3. `clearSession` borra el token, vacía la caché de TanStack Query y deja `user: null`. (`auth-store.ts` · `clearSession`, `src/lib/query-client.ts` · `queryClient`)

### Recuperación de contraseña
1. El usuario escribe su correo en `/recuperar-contrasena`. Zod recorta y valida el formato. (`src/pages/recuperar-contrasena/page.tsx` · `ForgotPasswordPage`)
2. `authApi.requestPasswordReset` envía la solicitud. Al éxito muestra "Revisa tu correo" sin revelar si la cuenta existe, con aviso de vencimiento en 1 hora. (`src/api/auth.ts` · `authApi.requestPasswordReset`)
3. "Pedir otro enlace" vuelve al formulario.

### Restablecimiento de contraseña
1. El enlace abre `/restablecer-contrasena?token=...`. La ruta no tiene guard. (`src/router.tsx` · `router`)
2. Verifica el token una vez, sólo si existe. (`src/pages/restablecer-contrasena/page.tsx` · `ResetPasswordPage`, `authApi.verifyPasswordReset`)
3. Sin token o con verificación fallida muestra "El enlace ya no sirve" con botón hacia `/recuperar-contrasena`. (`BackToLogin` se reutiliza entre las dos páginas.)
4. El formulario pide contraseña de 8 a 128 caracteres y una confirmación idéntica.
5. Al éxito ejecuta `clearSession` y muestra "Contraseña actualizada" con enlace a `/login`. (`authApi.resetPassword`)

### Asistente de IA ("Consultar IA")
1. `AssistantWorkspace` envuelve el layout y sólo se activa para ADMIN, FOUNDATION y AGENT. El disparador está en la topbar. (`src/components/assistant/assistant-workspace.tsx` · `AssistantWorkspace`, `src/components/app-topbar.tsx` · `AssistantTrigger`)
2. ADMIN y FOUNDATION eligen entre "Datos del CRM" (`DATA`, por defecto) y "Documentos" (`DOCUMENTS`). AGENT sólo tiene `DOCUMENTS`. (`assistant-workspace.tsx` · `documentsOnly`, `src/api/assistant.ts` · `AssistantMode`)
3. Cada modo y usuario tiene su hilo, con clave `["assistant", userId, mode]`. El historial se carga sólo en la vista de historial con el panel abierto. (`src/components/assistant/use-assistant.ts` · `useAssistant`)
4. No se envía vacío, ni de más de 2000 caracteres, ni dos veces a la vez. (`use-assistant.ts` · `useAssistant`)
5. La respuesta muestra fuentes, citas `#source-N` y tablas. Enlaza a `/pacientes/:id` sólo los pacientes que la API devuelve en `message.patients`. Se deshabilitan imágenes y HTML. (`assistant-markdown.tsx` · `AssistantMarkdown`, `assistant-message.tsx` · `AssistantMessage`)
6. En modo documentos consulta el estado de la biblioteca. Si no hay documentos publicados, avisa y, salvo para AGENT, enlaza a `/biblioteca`. (`assistant-panel.tsx` · `AssistantPanel`, `src/api/knowledge.ts` · `knowledgeApi`)
7. Al cambiar de usuario o rol el componente se re-monta y los callbacks ignoran respuestas de otro usuario. (`assistant-workspace.tsx` · `key`, `use-assistant.ts` · `useAssistant`)

### Botón "Reportar" (soporte)
1. Visible sólo para ADMIN, FOUNDATION y AGENT. (`src/components/support-button.tsx` · `SupportButton`, `canReport`)
2. Marca un punto rojo si algún ticket tiene novedades y abre `CreateTicketModal`. (`src/pages/tickets/_hooks/use-support-tickets.ts` · `useSupportTickets`)

## Reglas de negocio

- Sólo hay sesión si existe un usuario cargado. Sin usuario, `AuthGuard` y `RoleGuard` mandan a `/login`. (`auth-guard.tsx` · `AuthGuard`, `src/components/role-guard.tsx` · `RoleGuard`)
- Un usuario con sesión no ve `/login` ni `/recuperar-contrasena`: va a `/`. (`auth-guard.tsx` · `GuestGuard`)
- Tras iniciar sesión se vuelve a la ruta que se intentó abrir si es interna. Rutas externas, `//...` y `/login` caen en `/`. (`auth-guard.tsx` · `redirectAfterLogin`)
- `/restablecer-contrasena` abre con o sin sesión para que el enlace del correo siempre funcione. (`router.tsx` · `router`)
- Una URL desconocida muestra la página 404 con un botón hacia `/`, con o sin sesión. (`src/pages/no-encontrada/page.tsx` · `NotFoundPage`, `router.tsx` · `router`)
- Cerrar sesión, expirarla o restablecer la contraseña vacía la caché de consultas. Otra cuenta en la misma pestaña no ve datos de la anterior. (`auth-store.ts` · `clearSession`)
- Cerrar sesión limpia el estado local aunque el servidor no responda. (`auth-store.ts` · `logout`)
- El token de acceso vive sólo en una cookie httpOnly del backend; el JavaScript del front no puede leerlo. En memoria quedan el usuario, el rol y el vencimiento. Al cargar se borra el `fpc-access-token` que dejaron versiones anteriores en `localStorage`. (`auth-session.ts` · `startSession`, `src/lib/constants.ts` · `LEGACY_ACCESS_TOKEN_KEY`)
- La sesión está vencida cuando pasa `accessTokenExpiresAt` o no hay sesión en memoria. (`auth-session.ts` · `isSessionExpired`)
- El backend rechaza con 403 las escrituras autenticadas por cookie cuyo `Origin` no está en `CORS_ORIGIN` (defensa CSRF). (`fpc-backend` · `cookieOriginGuard`)
- Un 401 se reintenta una sola vez tras renovar. Si falla de nuevo, se cierra la sesión local. (`client.ts` · `recoverFromUnauthorized`)
- Los endpoints `/auth/*` nunca disparan renovación ni reintento. (`client.ts` · `isAuthPath`)
- Si cambia el rol o la cuenta del JWT renovado, se recarga el perfil. El rol viaja en el JWT; sin esto el front mostraría pantallas que el backend rechaza con 403. Además, la cookie de renovación se comparte entre pestañas, así que un login en otra pestaña cambia esta sesión. (`auth-store.ts` · `registerTokenRefreshedHandler`)
- `login` no activa `isLoading`. Si lo hiciera, `GuestGuard` desmontaría el formulario y se perdería el mensaje de error. (`auth-store.ts` · `login`)
- Contraseña nueva: de 8 a 128 caracteres y igual a la confirmación. (`restablecer-contrasena/page.tsx` · `ResetPasswordPage`)
- El enlace de restablecimiento vence en 1 hora y es de un solo uso. Restablecer cierra las sesiones en otros dispositivos y la de este navegador. (`recuperar-contrasena/page.tsx` · `ForgotPasswordPage`)
- La solicitud de recuperación no revela si el correo existe. (`recuperar-contrasena/page.tsx` · `ForgotPasswordPage`)
- El login valida formato de correo y contraseña no vacía, sin largo mínimo. (`login-form.tsx` · `loginSchema`)
- Un rol sin permiso para una ruta va a `/agenda` si es VOLUNTEER y a `/` en los demás casos. (`role-guard.tsx` · `RoleGuard`, `permissions.ts` · `homePathFor`)
- Las rutas de pacientes no llevan `RoleGuard`: las abren los cuatro roles. (`router.tsx` · `router`)
- El botón rojo "Enrolamiento" del sidebar sólo aparece para ADMIN y AGENT, igual que la ruta. (`src/components/app-sidebar.tsx` · `AppSidebar`)
- El sidebar usa el menú del rol, y el de AGENT mientras el usuario no existe. (`app-sidebar.tsx` · `AppSidebar`, `src/lib/navigation.ts` · `navConfig`)
- "Pacientes" queda activo en `/pacientes/*`. El resto de ítems, sólo con ruta exacta. (`src/components/nav-main.tsx` · `isItemActive`)
- Etiquetas de rol: Administrador, Fundación, Agente, Voluntario. Las iniciales del avatar salen del correo, separado por `.`, `_` o `-` (máximo 2). (`nav-user.tsx` · `roleLabels`)
- Topbar: en `/pacientes/:id` muestra "<nombre del menú> > nombre [> Seguimiento]" ("Mis Pacientes" para VOLUNTEER). Si el paciente no se puede cargar, muestra "Paciente" en lugar de quedarse en "…". En `/` usa el nombre del menú del rol ("Mi agenda" para AGENT, "Dashboard" para ADMIN y FOUNDATION); en otras rutas, el título del primer segmento, y nada si la ruta no tiene título. (`app-topbar.tsx` · `AppTopbar`, `navigation.ts` · `pageTitle`)
- El asistente existe sólo para ADMIN, FOUNDATION y AGENT. AGENT sólo consulta documentos. (`assistant-workspace.tsx` · `AssistantWorkspace`)
- Una conversación nueva se titula con los primeros 200 caracteres de la pregunta. (`use-assistant.ts` · `useAssistant`)
- Con límite de consultas (429) se muestra "Has alcanzado el límite de consultas. Espera un minuto antes de volver a enviar." (`src/api/assistant.ts` · `assistantApi`)
- Si el envío falla se invalida el hilo, porque la API pudo guardar la pregunta igualmente. (`use-assistant.ts` · `useAssistant`)
- Sólo se navega a fichas de pacientes que la API identifica. Los demás enlaces del markdown no son enlaces. (`assistant-markdown.tsx` · `AssistantMarkdown`)
- "Reportar" aparece para ADMIN, FOUNDATION y AGENT. (`support-button.tsx` · `canReport`)
- Zod y los formularios nativos muestran mensajes en español. (`src/main.tsx`, `src/lib/spanish-form-validity.ts` · `installSpanishFormValidity`)
- Los flags `VITE_*` se fijan en el build. `legacy` es la UI de carga histórica que usa el equipo hoy. (`src/lib/feature-flags.ts` · `isLegacyHistoricalUi`)
- El fondo del layout viene del sistema de diseño (`src/components/ds/README.md`). El contenido tiene ancho máximo `max-w-7xl`; con el asistente abierto en pantallas anchas se reserva espacio a la derecha. (`src/components/dashboard-layout.tsx` · `DashboardLayout`)

## Datos y estado

- Store `useAuthStore` (`src/store/auth-store.ts`): `user`, `isLoading` (inicia en `true`) y acciones `login`, `restoreSession`, `logout`, `clearSession`, `setUser`.
- Estado de módulo: `session` (usuario, rol, vencimiento), `refreshPromise` y los handlers de expiración y renovación (`src/lib/auth-session.ts`); `restoreSessionPromise` y `syncingUser` (`auth-store.ts`).
- `QueryClient` único con `staleTime` de 60 s. Lo usan `QueryProvider` y `clearSession`. (`src/lib/query-client.ts` · `queryClient`, `src/providers/query-provider.tsx` · `QueryProvider`)
- Cookies httpOnly del backend: `access_token` (ruta `/`) y `refresh_token` (ruta `/auth`). Nada de la sesión va a `localStorage`.
- Endpoints de auth: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /users/me`, `POST /auth/forgot-password`, `POST /auth/reset-password/verify`, `POST /auth/reset-password`. (`src/api/auth.ts` · `authApi`)
- Endpoints del asistente: `POST /assistant/messages`, `GET /assistant/conversations?mode=`, `GET` y `DELETE /assistant/conversations/{id}`. (`src/api/assistant.ts` · `assistantApi`)
- Query keys: `["password-reset", token]`, `["assistant", userId, mode, "conversations"]`, `["assistant", userId, mode, "conversation", id]`, `["knowledge", "status"]`, `["patients", patientId]` (migas de la topbar).
- Variables de entorno:
  - `VITE_API_URL`: URL base del backend. Vacío o `/` equivale a mismo origen. Se fija en el build. (`src/lib/constants.ts` · `API_URL`)
  - `VITE_API_PROXY_TARGET`: sólo `pnpm dev`; destino del proxy de Vite. Si falta usa `VITE_API_URL`. El proxy cubre todos los prefijos de la API, que lee de `src/api/schema.d.ts`; con `VITE_API_URL` vacío el front y la API comparten origen. (`vite.config.ts` · `apiPathPrefixes`)
  - `VITE_HISTORICAL_UI`: `"new"` activa la UI nueva de carga histórica; cualquier otro valor usa `src/legacy/`. Se evalúa una vez al cargar. (`src/lib/feature-flags.ts` · `isLegacyHistoricalUi`)
- Proveedores en `App`: `QueryProvider`, `AppCatalogProvider`, `RouterProvider` y `Toaster` de sonner. (`src/App.tsx` · `App`)

## Dónde tocar

| Quiero cambiar… | Archivo |
| --- | --- |
| Qué rol entra a una ruta | `src/router.tsx` · `router` |
| Ítems del menú por rol | `src/lib/navigation.ts` · `navConfig` |
| Títulos de la topbar | `src/lib/navigation.ts` · `pathTitles`, `pageTitle` |
| Roles por área (rutas, menú, botones globales) | `src/lib/permissions.ts` · `ACCESS`, `canAccess` |
| Botón "Enrolamiento" del sidebar | `src/components/app-sidebar.tsx` · `AppSidebar` |
| Qué ve cada rol en `/` | `src/pages/home/page.tsx` · `HomePage` |
| Redirección tras login | `src/components/auth-guard.tsx` · `redirectAfterLogin` |
| Mensajes de error de login | `src/api/auth.ts` · `AuthApiError` |
| Renovación y reintento ante 401 | `src/api/client.ts` · `recoverFromUnauthorized` |
| Token, expiración y claves de sesión | `src/lib/auth-session.ts`, `src/lib/constants.ts` · `ACCESS_TOKEN_KEY` |
| Limpieza al cerrar sesión | `src/store/auth-store.ts` · `clearSession` |
| Redirección de rol sin permiso | `src/components/role-guard.tsx` · `RoleGuard` |
| Modos y roles del asistente | `src/components/assistant/assistant-workspace.tsx` |
| Límite y envío de consultas al asistente | `src/components/assistant/use-assistant.ts` · `useAssistant` |
| Quién ve "Reportar" | `src/components/support-button.tsx` · `canReport` |
| Reglas de contraseña nueva | `src/pages/restablecer-contrasena/page.tsx` |
| Flags de compilación | `src/lib/feature-flags.ts` |
