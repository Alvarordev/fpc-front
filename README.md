# FPC · Frontend del CRM

CRM de la **Fundación Peruana de Cáncer** para el programa de navegación de
pacientes oncológicos (SEPA). Agentes, voluntarios y el equipo de la fundación
enrolan pacientes, hacen su seguimiento telefónico, gestionan alertas, citas y
sesiones de psicooncología, y miden el programa en un dashboard.

Este repositorio es sólo el frontend: una SPA en React que consume la API de
[`fpc-backend`](../fpc-backend) (NestJS).

| | |
| --- | --- |
| Stack | React 19, Vite, TypeScript, Tailwind 4, Base UI/shadcn, TanStack Query, zustand, react-hook-form + zod |
| Contrato con el backend | `openapi-fetch` con tipos generados del OpenAPI del backend |
| Despliegue | Imagen nginx en GHCR, ejecutada por Dokploy ([docs/DEPLOY.md](docs/DEPLOY.md)) |

## Roles y pantallas

Cuatro roles. Qué roles entran a cada pantalla está en un único mapa
(`src/lib/permissions.ts`); cada rol tiene además su menú (`src/lib/navigation.ts`).

```mermaid
flowchart LR
    ADMIN([ADMIN])
    FOUNDATION([FOUNDATION])
    AGENT([AGENT])
    VOLUNTEER([VOLUNTEER])

    subgraph Gestion[Gestión de pacientes]
        PAC[/pacientes · ficha · seguimientos/]
        PRO[/prospectos/]
        ENR[/enrolamiento/]
        ALE[/alertas/]
        CIT[/citas/]
    end
    subgraph Programa[Programa y operación]
        DASH[/ Dashboard/]
        AGAG[/ Mi agenda del agente/]
        VOL[/voluntarios/]
        CHA[/charlas/]
        HOS[/hospitales/]
        CAT[/catalogos/]
        TIC[/tickets/]
        CC[/callcenter/]
        BIB[/biblioteca/]
    end
    subgraph Admin[Sólo administración]
        USR[/usuarios/]
        HIS[/carga-historica/]
    end
    subgraph Voluntariado[Portal del voluntario]
        AGE[/agenda/]
        DIS[/disponibilidad/]
        SEPA[/equipo-sepa/]
    end

    ADMIN --> DASH & PAC & PRO & ENR & ALE & CIT & VOL & CHA & HOS & CAT & TIC & CC & BIB & USR & HIS
    FOUNDATION --> DASH & PAC & PRO & ALE & VOL & CHA & HOS & CAT & TIC & CC & BIB
    AGENT --> AGAG & PAC & PRO & ENR & ALE & CIT & VOL & CHA & HOS & CAT & TIC
    VOLUNTEER --> AGE & PAC & DIS & SEPA
```

- `/` muestra el dashboard a ADMIN y FOUNDATION, la agenda del agente a AGENT y
  redirige a `/agenda` a VOLUNTEER.
- VOLUNTEER sólo ve sus pacientes asignados en `/pacientes`.
- FOUNDATION puede abrir `/hospitales` aunque no figure en su menú.
- El asistente de IA ("Consultar IA") está disponible para ADMIN, FOUNDATION y
  AGENT; AGENT sólo consulta documentos de la biblioteca.

## Recorrido de un paciente

```mermaid
flowchart LR
    A[Prospecto<br/>campañas, derivaciones] -->|Enrolar| B[Wizard de enrolamiento<br/>8 pasos]
    B -->|POST /enrollments| C[Paciente<br/>ficha]
    C --> D[Seguimiento agendado]
    D -->|Registrar contacto| E{Resultado}
    E -->|Contactado| F[Completar: guarda borradores<br/>de la ficha, alertas,<br/>recordatorios, citas]
    E -->|No contestó / cancelado| G[Reintento o<br/>siguiente seguimiento]
    F --> H[Siguiente seguimiento]
    F --> I[Derivación a psicooncología<br/>→ sesión con voluntario]
    G --> D
    H --> D
```

El detalle de cada módulo, sus reglas de negocio y dónde tocar cada cosa está
en [`docs/negocio/`](docs/negocio):

| Documento | Cubre |
| --- | --- |
| [auth-y-shell](docs/negocio/auth-y-shell.md) | Login, sesión, roles, menú, asistente de IA |
| [pacientes](docs/negocio/pacientes.md) | Listado y ficha del paciente |
| [seguimientos-alertas-citas](docs/negocio/seguimientos-alertas-citas.md) | Pantalla de seguimiento y su modelo de borradores, alertas, citas médicas |
| [enrolamiento-prospectos-historico](docs/negocio/enrolamiento-prospectos-historico.md) | Wizard de enrolamiento, prospectos, carga histórica |
| [voluntariado](docs/negocio/voluntariado.md) | Agenda y disponibilidad del voluntario, agenda del agente, charlas |
| [administracion](docs/negocio/administracion.md) | Usuarios, hospitales, catálogos, tickets, call center, biblioteca, dashboard |

## Arquitectura

```mermaid
flowchart TD
    R[src/router.tsx<br/>rutas + RoleGuard] --> P[src/pages/&lt;ruta&gt;/page.tsx]
    P --> PC[_components · _hooks · _lib · _store]
    PC --> DS[src/components/ds<br/>design system Síntesis]
    PC --> UI[src/components/ui<br/>primitivas]
    PC --> Q[TanStack Query]
    Q --> API[src/api/&lt;recurso&gt;.ts]
    API --> CL[src/api/client.ts<br/>token + refresh ante 401]
    CL --> BE[(fpc-backend)]
    API -.tipos.-> SCH[src/api/schema.d.ts<br/>generado del OpenAPI]
```

Capas, convenciones de carpetas, sesión, catálogos y flags:
[`docs/arquitectura.md`](docs/arquitectura.md).

## Desarrollo

Requisitos: Node 20+, pnpm (vía `corepack`) y el backend corriendo (por defecto
en `http://localhost:3000`).

```bash
corepack pnpm install
cp .env.example .env
pnpm dev            # http://localhost:5173
```

| Variable | Para qué |
| --- | --- |
| `VITE_API_URL` | URL del backend. Se fija en el build. |
| `VITE_API_PROXY_TARGET` | Opcional, sólo `pnpm dev`: destino del proxy de Vite. |
| `VITE_HISTORICAL_UI` | `legacy` (por defecto) o `new`: qué UI usa la carga histórica. |

### Con Docker

Sirve el build de producción con nginx, igual que en los entornos desplegados:

```bash
docker compose -f docker-compose.frontend.yml up -d --build
docker compose -f docker-compose.frontend.yml logs -f frontend
docker compose -f docker-compose.frontend.yml down
```

### Scripts

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` | Chequeo de tipos + build de producción |
| `pnpm lint` | ESLint (incluida la regla que prohíbe comentarios) + guardas de legado |
| `pnpm test:run` | Tests unitarios (Vitest) |
| `pnpm api:generate` | Regenera `src/api/schema.d.ts` desde `../fpc-backend/openapi/openapi.json` |

El hook `pre-commit` corre los tests unitarios.

### Cliente OpenAPI

El backend manda sobre el contrato. Con ambos repos como carpetas hermanas:

```bash
pnpm api:generate
```

No edites `src/api/schema.d.ts` a mano. Si el front necesita un campo nuevo, se
agrega primero en el backend.

## Contribuir

Las reglas para trabajar en el repo (personas y agentes de código) están en
[`AGENTS.md`](AGENTS.md).
