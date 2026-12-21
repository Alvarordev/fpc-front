# Voluntariado

Este módulo cubre al equipo de voluntarios de psicooncología. Resuelve tres cosas. El voluntario carga su disponibilidad y registra el resultado de cada sesión. El agente ve las sesiones que debe seguir. Admin, agente y fundación gestionan perfiles, calendario y actas de compromiso. También incluye el listado de interesados en charlas de prevención.

## Pantallas
| Ruta | Roles | Para qué |
| --- | --- | --- |
| `/agenda` | VOLUNTEER | Agenda del voluntario (calendario o tabla) y registro del resultado de cada sesión. `src/pages/agenda/page.tsx` |
| `/disponibilidad` | VOLUNTEER | Calendario mensual para crear y borrar bloques de 1 hora, puntuales o recurrentes. `src/pages/disponibilidad/page.tsx` |
| `/equipo-sepa` | VOLUNTEER | Tabla de solo lectura del equipo de la fundación. Reusa `SepaTeamTab`. `src/pages/equipo-sepa/page.tsx` |
| `/` (home del agente) | AGENT | "Mi agenda": seguimientos, recordatorios, encuestas pendientes, prospectos propios y sesiones de psicooncología. No tiene ruta propia. `src/pages/agente-agenda/page.tsx`, montada por `src/pages/home/page.tsx` |
| `/voluntarios` | ADMIN, AGENT, FOUNDATION | Pestañas Calendario, Voluntarios y Equipo SEPA. Incluye sesiones por reasignar y actas por vencer. `src/pages/voluntarios/page.tsx` |
| `/charlas` | ADMIN, AGENT, FOUNDATION | Acompañantes interesados en charlas de prevención, con búsqueda y filtro por charla. `src/pages/charlas/page.tsx` |

Los roles salen de los `RoleGuard` de `src/router.tsx`. ADMIN y FOUNDATION ven el dashboard en `/`. El VOLUNTEER que entra a `/` va a `/agenda` (`src/pages/home/page.tsx`). El menú de cada rol está en `src/lib/navigation.ts`.

## Flujos

### Ciclo de una sesión de psicooncología
```mermaid
flowchart TD
    A[Agente o admin agenda la sesión] --> B[SCHEDULED<br/>Programada]
    B -->|pasa la hora sin resultado| C[OVERDUE<br/>Vencida]
    B -->|llegó la hora| D{El voluntario<br/>registra resultado}
    C --> D
    D -->|asistió| E[COMPLETED<br/>Completada]
    D -->|cancelar| F[CANCELLED<br/>Cancelada]
    B -->|reprogramar| G[RESCHEDULED<br/>Reprogramada]
    B -->|intento de contacto sin respuesta| H[NO_SHOW<br/>No se presentó]
    H --> D
    V[Voluntario deja de estar activo] -.-> R[Sesión por reasignar]
    R -.->|reprogramar en la ficha| G
```

1. Un agente o admin agenda la sesión desde la ficha del paciente. Queda `SCHEDULED`. (`src/pages/pacientes/[id]/_components/psico-tab.tsx` · `PsicoTab`, `src/api/psychooncology-appointments.ts` · `psychooncologyAppointmentsApi.create`)
2. Cuando la hora ya pasó y no hay resultado, la sesión aparece como `OVERDUE`. (`src/pages/agenda/_components/agenda-status.ts` · `appointmentStatus`)
3. El voluntario solo ve "Registrar" si la sesión está abierta y su hora ya empezó. (`src/pages/agenda/_components/agenda-status.ts` · `canRegisterResult`)
4. Al pulsar "Registrar" se abre la hoja en móvil o el diálogo en escritorio. (`src/pages/agenda/_components/agenda-content.tsx` · `AgendaContent`, `agenda-session-result-sheet.tsx` · `AgendaSessionResultSheet`, `agenda-session-result-dialog.tsx` · `AgendaSessionResultDialog`)
5. El voluntario llena tema, detalles, observaciones, recomendaciones y derivación. El borrador se guarda en `sessionStorage` en cada cambio y se restaura al reabrir. (`agenda-session-result-dialog.tsx` · `STORAGE_PREFIX`)
6. Si marca "Termómetro de Distrés", el botón pasa a "Siguiente" y aparece el termómetro. "Finalizar" y "Omitir" completan la sesión igual. Si falla el guardado, el diálogo sigue abierto con lo cargado. (`agenda-session-result-dialog.tsx` · `finishTest`, `src/pages/agenda/_components/distress-thermometer.tsx` · `DistressThermometer`)
7. Sin termómetro, la sesión se completa con `status: "COMPLETED"`. Se invalidan `["agenda"]`, `["psychooncology-appointments"]` y `["patient-timeline"]` y se borra el borrador. (`agenda-session-result-dialog.tsx` · `completeMutation`)
8. Cancelar llama a `cancel`. En el diálogo es el botón "Cancelar sesión". En la hoja móvil es la opción "No asistió / cancelar". (`agenda-session-result-dialog.tsx` · `cancelMutation`, `agenda-session-result-sheet.tsx` · `onSubmit`)
9. El estado `NO_SHOW` lo marca quien atiende al paciente desde la ficha, con una nota obligatoria del intento de contacto. (`psico-tab.tsx` · `submitNoAnswer`)
10. Una sesión `NO_SHOW` sigue abierta: el voluntario puede registrarla después. (`agenda-status.ts` · `canRegisterResult`)
11. Si el voluntario deja de estar activo, sus sesiones salen en "Sesiones por reasignar". El enlace lleva a la pestaña de psicooncología del paciente para reprogramar. (`src/pages/voluntarios/_components/needs-reassignment-panel.tsx` · `NeedsReassignmentPanel`)

Endpoints: `PATCH /psychooncology-appointments/{id}` (`psychooncologyAppointmentsApi.update`), `PATCH /psychooncology-appointments/{id}/cancel` (`.cancel`), `GET /psychooncology-appointments` (`.list`), `GET /psychooncology-appointments/needs-reassignment` (`.needsReassignment`), `GET /volunteers/me` (`volunteersApi.me`).

### Cargar disponibilidad (voluntario)
```mermaid
flowchart LR
    A[Voluntario] --> B{Qué quiere}
    B -->|Un día o rango| C[AddAvailabilitySheet<br/>pestaña Fecha individual]
    B -->|Varias semanas por bloques| D[AddAvailabilitySheet<br/>pestaña Recurrente]
    B -->|Serie en el servidor| E[RecurringAvailabilitySheet]
    C --> F[Un POST por bloque de 1 h]
    D --> F
    E --> G[POST recurring con recurrenceId]
    F --> H[Calendario]
    G --> H
    H -->|Quitar bloque libre| I[DELETE del bloque]
    H -->|Quitar serie| J[DELETE de la recurrencia]
```

1. "Agregar" o un clic en un día futuro del mes actual abre `AddAvailabilitySheet`. Es diálogo en escritorio y hoja inferior en móvil. (`src/pages/disponibilidad/_components/disponibilidad-content.tsx` · `handleDayClick`, `add-availability-sheet.tsx` · `AddAvailabilitySheet`)
2. Fecha individual: el rango se parte en bloques de 1 hora y se crea un bloque por petición, en serie. Un solo toast al final. (`src/lib/calendar-helpers.ts` · `splitIntoHourSlots`, `src/pages/disponibilidad/_hooks/use-disponibilidad.ts` · `useCreateBulkSlots`)
3. Pestaña Recurrente: se eligen días y de 1 a 8 semanas, y se muestra una vista previa. Crea bloques sueltos. (`add-availability-sheet.tsx` · `computeRecurringSlots`)
4. Botón "Recurrente": crea la serie en el servidor con `daysOfWeek`, `startTime`, `hours` y `endDate`. El toast informa creados y omitidos por duplicados. (`recurring-availability-sheet.tsx` · `RecurringAvailabilitySheet`, `src/api/volunteers.ts` · `createRecurringAvailability`)
5. "Quitar serie" pide confirmación y borra los bloques libres futuros. Los ocupados se conservan y el toast lo informa. (`disponibilidad-content.tsx` · `DisponibilidadContent`, `src/api/volunteers.ts` · `deleteRecurrence`)
6. Un bloque libre se borra con confirmación en línea. Los reservados no tienen acción. (`disponibilidad-day-cell.tsx` · `SlotChip`)
7. Al registrar disponibilidad se recuerda contar con el consentimiento del paciente. (`disponibilidad-consent-notice.tsx` · `DisponibilidadConsentNotice`)

El backend permite al voluntario gestionar su propia disponibilidad. Los endpoints aceptan ADMIN, FOUNDATION, AGENT y VOLUNTEER.

Endpoints: `GET/POST /volunteers/{volunteerId}/availability`, `DELETE /volunteers/{volunteerId}/availability/{id}`, `POST /volunteers/{volunteerId}/availability/recurring`, `DELETE /volunteers/{volunteerId}/availability/recurrences/{recurrenceId}` (todos en `src/api/volunteers.ts` · `volunteersApi`).

### Agenda del agente (home)
1. El agente se resuelve buscando en `GET /agents` el que tiene su `userId`. Sin agente se muestra un error explicando que falta el perfil. (`src/pages/agente-agenda/page.tsx` · `AgentAgendaPage`)
2. Carga seguimientos `SCHEDULED` y `OVERDUE`, recordatorios `PENDING` asignados a él, sesiones `SCHEDULED`, voluntarios y pacientes en etapa de cuidado.
3. Vista Calendario o Resumen. Debajo van los prospectos propios, las sesiones por reasignar y el panel de trabajo. (`agent-agenda-calendar.tsx` · `AgentAgendaCalendar`, `agenda-summary.tsx` · `AgendaSummary`, `agent-worklist-panel.tsx` · `AgentWorklistPanel`)
4. Reagendar: un seguimiento `OVERDUE` o `CANCELLED` usa `reschedule`. Los demás usan `update`. (`page.tsx` · `AgentAgendaPage`)
5. Editar un recordatorio lo asigna al agente. Completar uno de tipo `MEDICAL_APPOINTMENT` abre un diálogo adicional. (`page.tsx` · `handleReminderSave`, `CompleteMedicalReminderDialog`)

### Gestión de voluntarios (ADMIN, AGENT, FOUNDATION)
1. Pestaña, búsqueda y estado viven en la URL: `?tab=`, `?q=`, `?estado=`. (`src/pages/voluntarios/_lib/volunteer-filters.ts`)
2. Calendario: disponibilidad de todos para el mes visible. Un bloque ocupado muestra al paciente solo si la sesión está `SCHEDULED`. (`volunteers-content.tsx` · `VolunteersContent`, `src/api/volunteer-calendar.ts` · `volunteerCalendarApi`)
3. Voluntarios: tabla con pacientes del mes y huecos libres de la semana. Un clic abre el perfil. (`volunteer-profile-dialog.tsx` · `VolunteerProfileDialog`)
4. Solo ADMIN y FOUNDATION editan el perfil. AGENT solo consulta.
5. El alta de voluntarios se hace desde Usuarios, no aquí. (`src/pages/usuarios/_components/user-form-modal.tsx` · `volunteersApi.create`)

### Charlas de prevención
1. Búsqueda y filtro de charla viven en la URL (`?q=`, `?charla=`). La búsqueda espera 250 ms. (`src/pages/charlas/_lib/talk-filters.ts`)
2. Las opciones del filtro vienen del catálogo `educational_talk`. (`src/pages/charlas/_components/talk-interests-content.tsx`)
3. Los registros nacen en el enrolamiento, cuando un acompañante elige una charla. (`src/api/talk-interests.ts` · `talkInterestsApi.list`)

## Reglas de negocio
- Solo se registra resultado en sesiones abiertas (programada, vencida o no se presentó) cuya hora ya empezó. El backend lo rechaza antes. (`src/pages/agenda/_components/agenda-status.ts` · `canRegisterResult`)
- Estados y etiquetas: Programada, Completada, Cancelada, No se presentó, Reprogramada, Vencida. (`agenda-status.ts` · `appointmentStatus`)
- Una sesión sin número se muestra como "Sesión extra". (`agenda-status.ts` · `sessionLabel`)
- Pendientes del voluntario = programadas + vencidas. "Para hoy" = pendientes con fecha de hoy. Las sesiones sin fecha no se muestran. (`agenda-content.tsx` · `AgendaContent`)
- Un voluntario sin perfil vinculado no puede usar agenda ni disponibilidad. Debe vincularlo un admin. (`src/hooks/use-volunteer-profile.ts` · `useVolunteerProfile`)
- Derivaciones al cerrar una sesión: Psiquiatría, Neurología, Continuar psicología, Derivar a psicooncólogo, Ninguna. (`agenda-session-result-dialog.tsx` · `referralLabels`)
- En móvil, "no asistió" cancela la sesión. La inasistencia (`NO_SHOW`) se marca desde la ficha del paciente. (`agenda-session-result-sheet.tsx` · `onSubmit`, `psico-tab.tsx` · `submitNoAnswer`)
- Un borrador corrupto en `sessionStorage` se ignora. (`agenda-session-result-dialog.tsx` · `loadDraft`)
- Termómetro de Distrés (NCCN): escala 0 a 10. Leve 0-3, moderado 4-6, severo 7-10. Un puntaje de 4 o más es clínicamente significativo. Los problemas se listan en cinco categorías: prácticos, familiares, emocionales, espirituales y físicos. (`distress-thermometer.tsx` · `DistressThermometer`)
- Limitación conocida: el termómetro se muestra, pero su puntaje no se guarda. El backend no tiene campo para él. (`agenda-session-result-dialog.tsx` · `finishTest`)
- Cada sesión SEPA dura 45 min más 15 min de registro. El programa tiene 4 sesiones de soporte emocional, más las adicionales por indicación clínica. (`disponibilidad-consent-notice.tsx` · `DisponibilidadConsentNotice`)
- La disponibilidad se carga en bloques de 1 hora porque el backend espera bloques individuales. Un resto menor a 60 min se descarta. Ejemplo: 13:00 a 15:00 son dos bloques. (`src/lib/calendar-helpers.ts` · `splitIntoHourSlots`)
- Las horas de disponibilidad son hora de Lima (UTC-5), igual que en el backend (`slotDate`). Una franja deja de ofrecerse cuando ya empezó. (`calendar-helpers.ts` · `isAvailabilitySlotInFuture`)
- "Hoy" se calcula con la fecha local del navegador (Lima), no con UTC, y dentro del componente. Así no se corre un día después de las 19:00. (`add-availability-sheet.tsx` · `AddAvailabilitySheet`)
- Disponibilidad puntual: la fecha es hoy o futura y la hora de fin es posterior al inicio. (`add-availability-sheet.tsx` · `AddAvailabilitySheet`)
- Recurrencia en el sheet: al menos un día y de 1 a 8 semanas. Recurrencia en servidor: al menos un día y de 1 a 12 horas. Valores por defecto: lunes y miércoles, 15:00, 2 horas, hasta fin de mes. (`recurring-availability-sheet.tsx` · `RecurringAvailabilitySheet`)
- Solo se borran bloques libres. Los reservados se ven como "Reservado". (`disponibilidad-day-cell.tsx` · `SlotChip`)
- No se navega a meses pasados y los días pasados no se pueden elegir. (`disponibilidad-content.tsx` · `DisponibilidadContent`)
- La API descarta bloques sin hora de inicio o fin. (`src/api/volunteers.ts` · `listAvailability`)
- Acta de compromiso: está "por vencer" si faltan 30 días o menos, incluidas las vencidas. Tono de peligro si ya venció, de aviso si no. Mensajes: "vence hoy", "vence en N días", "venció hace N días". (`src/lib/volunteer-commitment.ts` · `isCommitmentExpiring`, `commitmentDaysRemaining`)
- El voluntario ve solo su propia acta. La gestión ve las de todos y navega entre ellas. (`src/components/volunteer-commitment-banner.tsx` · `VolunteerCommitmentBanner`)
- Perfil de voluntario: nombre y apellido de al menos 2 caracteres, teléfono de al menos 9, especialidad de al menos 2. El fin del acta no puede ser anterior al inicio. (`volunteer-profile-dialog.tsx` · `VolunteerProfileDialog`)
- Solo ADMIN y FOUNDATION editan voluntarios. (`volunteers-content.tsx` · `VolunteersContent`)
- Filtros: por defecto solo activos. La búsqueda ignora tildes y mayúsculas y mira nombre completo y especialidad. (`volunteer-filters.ts`)
- Contadores de la tabla: "Pacientes" son pacientes distintos con sesión en el mes visible. "Esta semana" son los bloques libres de lunes a domingo. (`volunteers-content.tsx` · `VolunteersContent`)
- Sesiones por reasignar: sesiones de voluntarios que ya no están activos. (`needs-reassignment-panel.tsx` · `NeedsReassignmentPanel`)
- Agenda del agente: seguimientos pendientes = programados + vencidos. Los recordatorios son solo los pendientes asignados al agente. (`agente-agenda/page.tsx` · `AgentAgendaPage`)
- La lista de pacientes de la home está acotada a 100 en cuidado. Los recordatorios de pacientes fuera de ella se resuelven por id para no mostrar "desconocido". (`agente-agenda/page.tsx` · `AgentAgendaPage`)
- Encuestas pendientes del agente: enrolamiento (enrolados sin encuesta), psicooncología (4 o más sesiones completadas), programa (3 meses o más), charlas (asistieron) y navegación SEPA (cada 90 días desde el enrolamiento o la última respuesta). (`agent-worklist-panel.tsx` · `AgentWorklistPanel`)
- Filtros de fecha de la lista de trabajo: todos, vencidos, hoy y rango. (`src/pages/agente-agenda/_lib/date-filter.ts`)
- El calendario es compartido entre agente y voluntario. En móvil lista solo los días con entradas. Lo vencido se resalta en rojo sin reordenar. (`src/pages/agente-agenda/_components/month-calendar.tsx` · `MonthCalendar`)

## Datos y estado
- Query keys: `["volunteerProfile", userId]` (5 min, solo VOLUNTEER), `["agenda", volunteerId]`, `["agendaPatients", patientIds]`, `["myAvailability", volunteerId]` (30 s), `["volunteers"]`, `["volunteer-calendar", from, to]`, `["psychooncology-needs-reassignment"]` (30 s) y `["foundations"]`.
- La agenda del voluntario pide sus citas y luego cada paciente por id, uno por uno. (`src/pages/agenda/_hooks/use-agenda.ts` · `useAgenda`)
- Las mutaciones de disponibilidad invalidan `["myAvailability", volunteerId]`. El toast lo emite el formulario, no el hook, para no repetirlo en cargas masivas. (`use-disponibilidad.ts` · `useCreateBulkSlots`)
- Sin stores propios. Solo se lee `useAuthStore` para rol y usuario.
- `sessionStorage`: `agenda-session-form-<appointmentId>` guarda el borrador del resultado.
- URL como estado: `/voluntarios?tab=&q=&estado=` y `/charlas?q=&charla=`.
- Estado local: modo calendario o tabla, mes visible y diálogos abiertos.

## Dónde tocar
| Quiero cambiar… | Archivo |
| --- | --- |
| Cuándo se puede registrar una sesión, estados y etiquetas | `src/pages/agenda/_components/agenda-status.ts` |
| Formulario de resultado de sesión (escritorio) | `src/pages/agenda/_components/agenda-session-result-dialog.tsx` |
| Formulario de resultado de sesión (móvil) | `src/pages/agenda/_components/agenda-session-result-sheet.tsx` |
| Termómetro de distrés | `src/pages/agenda/_components/distress-thermometer.tsx` |
| Datos de la agenda del voluntario | `src/pages/agenda/_hooks/use-agenda.ts` |
| Alta de disponibilidad puntual o por tabla | `src/pages/disponibilidad/_components/add-availability-sheet.tsx` |
| Serie recurrente en servidor | `src/pages/disponibilidad/_components/recurring-availability-sheet.tsx` |
| Borrado de bloques y series | `src/pages/disponibilidad/_components/disponibilidad-day-cell.tsx`, `disponibilidad-content.tsx` |
| Partir rangos en bloques de 1 hora | `src/lib/calendar-helpers.ts` |
| Alerta de acta por vencer | `src/lib/volunteer-commitment.ts`, `src/components/volunteer-commitment-banner.tsx` |
| Perfil y filtros de voluntarios | `src/pages/voluntarios/_components/volunteer-profile-dialog.tsx`, `src/pages/voluntarios/_lib/volunteer-filters.ts` |
| Sesiones por reasignar | `src/pages/voluntarios/_components/needs-reassignment-panel.tsx` |
| Home del agente | `src/pages/agente-agenda/page.tsx` |
| Encuestas pendientes del agente | `src/pages/agente-agenda/_components/agent-worklist-panel.tsx` |
| Listado de charlas | `src/pages/charlas/_components/talk-interests-content.tsx` |
| Llamadas al backend | `src/api/volunteers.ts`, `src/api/volunteer-calendar.ts`, `src/api/agents.ts`, `src/api/talk-interests.ts`, `src/api/psychooncology-appointments.ts` |
