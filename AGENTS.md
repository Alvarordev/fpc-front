# AGENTS.md

Frontend del CRM de la Fundación Peruana de Cáncer: navegación de pacientes
oncológicos (programa SEPA). Roles: ADMIN, FOUNDATION, AGENT (agentes de
navegación) y VOLUNTEER (psicooncología). Todo dato viene de `fpc-backend`; el
front no tiene servidor. Visión general y diagramas: `README.md`.

## Antes de terminar cualquier cambio

```bash
pnpm lint        # ESLint + regla sin comentarios + guardas de legado
npx tsc -b       # tipos
pnpm test:run    # vitest
```

Los tres en verde. Si tocás UI, abrí la pantalla con `pnpm dev` y miralo.

## Dónde tocar

| Quiero cambiar… | Andá a… |
| --- | --- |
| Cómo se ve una pantalla | `src/pages/<ruta>/_components/` (la carpeta es la URL en español) |
| Un componente visual compartido | `src/components/ds/` (design system nuevo; tokens en su `README.md`) o `src/components/ui/` (primitivas shadcn) |
| Una validación o regla de un formulario | El schema zod o la función de `_lib/`/`_utils/` de esa pantalla |
| Una regla de negocio usada en varias pantallas, etiquetas, textos de enums | `src/lib/` |
| Qué datos se piden o se envían | `src/api/<recurso>.ts` (tipos de `src/api/schema.d.ts`) |
| Un campo que el backend no tiene | Primero en `fpc-backend`, luego `pnpm api:generate` aquí |
| Quién puede ver una pantalla | `src/lib/permissions.ts` (`ACCESS`, único mapa de roles por área). El router (`<RoleGuard area>`), el menú (`src/lib/navigation.ts`), el botón de enrolar, soporte y el asistente lo leen de ahí; un test comprueba que el menú no enlace pantallas sin acceso. |
| Quién puede editar dentro de una pantalla | Hooks `use-can-*` de la pantalla y el rol de `useAuthStore` |
| Sesión, token, refresh, logout | `src/store/auth-store.ts`, `src/lib/auth-session.ts`, `src/api/client.ts` |
| El wizard de enrolamiento | `src/pages/enrolamiento/` (store en `_store/`, payload en `steps/step-8-payload.ts`) |
| Completar un seguimiento | `src/pages/pacientes/[id]/seguimientos/` (borradores en `_store/`, payload en `_lib/commit-follow-up-drafts.ts`; el guardado transaccional vive en el backend, `POST /follow-ups/{id}/complete`) |
| La carga histórica en producción | `src/legacy/` (UI congelada, `VITE_HISTORICAL_UI=legacy`); la nueva en `src/pages/carga-historica/` |

Antes de cambiar un módulo, leé su documento en `docs/negocio/`: reglas de
negocio, flujos y archivos clave. Arquitectura y convenciones:
`docs/arquitectura.md`.

## Reglas del proyecto

- **El backend manda.** `src/api/schema.d.ts` es generado: no se edita ni se
  copia el spec de otra rama. Si falta un campo, se agrega en el backend.
- **Selects con valor asignado llevan `items` en la raíz.** El `Select` de
  `@/components/ui/select` (Base UI) sólo conoce las etiquetas de los
  `<SelectItem>` cuando el popup se abrió una vez; antes muestra el `value`
  crudo (un UUID, `SECONDARY`). Si el valor puede llegar ya asignado y
  `value !== label`, pasá `items={[{ value, label }]}` al `<Select>`. No
  resolver la etiqueta a mano en el `SelectTrigger`. Lo vigila
  `local/select-requires-items`.
- **Fechas con `src/lib/local-date.ts`.** "Hoy" es `toLocalDateKey()`, una
  fecha de un instante es `dateKeyOf`, los inputs `datetime-local` usan
  `toLocalDateTimeInput`/`localDateTimeToIso`, y para ordenar fechas,
  `compareDateValues`. `toISOString()` da la fecha UTC (en Lima, desde las
  19:00 ya es mañana). No calcules "hoy" en una constante de módulo. El lint
  prohíbe `toISOString().slice`, `split("T")[0]`, `toLocaleDateString("en-CA")`,
  `getTimezoneOffset` y `localeCompare` sobre fechas.
- **No toques** `src/legacy/` salvo bugs (se borra entero cuando la carga
  histórica pase a la UI nueva).
- **Sin comentarios en el código.** Lo impone `local/no-comments`. El porqué va
  en un nombre, un test o `docs/negocio/`. Si cambiás una regla de negocio,
  actualizá su documento.
- **UI:** aplicá las skills `frontend-design`, `impeccable` y `emil-design-eng`
  (jerarquía, espaciado, copy claro, pulido). Pantallas nuevas sobre
  `src/components/ds/` con `font-ds` en la raíz.

## Trabajo con subagentes

- Delegá sólo tareas acotadas: una carpeta o una lista cerrada de archivos, un
  objetivo, una verificación concreta (comando + resultado esperado) y un
  formato de reporte. Nunca dos agentes sobre el mismo archivo.
- Los resultados largos van a archivos, no al chat. Cada agente usa su propio
  directorio temporal.
- Quien delega revisa el diff contra el encargo antes de aceptarlo.
- Plan y criterios de la última auditoría: `docs/auditoria/`.
