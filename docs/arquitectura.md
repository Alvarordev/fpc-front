# Arquitectura del frontend

SPA en React 19 + Vite + TypeScript. No tiene servidor propio: el build es
estático y se sirve con nginx. Todo dato de negocio viene del backend NestJS
(`fpc-backend`) por HTTP.

## Capas

```mermaid
flowchart TD
    subgraph Pantallas["src/pages/&lt;ruta&gt;/"]
        P[page.tsx] --> C[_components/]
        P --> H[_hooks/]
        C --> L[_lib/ · _utils/]
        C --> S[_store/ zustand]
    end
    subgraph Compartido
        DS[src/components/ds · design system Síntesis]
        UI[src/components/ui · primitivas shadcn / Base UI]
        SC[src/components · piezas de dominio compartidas]
        LIB[src/lib · etiquetas, reglas y helpers puros]
        HK[src/hooks · useCatalog, perfil de voluntario]
    end
    subgraph Datos
        API[src/api/&lt;recurso&gt;.ts]
        CL[src/api/client.ts · openapi-fetch + reintento 401]
        SCH[src/api/schema.d.ts · generado]
    end
    AUTH[src/store/auth-store.ts + src/lib/auth-session.ts]

    C --> DS & UI & SC & LIB
    H --> RQ[TanStack Query] --> API
    API --> CL --> BE[(fpc-backend)]
    API -. tipos .-> SCH
    CL --> AUTH
```

| Capa | Dónde | Regla |
| --- | --- | --- |
| Rutas y guards | `src/router.tsx`, `src/components/{auth-guard,role-guard}.tsx` | Cada ruta declara sus roles con `RoleGuard`. El menú por rol está aparte, en `src/lib/navigation.ts`: si se agrega una ruta hay que tocar los dos. |
| Pantalla | `src/pages/<ruta>/page.tsx` | El nombre de la carpeta es la URL, en español. `[id]` es un parámetro. |
| Privado de la pantalla | `_components/`, `_hooks/`, `_lib/`, `_utils/`, `_store/` | El prefijo `_` indica que sólo lo usa esa ruta. Si otra pantalla lo necesita, se sube a `src/components`, `src/lib` o `src/hooks`. |
| Design system | `src/components/ds/` | Componentes de la UI nueva ("Síntesis"). Tokens y catálogo en `src/components/ds/README.md`. Una pantalla migrada lleva `font-ds` en su raíz. |
| Primitivas | `src/components/ui/` | shadcn sobre `@base-ui/react`. Se tratan como vendorizadas. |
| Acceso a datos | `src/api/<recurso>.ts` | Un objeto `<recurso>Api` con funciones que llaman a `api` (openapi-fetch) y transforman el error con `readApiErrorMessage`/`apiErrorFromBody`. Los tipos salen de `schema.d.ts`. |
| Estado de servidor | TanStack Query | `staleTime` global de 60 s (`src/providers/query-provider.tsx`). Catálogos: 5 min (`src/hooks/use-catalog.ts`). |
| Estado de cliente | zustand | `auth-store` (sesión), `enrollment-store` (wizard de enrolamiento), `follow-up-draft-store` (borradores de un seguimiento). |

## Contrato con el backend

- `src/api/schema.d.ts` se genera con `pnpm api:generate` desde
  `../fpc-backend/openapi/openapi.json` (se puede cambiar con
  `BACKEND_OPENAPI`). No se edita a mano ni se copia el spec de otra rama.
- Si el front necesita un campo que el backend no expone, primero se agrega en
  el backend, se regenera el spec allí y luego aquí, en el mismo cambio.
- Los mensajes de error del backend se traducen a español legible en
  `src/api/api-error.ts`, `src/lib/validation-api-error.ts` y
  `src/lib/catalog-api-error.ts`.

## Sesión

```mermaid
sequenceDiagram
    participant UI
    participant Client as api (client.ts)
    participant Session as auth-session.ts
    participant BE as Backend
    UI->>Client: petición
    Client->>BE: Authorization: Bearer <access token>
    BE-->>Client: 401
    Client->>Session: refreshAccessToken()
    Session->>BE: POST /auth/refresh (cookie)
    BE-->>Session: token nuevo
    Client->>BE: reintento con X-Auth-Retry: 1
    alt vuelve 401 o falla el refresh
        Client->>Session: expireAuthSession()
        Session-->>UI: clearSession() → AuthGuard → /login
    end
```

- El access token vive en memoria y en `localStorage` (`fpc-access-token`); el
  refresh token es una cookie del backend.
- Los refresh concurrentes comparten una sola promesa.
- Tras cada refresh, si el `sub` o el `role` del JWT cambió (otra pestaña, o un
  admin cambió el rol), se recarga `GET /users/me` para que los guards
  reaccionen.
- Las rutas `/auth/*` nunca disparan refresh ni reintento.

## Catálogos

Las listas configurables (diagnósticos, especialidades, barreras de acceso,
etc.) vienen de `GET /catalogs?kind=`. `useCatalog(kind)` las cachea y
`catalogLabel` resuelve un código a su etiqueta, incluidos los alias de códigos
migrados. `AppCatalogSource` (`src/components/app-catalog-source.tsx`) los
expone a los formularios del design system y permite dar de alta una opción
nueva desde el propio formulario en los catálogos abiertos
(`OPEN_CATALOG_KINDS`).

## Flags de compilación

| Variable | Uso |
| --- | --- |
| `VITE_API_URL` | URL del backend. Se fija en el build (`Dockerfile`, workflows). Vacío o `/` = mismo origen. |
| `VITE_API_PROXY_TARGET` | Sólo `pnpm dev`: destino del proxy de Vite. |
| `VITE_HISTORICAL_UI` | `legacy` (por defecto, el que usa el equipo hoy) monta la carga histórica de `src/legacy/`; `new` monta la del design system. Al pasar a `new` se borran `src/legacy/`, el flag y `src/pages/carga-historica/_lib/historical-ui.ts`. |

`import.meta.env.DEV` monta además `/lab/paciente` y `/lab/seguimiento`
(`src/pages/design-lab/`), laboratorio de diseño con datos mock, sin sesión.

## Guardas de legado

`scripts/check-legacy-refs.mjs` (parte de `pnpm lint`) falla si el código
vuelve a usar la integración retirada con el backend anterior: el namespace REST
`/api/*`, `contactsApi`, `@/lib/api` o el concepto `Contact`/`contactId`, que
fue reemplazado por los seguimientos (`FollowUp`, `followUpId`).

## Calidad

| Comando | Qué valida |
| --- | --- |
| `pnpm lint` | ESLint (incluye la regla local `no-comments`) + guardas de legado |
| `npx tsc -b` | Tipos |
| `pnpm test:run` | Vitest (unitarios junto al código, `*.test.ts(x)`) |
| `pnpm build` | Tipos + bundle de producción |

El hook `pre-commit` de husky corre `vitest run`.

### Sin comentarios

El código no lleva comentarios; lo impone `eslint-rules/no-comments.js`. Sólo se
permiten directivas: `eslint-disable*`, `@ts-expect-error <motivo>` y
`@vitest-environment`. El porqué de una decisión va en el nombre (variable,
función, constante), en un test o en `docs/`.

## Despliegue

GitHub Actions construye la imagen nginx y la publica en GHCR; Dokploy la
descarga y la ejecuta. Detalle en [`docs/DEPLOY.md`](DEPLOY.md).
