# Auditoría previa a la migración a la organización

> **Estado (2026-12-21): ejecutada.** Resultados en `HALLAZGOS.md`; documentación
> en `docs/negocio/`, `docs/arquitectura.md`, `README.md` y `AGENTS.md`. Este
> archivo queda como registro de cómo se repartió el trabajo.

Objetivo: que el repo llegue a la organización limpio, sin código muerto ni
comentarios, con documentación que describa lo que existe hoy y un `AGENTS.md`
que sirva de mapa.

## Principios (de la investigación)

- **Orquestador + trabajadores.** Un agente principal (Opus) planifica, reparte
  tareas acotadas a agentes Sonnet y sintetiza. Los trabajadores reciben un
  objetivo, límites de archivos, formato de salida y una verificación
  determinista. (Anthropic, *multi-agent research system*.)
- **Contexto mínimo.** Cada trabajador lee sólo su área. Devuelve resultados en
  archivos (`docs/auditoria/borradores/`), no en el chat. (Anthropic, *context
  engineering*; pstack: "file pointers, not inlined context".)
- **Reglas que se pueden verificar van a lint, no a prosa.** La prohibición de
  comentarios es una regla ESLint (`eslint-rules/no-comments.js`), no un
  párrafo. (pstack `no-prose`; Spotify Honk: el lint corrige al agente.)
- **AGENTS.md corto.** Sólo lo que el código no dice: contexto de negocio, mapa
  de navegación, comandos, decisiones y trampas. Nada de arquitectura que se lee
  en el código. (Claude Code best practices; Vercel: un índice compacto rinde
  mejor que documentación larga.)
- **Probar que funciona.** Cada tarea termina con lint, `tsc -b` y tests en
  verde para su alcance. "Compila" no basta. (pstack `prove-it-works`.)
- **Revisión independiente.** El orquestador revisa el diff de cada trabajador
  contra su encargo antes de aceptarlo. Fuera de alcance = se revierte.
  (Spotify Honk: juez de diff contra prompt.)

## Estado de partida (2026-12-21)

| Verificación | Resultado |
| --- | --- |
| `tsc -b` | verde |
| `pnpm test:run` | 9 archivos, 36 tests, verde |
| `pnpm lint` (antes de la regla nueva) | **7 errores, 11 warnings** |
| Comentarios detectados por `local/no-comments` | 907 |
| knip | 10 archivos sin uso, 3 dependencias sin uso, 69 exports y 25 tipos sin uso |

Hallazgos de documentación:

- El README menciona Playwright y `pnpm test:e2e`, que no existen. El hook
  `pre-commit` sólo corre vitest.
- `scripts/check-legacy-refs.mjs` remite a `MIGRACION_NEST_PENDIENTE.md`, que no
  existe.
- `AGENTS.md` mezcla una regla útil (Selects) con un acta de auditoría
  histórica.
- Imagen `ghcr.io/alvarordev/fpc-front` hardcodeada en los workflows y
  `docs/DEPLOY.md`: hay que cambiarla al migrar de organización.

Fuera de alcance hasta que decida el usuario:

- `src/legacy/` **no es código muerto**: `VITE_HISTORICAL_UI=legacy` es el valor
  por defecto en `Dockerfile` y en ambos workflows, así que es la UI de carga
  histórica en producción. Se le quitan comentarios pero no se borra.
- `src/pages/design-lab/` (40 archivos, ~5.500 líneas) sólo se monta en `DEV`.
  Pendiente decidir si se borra.
- `src/components/ds/data.tsx` y `docs/design-system-sintesis.md` tienen cambios
  sin commitear del usuario. Ningún agente los toca.

## Reglas comunes para todos los trabajadores

1. Trabajás en `/home/hazard/code/fpc-front`. No hagas commits, no cambies de
   rama, no instales dependencias, no corras `pnpm format` ni Prettier sobre
   archivos fuera de tu alcance.
2. Sólo podés modificar los archivos de tu alcance. Otros agentes editan otras
   carpetas en paralelo; si `tsc` o el lint fallan en archivos que no son tuyos,
   ignoralo y anotalo en tu reporte.
3. Nunca toques: `src/api/schema.d.ts` (generado), `src/components/ds/data.tsx`,
   `docs/design-system-sintesis.md`, `src/pages/design-lab/**`.
4. No cambies comportamiento. Si encontrás un bug, **no lo arregles**: anotalo
   en tu reporte con archivo:línea, síntoma y por qué creés que es un bug.
5. Verificación al terminar (pegá el comando y el final de la salida en tu
   reporte):
   - `pnpm exec eslint <tus rutas>`
   - `npx tsc -b` (sólo cuentan errores en tus archivos)
   - `pnpm test:run` si tocaste un archivo que tiene `.test.` al lado.
6. Reporte final: máximo 40 líneas. Qué cambiaste, qué no pudiste, bugs
   sospechados, salida de las verificaciones.

## Ola 1 — código muerto y lint en rojo (en paralelo)

### T1 · Código muerto (Sonnet)

Alcance: los archivos de la lista de knip (abajo), `package.json`.
Excluido: `src/components/ui/**` salvo borrar archivos enteros sin uso,
`src/legacy/**`, `src/pages/design-lab/**`,
`src/pages/dashboard/_components/distribution-bars.tsx` (es de T2).

1. Archivos sin uso. Para cada uno confirmá con
   `grep -rn "<nombre-sin-extension>" src --include=*.ts --include=*.tsx` que
   nadie lo importa (ni con import dinámico) y borralo:
   `src/components/data-table.tsx`, `src/components/health-subcategory-help.tsx`,
   `src/components/ui/breadcrumb.tsx`, `src/components/ui/switch.tsx`,
   `src/components/ui/table.tsx`, `src/lib/alert-status.ts`,
   `src/lib/psychooncology-labels.ts`, `src/lib/treatment-situation.ts`,
   `src/pages/agenda/_components/agenda-session-card.tsx`,
   `src/pages/pacientes/[id]/_hooks/use-patient-accompanies.ts`.
2. Dependencias: quitá `@supabase/supabase-js` y `recharts` de `dependencies` y
   `@testing-library/jest-dom` de `devDependencies` si `grep -rn` en `src`,
   `vite.config.ts` y `*.config.*` confirma que no se usan. Después corré
   `pnpm install --lockfile-only` (única excepción a "no instalar").
3. Exports sin uso fuera de `ui/`, `legacy/`, `design-lab/`: para cada símbolo
   de la lista, si se usa dentro del mismo archivo quitá sólo la palabra
   `export`; si no se usa en ningún lado, borrá la declaración entera y los
   imports que queden huérfanos. Los `*ApiError` de `src/api/*.ts`: si sólo
   existen para exportarse, borralos.
4. Tipos exportados sin uso: mismo criterio. En `src/types/index.ts` quitá
   `export` a los que se usan en el archivo y borrá los demás.
5. Re-corré `npx -y knip@latest --no-progress --reporter compact` y pegá la
   salida que quede fuera de `ui/`, `legacy/` y `design-lab/`.

### T2 · Lint en rojo (Sonnet)

Alcance: los 6 archivos con errores no relacionados con comentarios.

- `react-refresh/only-export-components` en
  `src/components/medical-appointment-fields.tsx`,
  `src/components/ui/sidebar.tsx`,
  `src/pages/carga-historica/_components/historical-follow-up-delete-dialog.tsx`,
  `src/pages/dashboard/_components/dashboard-catalog.tsx`,
  `src/pages/dashboard/_components/distribution-bars.tsx`: mové las
  constantes/funciones no-componente a un archivo hermano (`*-utils.ts` o el
  `_lib/` de esa página) y actualizá los imports en todo `src`. En
  `distribution-bars.tsx` además: `isUnknownLabel` y `MetricBar` no se usan
  fuera del archivo; quitá su `export`.
- `react-hooks/set-state-in-effect` en
  `src/pages/carga-historica/_components/historical-reminder-dialog.tsx:244`:
  reemplazá el efecto por estado derivado o por un `key` que reinicie el
  componente. Sin cambiar el comportamiento visible.
- Los warnings `incompatible-library` de react-hook-form se dejan.
- Verificación: `pnpm exec eslint . --rule 'local/no-comments: off'` sin
  errores.

## Ola 1b — extracción de conocimiento (en paralelo con la ola 1, sólo lectura)

### E1–E6 · Borrador de dominio (Sonnet, uno por dominio)

Cada agente lee su dominio y escribe **un solo archivo**
`docs/auditoria/borradores/<dominio>.md` con esta plantilla exacta. No modifica
código.

```markdown
# <Dominio>

## Pantallas
| Ruta | Archivo page | Roles | Qué hace (1 línea) |

## Flujos
### <Nombre del flujo>
1. Paso (archivo:línea del handler o mutation)
Endpoints: `METHOD /ruta` (función en src/api/...)

## Reglas de negocio en el front
- Regla en lenguaje de negocio. Evidencia: `archivo:línea`.
  (validaciones zod, condiciones de visibilidad por rol o estado, cálculos,
  valores por defecto, transiciones de estado, textos que imponen una política)

## Estado y datos
- Query keys, stores zustand, flags, localStorage.

## Comentarios con conocimiento
- `archivo:línea` — resumen del porqué que explica el comentario.

## Posibles bugs o huecos
- `archivo:línea` — síntoma, evidencia, severidad (alta/media/baja).

## Código sospechoso de muerto
- `archivo` — por qué.
```

Dominios:

| ID | Dominio | Rutas a leer |
| --- | --- | --- |
| E1 | auth-y-shell | `src/pages/{login,recuperar-contrasena,restablecer-contrasena,home}`, `src/components/{auth-guard,role-guard,dashboard-layout,app-sidebar,app-topbar,nav-*,support-button}.tsx`, `src/components/assistant`, `src/store`, `src/api/{client,auth,api-error,assistant}.ts`, `src/lib/{auth-session,navigation,feature-flags}.ts`, `src/router.tsx`, `src/main.tsx`, `src/App.tsx`, `src/providers` |
| E2 | pacientes | `src/pages/pacientes/**` excepto `[id]/seguimientos/**`, `src/api/{patients,patient-*,referrals,non-oncological-follow-ups}.ts`, `src/lib/{patient-*}.ts` |
| E3 | seguimientos-alertas-citas | `src/pages/pacientes/[id]/seguimientos/**`, `src/pages/{alertas,citas}`, `src/api/{follow-ups,alerts,medical-appointments,reminders,psychooncology-*,surveys}.ts`, `src/lib/{alert-questions,follow-up-labels,reminder-labels,survey-labels}.ts` |
| E4 | enrolamiento-prospectos-historico | `src/pages/{enrolamiento,prospectos,carga-historica}`, `src/legacy/**` (sólo para describir el flag), `src/api/{enrollments,prospects,historical-records}.ts` |
| E5 | voluntariado | `src/pages/{agenda,disponibilidad,equipo-sepa,agente-agenda,voluntarios,charlas}`, `src/api/{volunteers,volunteer-calendar,agents,talk-interests}.ts`, `src/lib/volunteer-commitment.ts`, `src/hooks/use-volunteer-profile.ts` |
| E6 | administracion | `src/pages/{usuarios,hospitales,catalogos,tickets,callcenter,biblioteca,dashboard}`, `src/api/{users,health-centers,catalogs,support-tickets,call-center,knowledge,dashboard,foundations,change-log}.ts`, `src/hooks/use-catalog.ts`, `src/lib/{catalog-*,health-center-*,user-questions,change-log-labels}.ts` |

## Ola 2 — quitar comentarios (después de la ola 1, en paralelo)

Cada agente, por cada comentario que marca `local/no-comments` en su alcance:

1. **Comentario que explica *qué* hace el código**, código comentado, TODO sin
   dueño, encabezados decorativos: se borra.
2. **Comentario que explica un *porqué* de negocio o una trampa técnica**: antes
   de borrarlo, intentá que el código lo diga solo (renombrar variable o
   función, extraer una constante con nombre). Si sigue haciendo falta, copialo
   a `docs/auditoria/borradores/comentarios-<ID>.md` como
   `- \`archivo:línea\` — <porqué, reescrito en una frase>` y borralo.
3. JSDoc de props (`/** ... */` sobre un campo): se borra; si el nombre del
   prop no se entiende, renombralo sólo si es privado al archivo.
4. Directivas permitidas que **no** se tocan: `eslint-disable*`,
   `@ts-expect-error <motivo>`, `@vitest-environment`.
5. Si borrar un comentario deja un bloque vacío (`catch {}`, `else {}`), dejá
   el bloque vacío; no cambies lógica.

Verificación: `pnpm exec eslint <tus rutas>` sin ningún error
`local/no-comments`, `npx tsc -b` sin errores en tus archivos.

| ID | Alcance | Comentarios |
| --- | --- | --- |
| C1 | `src/api` (sin `schema.d.ts`), `src/hooks`, `src/lib`, `src/store`, `src/types`, `src/main.tsx`, `src/router.tsx` | 83 |
| C2 | `src/components/**` excepto `ds/data.tsx` | ~150 |
| C3 | `src/legacy/**`, `src/pages/carga-historica/**` | 106 |
| C4 | `src/pages/pacientes/[id]/seguimientos/**` | ver lint |
| C5 | `src/pages/pacientes/**` excepto `[id]/seguimientos/**` | ver lint |
| C6 | `src/pages/enrolamiento/**` | 99 |
| C7 | resto de `src/pages/*` excepto `design-lab` | 127 |

## Ola 2b — correcciones verificadas y documentación por dominio (en paralelo)

Bugs verificados por el orquestador leyendo el código. Cada corrección es
mínima y no cambia nada más.

### F1 · Fechas "de hoy" calculadas en UTC (Sonnet)

`new Date().toISOString().slice(0, 10)` devuelve la fecha UTC. En Lima (UTC-5)
desde las 19:00 da el día siguiente: el enrolamiento fecha la llamada un día
después, la disponibilidad rechaza "hoy", etc. Ya existen tres helpers locales
dispersos (`toDateKey` en `src/pages/agente-agenda/_lib/agenda.ts`,
`getLocalDateValue` en `src/pages/pacientes/[id]/_components/schedule-follow-up-schema.ts`,
y el de `src/pages/enrolamiento/_components/steps/atencion/first-treatment.ts`).

1. Crear `src/lib/local-date.ts` con `toLocalDateKey(date: Date = new Date()): string`
   (`YYYY-MM-DD` con `getFullYear/getMonth/getDate`) y un test
   `src/lib/local-date.test.ts` que fije `TZ` no sea necesario: probar con
   `new Date(2026, 0, 31, 23, 30)` → `"2026-01-31"`.
2. Reemplazar todas las apariciones de `.toISOString().slice(0, 10)` y
   `.toISOString().split("T")[0]` aplicadas a una fecha local (incluido
   `src/legacy/`), y hacer que los tres helpers existentes deleguen en el nuevo
   o se reemplacen por él. No tocar las que formatean una fecha que viene del
   backend en ISO (string), sólo las que parten de un `Date` local.
3. Constantes de módulo `TODAY`/`NOW` que congelan la fecha al cargar
   (`volunteer-patients-content.tsx`, `add-availability-sheet.tsx`,
   `disponibilidad-calendar.tsx`, `disponibilidad-day-cell.tsx`): calcular dentro
   del componente.

### F2 · Agenda, catálogos y documentos (Sonnet)

- Termómetro de distrés (`src/pages/agenda/_components/agenda-session-result-{dialog,sheet}.tsx`):
  "Omitir" cierra sin completar la sesión y se pierde lo cargado en el paso 1.
  Debe completar la sesión igual que "Finalizar" (el backend no tiene campo para
  el test, así que ambos envían lo mismo). Además `handleTestSubmit` cierra antes
  de saber si la mutación falló: usar `mutateAsync` y cerrar sólo al éxito.
- `src/pages/catalogos/_components/merge-catalog-item-dialog.tsx`: `targetId`
  sobrevive entre fusiones; reiniciarlo al cambiar `source`.
- Pestaña "Documentos" de la ficha (`src/pages/pacientes/[id]/_components/patient-detail-content.tsx`
  y `patient-documents-tab.tsx`): para quien no puede editar el componente
  devuelve `null` y la pestaña queda en blanco. Ocultar la pestaña cuando
  `canEdit` es falso.

### F3 · Sesión y navegación (Sonnet)

- Login: `AuthGuard` guarda `state.from` pero el login siempre va a `/`.
  Volver a `state.from` si existe y es una ruta interna.
- Cerrar sesión no vacía la caché de TanStack Query: otra cuenta en la misma
  pestaña puede ver datos de la anterior. Mover el `QueryClient` a
  `src/lib/query-client.ts`, usarlo en `QueryProvider` y llamar
  `queryClient.clear()` en `clearSession`.
- El botón "Enrolamiento" del sidebar (`src/components/app-sidebar.tsx`) y
  "Enrolar" en `src/pages/prospectos/_components/prospect-file.tsx` se muestran
  a FOUNDATION, pero la ruta `/enrolamiento` sólo admite ADMIN y AGENT.
  Mostrarlos sólo a ADMIN y AGENT.
- `src/lib/navigation.ts`: quitar `pathTitles["/inscripcion"]` (ruta
  inexistente).

### D1–D6 · Documentación por dominio (Sonnet, uno por dominio)

Entrada: `docs/auditoria/borradores/<dominio>.md` y las entradas de
`docs/auditoria/borradores/comentarios-C*.md` cuyas rutas caen en ese dominio.
Salida: `docs/negocio/<dominio>.md` con esta plantilla:

```markdown
# <Dominio>

<2–3 frases: qué resuelve este módulo para la fundación.>

## Pantallas
| Ruta | Roles | Para qué |

## Flujos
### <Flujo>
```mermaid
flowchart / sequenceDiagram (sólo si el flujo tiene ramas o varios actores)
```
1. Paso. (`archivo` · `símbolo`)

## Reglas de negocio
- Regla en lenguaje de negocio. (`archivo` · `símbolo`)

## Datos y estado
- Endpoints principales, query keys, stores, almacenamiento local.

## Dónde tocar
| Quiero cambiar… | Archivo |
```

Reglas: citar `archivo` + nombre de función/componente/constante, nunca número
de línea (cambian). Verificar con grep que cada símbolo citado existe. Integrar
los porqués rescatados de los comentarios como reglas. No incluir bugs (van a
`HALLAZGOS.md`). Describir el comportamiento después de F1–F3.

## Ola 3 — síntesis (orquestador)

1. Revisar el diff de cada trabajador contra su encargo.
2. Verificar cada "posible bug" de los borradores leyendo el código; separar
   confirmados de falsos positivos en `docs/auditoria/HALLAZGOS.md`.
3. Escribir la documentación final a partir de los borradores:
   - `README.md`: qué es, stack, cómo levantarlo, scripts reales, diagramas
     mermaid (roles → pantallas, arquitectura de capas, flujos principales),
     despliegue, enlaces a `docs/`.
   - `docs/arquitectura.md`: capas, convenciones de carpetas, cliente OpenAPI,
     estado, guards, flags.
   - `docs/reglas-de-negocio.md`: reglas por dominio con evidencia.
   - `AGENTS.md`: contexto breve, mapa "si querés cambiar X, andá a Y",
     comandos, reglas que el lint no cubre (Selects con `items`, OpenAPI manda
     el backend), skills de UI.
4. Arreglar `scripts/check-legacy-refs.mjs` (referencia a archivo inexistente) y
   el README (Playwright inexistente).
5. Borrar `docs/auditoria/borradores/` cuando todo esté consolidado.
6. Verificación final: `pnpm lint`, `npx tsc -b`, `pnpm test:run`,
   `pnpm build`, todos en verde.

## Decisiones pendientes del usuario

- ¿Borrar `src/pages/design-lab/`?
- ¿Cuándo se pasa la carga histórica a la UI nueva para borrar `src/legacy/`?
- Nombre de la organización para actualizar `IMAGE_NAME` y `docs/DEPLOY.md`.
- Rama y commits de esta auditoría.

## Resultado y lecciones

| Verificación | Antes | Después |
| --- | --- | --- |
| `pnpm lint` | 7 errores | 0 errores fuera de `src/components/ds/data.tsx` (cambios sin commitear del usuario) |
| Comentarios | 907 | 0 (≈280 porqués rescatados e integrados en `docs/negocio/`) |
| knip | 10 archivos, 3 deps, 94 exports/tipos sin uso | sólo en `legacy/`, `design-lab/`, `ui/` y el schema generado |
| Tests | 36 | 38 (`local-date.test.ts`) |
| Diff | | 328 archivos, +454 / −3202 |

Lecciones para la próxima ronda con subagentes:

- **Scratchpad propio por agente.** Dos agentes escribieron el mismo
  `strip.cjs` en el scratchpad compartido y uno corrompió archivos; se recuperó
  con `git checkout` y reaplicando a mano. Todo encargo debe nombrar un
  directorio temporal exclusivo.
- **`pnpm install` con pnpm 11 genera `pnpm-workspace.yaml`** con un
  `allowBuilds` a completar que rompe todo `pnpm <script>` posterior. Se borró;
  el lockfile no cambia por eso.
- **ESLint 10 ya no trae el formateador `unix`.** Un `grep` sobre `-f unix`
  devuelve vacío y parece "sin errores". Usar `-f json` o el formateador por
  defecto.
- Las referencias `archivo:línea` de los borradores se desplazan en cuanto otra
  ola edita. La documentación final cita `archivo` · `símbolo`, y un script
  verificó las 887 referencias.
- Los agentes de extracción sobreestiman bugs (149 reportados). Antes de
  corregir, el orquestador verificó cada uno contra el código y el contrato del
  backend; uno resultó falso (permisos de disponibilidad).
