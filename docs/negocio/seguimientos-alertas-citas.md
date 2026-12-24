# Seguimientos, alertas y citas

Este módulo cubre el trabajo diario del agente con cada paciente. El seguimiento es el contacto programado: se llama, se actualiza la ficha clínica y se deciden los siguientes pasos. Las alertas son incidencias hospitalarias que la fundación gestiona. Las citas médicas son las consultas agendadas de pacientes en atención.

Rutas abreviadas: `SEG/` = `src/pages/pacientes/[id]/seguimientos/`.

## Pantallas

| Ruta | Roles | Para qué |
| --- | --- | --- |
| `/pacientes/:id/seguimientos/:followUpId` | Sin `RoleGuard`. Actúan ADMIN, FOUNDATION y el AGENT dueño del seguimiento. El resto solo consulta. | Registrar un seguimiento abierto en 3 pasos, o consultar y corregir uno cerrado. (`SEG/_components/follow-up-content.tsx` · `FollowUpContent`) |
| `/alertas` | ADMIN, AGENT, FOUNDATION | Lista filtrable de incidencias, detalle con historial y gestión. (`src/pages/alertas/_components/alerts-content.tsx` · `AlertsContent`) |
| `/incidencias-pacientes` | ADMIN, AGENT, FOUNDATION | Incidencias individuales del paciente con estados e historial para las reuniones semanales. |
| `/citas` | ADMIN, AGENT | Calendario mensual o tabla de citas médicas. Crear y editar. (`src/pages/citas/citas-page.tsx`) |

Las rutas y sus roles están en `src/router.tsx`. El menú lateral sale de `src/lib/navigation.ts`.

Otras piezas del dominio viven en la ficha del paciente: encuestas (`src/components/register-survey-dialog.tsx`, `src/pages/pacientes/[id]/_components/patient-surveys-section.tsx`), recordatorios (`src/pages/pacientes/[id]/_components/recordatorios-tab.tsx`) y el ciclo de psicooncología (`src/pages/pacientes/[id]/_components/psycho-cycle-panel.tsx`). La pantalla de seguimiento no las muestra.

## Estados del seguimiento

```mermaid
stateDiagram-v2
    [*] --> SCHEDULED
    SCHEDULED --> OVERDUE: vence (lo marca el backend)
    SCHEDULED --> NO_ANSWER: intento fallido (backend)
    OVERDUE --> NO_ANSWER: intento fallido (backend)
    SCHEDULED --> COMPLETED: Completar
    OVERDUE --> COMPLETED: Completar
    NO_ANSWER --> COMPLETED: Completar
    SCHEDULED --> CANCELLED: Cancelar
    OVERDUE --> CANCELLED: Cancelar
    NO_ANSWER --> CANCELLED: Cancelar
    NO_ANSWER --> SCHEDULED: Reprogramar (misma fila)
    SCHEDULED --> SCHEDULED: Reprogramar (nueva fecha)
    OVERDUE --> NuevoSeguimiento: Reprogramar (crea otro enlazado)
    CANCELLED --> NuevoSeguimiento: Reprogramar (crea otro enlazado)
    COMPLETED --> CANCELLED: Editar cerrado
    COMPLETED --> NO_ANSWER: Editar cerrado
    CANCELLED --> COMPLETED: Editar cerrado
    CANCELLED --> NO_ANSWER: Editar cerrado
    COMPLETED --> [*]
    CANCELLED --> [*]
```

- Abiertos: SCHEDULED, OVERDUE y NO_ANSWER. Cerrados: COMPLETED y CANCELLED. (`SEG/_components/follow-up-content.tsx` · `isOpen`)
- NO_ANSWER es abierto: se puede reintentar por otro canal y completar.
- El front nunca asigna OVERDUE ni NO_ANSWER. Los pone el backend al vencer o al registrar un intento fallido.
- Editar un cerrado solo permite COMPLETED, NO_ANSWER o CANCELLED. (`SEG/_components/follow-up-closed-view.tsx` · `ClosedStatus`)
- Etiquetas: `src/lib/follow-up-labels.ts` · `followUpStatusLabels`. Colores: `SEG/_components/follow-up-header.tsx` · `STATUS_TONES`.

## El modelo de borradores

Al registrar un seguimiento abierto, casi nada se envía al backend de inmediato. Todo lo que el agente decide queda en un borrador en memoria. Se envía junto cuando pulsa "Completar".

El borrador vive en un store de Zustand. (`SEG/_store/follow-up-draft-store.ts` · `useFollowUpDraftStore`)

| Campo del store | Qué guarda |
| --- | --- |
| `clinical` | Respuestas de la ficha clínica (diagnósticos, tratamientos, seguro, direcciones, derivaciones, síntomas, búsqueda diagnóstica). Tipo `ClinicalDrafts` en `SEG/_components/clinical-drafts.ts`. |
| `contact` | El intento Contactado. No se envía hasta el final. |
| `psico`, `psicoSummary` | Cita de psicooncología a crear y su resumen en texto. |
| `alert` | Incidencia hospitalaria a reportar. |
| `nextFollowUp` | Siguiente seguimiento a agendar. |
| `reminders` | Recordatorios a crear. |
| `interlocutorId` | Con quién habló el agente (paciente o acompañante). |
| `notesDrafts` | La nota, por clave `userId:followUpId`. |

Reglas del modelo:

- El borrador pertenece a un solo seguimiento. Al abrir otro, el store se reinicia. (`follow-up-draft-store.ts` · `ensureFollowUp`)
- Solo la nota se persiste, en `sessionStorage` bajo la clave `fpc-follow-up-notes`. Todo lo demás se pierde al recargar. (`partialize` en `useFollowUpDraftStore`; clave por `followUpNotesKey`)
- La nota mostrada es el borrador si existe. Si no, la guardada en el seguimiento.
- Cada pestaña de la ficha escribe su parte en `clinical` por `useAnswers`. Solo guarda cuando las preguntas obligatorias visibles están respondidas. Si falta alguna, la pestaña muestra qué falta y lo escrito no entra al borrador. No hay botón Guardar. (`SEG/_components/ficha/answers.ts` · `useAnswers`)
- Las pestañas quedan montadas para no perder lo escrito. Las que tienen cambios se marcan. (`SEG/_components/ficha/sheet-tabs.ts` · `SHEET_TABS`, `changedTabs`)
- El seguimiento no oncológico vigente se precarga en el borrador al abrir la pantalla. (`follow-up-content.tsx` · `FollowUpContent`)
- Los diálogos de acciones derivadas solo llenan el borrador. La creación real ocurre al completar. (`SEG/_components/derived-action-modals.tsx` · `DerivedActionModal`)
- El intento Contactado se envía al final porque en el backend un intento Contactado completa el seguimiento. (`follow-up-draft-store.ts` · `ContactDraft`)

Hay pocas acciones que sí se escriben al instante, fuera del borrador:

- Los intentos fallidos (No contestó, Número equivocado, Rechazó). (`SEG/_components/follow-up-attempts-panel.tsx` · `FollowUpAttemptsPanel`)
- Los teléfonos y acompañantes de la pestaña Contacto, durante el seguimiento operativo: el payload de `complete` no los admite. Con quién se habla, en cambio, queda en el borrador (`interlocutorId`). En carga histórica todo queda en borrador. (`SEG/_components/ficha/contacto-tab.tsx`)
- La receta adjunta a una línea de tratamiento ya guardada: es un archivo. (`SEG/_components/ficha/tratamientos-tab.tsx`)
- El alta de un acompañante "Otro familiar" al derivar a psicooncología: la cita necesita su id. (`derived-action-modals.tsx` · `PsychoModal`)

Cada una lo dice junto a la acción ("se guarda al momento").
- Las correcciones de un seguimiento cerrado.

## Flujos

### Completar un seguimiento

Es el flujo central del CRM.

```mermaid
flowchart TD
    A[Abrir seguimiento abierto] --> B[Paso 1: Contactar]
    B -->|Intento fallido| B1[POST attempts al instante<br/>backend deja NO_ANSWER]
    B1 --> B
    B -->|Contactado| B2[Queda en borrador contact]
    B2 --> C[Paso 2: Ficha clinica<br/>borrador clinical]
    C --> D[Paso 3: Siguientes pasos<br/>borradores psico, alert, nextFollowUp, reminders]
    D --> E[Nota fija al pie<br/>borrador en sessionStorage]
    E --> F[Pulsar Completar]
    F --> G{Hay intento Contactado<br/>y reenrolamiento completo?}
    G -->|No| X[Error: no se envia nada]
    G -->|Si| H[buildCompletionPayload<br/>arma un solo payload]
    H --> H1[POST /follow-ups/id/complete]
    H1 --> T{Una transaccion en el backend}
    T -->|Falla un paso obligatorio| X2[Rollback: no se guarda nada<br/>el borrador sigue en pantalla]
    T -->|Todo bien| T2[Datos clinicos, alerta, siguiente seguimiento,<br/>reenrolamiento, COMPLETED e intento CONTACTED]
    T2 --> T3[Psicooncologia y recordatorios que fallen<br/>vuelven como avisos]
    T3 --> U[Limpiar borradores e invalidar caches]
    U --> V[Seguimiento cerrado]
    V -.->|si se agendo| W[Nuevo seguimiento SCHEDULED]
```

1. Se cargan el seguimiento, la línea de tiempo, los agentes y el paciente. Si el seguimiento no pertenece al paciente de la URL, se muestra "No encontramos este seguimiento". (`follow-up-content.tsx` · `FollowUpContent`, `MissingFollowUp`)
2. Paso 1, contactar. Un intento fallido se guarda al instante. Un intento Contactado queda en `contact` y habilita "Completar". (`follow-up-attempts-panel.tsx` · `FollowUpAttemptsPanel`)
3. Si el seguimiento es de reenrolamiento, el agente llena el formulario, que se guarda en estado local. (`SEG/_components/reenrollment-form.tsx` · `ReenrollmentForm`)
4. Paso 2, ficha clínica. Cada pestaña llena `clinical`. (`SEG/_components/ficha/clinical-sheet.tsx`)
5. Paso 3, siguientes pasos. Los modales llenan `psico`, `alert`, `nextFollowUp` o `reminders`. (`SEG/_components/follow-up-actions.tsx` · `DerivedActionsCard`)
6. La nota va en una barra fija al pie. (`follow-up-actions.tsx` · `NotesDock`)
7. "Completar" abre un diálogo con el resumen de lo que se guardará. Al confirmar corre `complete`. (`SEG/_components/follow-up-status-confirmation-dialog.tsx` · `FollowUpStatusConfirmationDialog`; `SEG/_lib/pending-summary.ts` · `pendingSummary`)
8. `complete` valida que exista el intento Contactado y que el reenrolamiento esté completo. (`follow-up-content.tsx` · `complete`)
9. `buildCompletionPayload` arma un único payload con todo el borrador, la nota, el interlocutor, el intento CONTACTED y, si aplica, el reenrolamiento. Las validaciones del borrador (tiempos, duraciones, diagnóstico formal) fallan aquí, antes de enviar nada. (`SEG/_lib/commit-follow-up-drafts.ts` · `buildCompletionPayload`)
10. `POST /follow-ups/{id}/complete` lo guarda en una sola transacción del backend, en este orden: detalles y datos sociales; correcciones de diagnóstico y luego diagnósticos nuevos; tratamientos (los que apuntan a un diagnóstico en borrador usan `diagnosisDraftId`); derivaciones y notas sociales; reporte de síntomas; resultado de la búsqueda diagnóstica; seguimiento no oncológico; seguro, SIS, antecedentes y direcciones; alerta; cita de psicooncología; siguiente seguimiento; recordatorios; reenrolamiento; estado COMPLETED con nota e interlocutor; intento CONTACTED. (`followUpsApi.complete`; `fpc-backend` · `FollowUpCompletionService`)
11. Si falla un paso obligatorio, se revierte la transacción y el borrador queda disponible para reintentar. Al completar desde dos pestañas, la transacción reserva la fila del seguimiento, rechaza el segundo cierre con un conflicto y el frontend refresca la ficha. (`fpc-backend` · `FollowUpCompletionService`)
12. La cita de psicooncología y cada recordatorio son opcionales: si fallan se descartan solos y vuelven en `warnings`, que se muestran como avisos. (`follow-up-content.tsx` · `complete`; `fpc-backend` · `optionalStep`)
13. Se limpia el store y se invalidan las consultas relacionadas. (`useFollowUpDraftStore` · `reset`; `follow-up-content.tsx` · `refreshAfterFollowUpUpdate`)

Por qué este orden:

- Las correcciones de diagnóstico van primero porque un REPLACE posterior del mismo lote retira su objetivo. (`fpc-backend` · `FollowUpCompletionService`)
- Las correcciones envían los campos vacíos como `null`, para poder borrarlos. (`commit-follow-up-drafts.ts` · `diagnosisCorrectionInput`)
- La edición de un seguimiento no oncológico no admite `followUpId`: el registro ya pertenece a su seguimiento.
- El cierre con la nota va antes que el intento Contactado, porque ese intento ya no cambia el estado.
- Un registro clínico queda ligado al `followUpId` del seguimiento.

### Notas del seguimiento social

El ticket #56 retira de la pestaña **Social** los campos de texto libre para Derivación a trabajo social, Carnet CONADIS y FISSAL. Las notas ya registradas se consultan en la actividad de la ficha del paciente.

**TODO (#56)** — Definir dónde y cómo se registrarán los avances de Derivación a trabajo social, Carnet CONADIS y FISSAL, y si se vincularán con las derivaciones y beneficios existentes.

### Edición de antecedentes

En **Antecedentes** se pueden editar todos los campos de comorbilidades, limitaciones y antecedentes familiares. Antes de completar se puede reabrir la corrección o quitarla para recuperar el valor anterior. Se conservan los campos obligatorios. El cierre registra la ficha completa junto con los demás antecedentes y la respuesta sobre psiquiatría. El seguimiento anterior conserva su versión. Si cambió la ficha base mientras se preparaba la corrección, el cierre se revierte para evitar sobrescribir cambios de otro agente.

### Perfil socioeconómico y familiar

En el seguimiento, el ticket #57 reemplaza la pestaña **Social** por **Perfil socioeconómico y familiar**. El perfil reúne lengua materna, grado de instrucción, trabajo, ayuda económica y uso de cocina a leña, seguidos de las preguntas sobre hijos y violencia intrafamiliar. Los datos de beneficios y zonificación ya guardados se conservan. La carga histórica sigue permitiendo registrar el abandono del programa cuando corresponde.

**¿Tiene hijos?** permite indicar una cantidad positiva o elegir **No indica** si la persona confirma que tiene hijos sin dar la cifra. Responder **No** registra cero. Los conteos existentes se siguen mostrando como respuesta a la pregunta, y los registros sin información conservan la pregunta sin responder.

### Beneficios SEPA

La pestaña agrupa transporte, albergue, nutrición, psicooncología, charlas y talleres y canales de WhatsApp. Transporte y albergue reutilizan las respuestas y los proveedores guardados. El termómetro es de lectura y muestra el puntaje del enrolamiento más reciente que lo registró. Se pueden seleccionar ambos GAM y ambos canales.

En cada seguimiento se puede registrar si el paciente asistió a alguna charla o taller. Una respuesta afirmativa admite varias actividades con su nombre y fecha. El historial reúne las actividades de los seguimientos previos y permite consultar la asistencia registrada con el formulario anterior. El guardado ocurre junto con el seguimiento, también en carga histórica. El indicador de asistencia cuenta a cada paciente que tenga una asistencia anterior o una actividad con fecha dentro del corte.

### Guardar nota y salir, cancelar

1. "Guardar nota y salir" envía solo la nota si cambió, borra su borrador y vuelve a la ficha. El seguimiento sigue abierto. Los demás borradores se pierden. (`follow-up-content.tsx` · `saveAndExit`)
2. "Cancelar" pide confirmación y marca el seguimiento CANCELLED con la nota. Descarta todos los borradores. (`follow-up-content.tsx` · `discard`)
3. El agente no marca "No contestó" a mano. Lo deja el backend al registrar un intento fallido. (`follow-up-attempts-panel.tsx`)

### Reprogramar

```mermaid
flowchart TD
    A[Boton Reprogramar] --> B{Estado}
    B -->|SCHEDULED o NO_ANSWER| C[PATCH scheduledAt<br/>NO_ANSWER vuelve a SCHEDULED]
    B -->|OVERDUE o CANCELLED| D[POST reschedule<br/>crea seguimiento nuevo enlazado]
```

1. El botón aparece si el usuario puede actuar y el seguimiento no tiene `nextFollowUpId`. (`SEG/_lib/follow-up-reschedule.ts` · `canRescheduleFollowUp`)
2. El modal ofrece atajos (mañana, 3 días, 1 semana, 2 semanas, 1 mes) a la misma hora del original, o a las 9:00. También hay un selector de fecha y hora. (`SEG/_components/follow-up-reschedule-panel.tsx` · `FollowUpRescheduleModal`)
3. La fecha debe ser futura. Se valida al enviar.
4. SCHEDULED y NO_ANSWER cambian de fecha. OVERDUE y CANCELLED crean un seguimiento nuevo enlazado. (`follow-up-reschedule.ts` · `REPLACEABLE`; `followUpsApi.reschedule`)
5. Un seguimiento ya reprogramado muestra un enlace al nuevo y no ofrece reprogramar.

### Corregir un seguimiento cerrado

1. "Editar seguimiento" cambia el estado (Completado, No contestó, Cancelado) y la nota. Pide confirmación si el estado cambia. (`follow-up-closed-view.tsx` · `FollowUpClosedView`; `follow-up-content.tsx` · `saveEdit`)
2. La fecha de cierre se fija solo al pasar a COMPLETED.
3. Los diagnósticos y tratamientos vigentes se corrigen desde sus modales. Se guardan al instante y quedan ligados a este seguimiento. (`follow-up-content.tsx` · `correctDiagnosisMutation`, `correctTreatmentMutation`)

### Reportar una incidencia desde el seguimiento

1. Solo el agente ve la tarjeta "Reportar incidencia". (`follow-up-actions.tsx` · `DerivedActionsCard`)
2. El formulario usa las preguntas compartidas con Alertas. (`src/lib/alert-questions.ts` · `alertGroups`)
3. Queda en `alert`. Al completar se crea con `followUpId`, paciente e interlocutor del seguimiento. (`alertsApi.create`)

### Registrar o actualizar una incidencia del paciente

1. En un seguimiento abierto de un paciente enrolado, el equipo que tiene permiso para completarlo abre **Incidencias de pacientes** en **Acciones de este seguimiento**.
2. La ficha aporta el nombre, documento, edad, seguro vigente, teléfono, diagnósticos vigentes y tratamientos activos. Se consultan los datos actuales del paciente.
3. Para una nueva incidencia se registran el centro de atención, la historia clínica (HC), el estado actual del paciente, el último acto médico, el contexto y las principales necesidades de apoyo. En un seguimiento posterior se puede abrir una incidencia del mismo paciente y preparar un comentario.
4. El alta y el comentario se guardan al completar el seguimiento y cada entrada registra su autor y el seguimiento de origen. Un comentario sobre una incidencia cerrada no se guarda.
5. La lista del menú bajo **Alertas** se filtra por estado. ADMIN, AGENT y FOUNDATION pueden pasar una incidencia a revisión. ADMIN y FOUNDATION pueden cerrarla. El cierre conserva el historial y bloquea comentarios nuevos.

### Derivar a psicooncología desde el seguimiento

1. El modal pide beneficiario (paciente, acompañante u "Otro familiar"), voluntario activo, horario libre futuro, modalidad, enlace de Zoom y recordatorio. (`derived-action-modals.tsx` · `PsychoModal`)
2. Al cambiar de voluntario se limpia el horario.
3. "Otro familiar" crea el acompañante al instante. No es borrador.
4. Al completar se crea la cita. (`psychooncologyAppointmentsApi.create`)

### Agendar siguiente seguimiento y recordatorios

1. Siguiente seguimiento: fecha, hora, canal, motivo, notas y, para ADMIN y FOUNDATION, agente responsable. Un AGENT usa el suyo. Al completar se crea con `scheduleNext`. (`derived-action-modals.tsx`; `follow-up-content.tsx` · `nextFollowUpAgentId`)
2. Recordatorio: tipo cita médica o genérico. La cita médica pide especialidad. Se asigna al agente del seguimiento, no a quien lo crea. (`commit-follow-up-drafts.ts` · `buildCompletionPayload`)

### Ciclo de vida de una alerta

```mermaid
stateDiagram-v2
    [*] --> REPORTED: crear (AGENT)
    REPORTED --> IN_REVIEW: Pasar a revision
    REPORTED --> RESOLVED: Marcar resuelta (ADMIN o FOUNDATION, nota)
    IN_REVIEW --> RESOLVED: Marcar resuelta (ADMIN o FOUNDATION, nota)
    RESOLVED --> [*]
```

1. Se crea desde un seguimiento o desde "Reportar incidencia" en `/alertas`. Solo el AGENT puede; la API responde 403 a los demás. (`alerts-content.tsx` · `AlertsContent`; `src/pages/alertas/_components/report-alert-modal.tsx`; `use-alerts.ts` · `useCreateAlert`)
2. La lista trae todas las alertas y filtra en el cliente por estado, severidad y establecimiento. Los filtros viven en la URL. Por defecto se ve REPORTED. (`src/pages/alertas/_lib/alert-filters.ts` · `readAlertFilters`, `writeAlertFilters`, `matchesAlert`)
3. En el detalle, "Pasar a revisión" cambia a IN_REVIEW. "Marcar resuelta" pide nota y la ven ADMIN y FOUNDATION. (`src/pages/alertas/_components/alert-detail-modal.tsx` · `AlertDetailModal`; `use-alerts.ts` · `useReviewAlert`, `useResolveAlert`)
4. El panel de gestión permite derivar a una entidad del catálogo `alert_derivation_entity`, vincular el reporte de otro paciente, ver y avisar a pacientes afectados, y generar un resumen con IA. Si la alerta está resuelta, no se deriva ni se vinculan reportes. (`src/pages/alertas/_components/alert-manage-panel.tsx`)
5. El historial es una línea de tiempo. El usuario agrega comentarios con el título fijo "Avance de gestión". (`src/pages/alertas/_components/alert-history.tsx`; `use-alert-timeline.ts` · `useAddAlertEvent`)

### Citas médicas

El calendario, la tabla y los conteos usan todas las páginas de `GET /medical-appointments`. La API ordena por fecha de cita, fecha de creación e ID para mantener el orden entre páginas. (`src/api/medical-appointments.ts` · `list`)

1. La pantalla carga todas las citas sin filtros. (`src/pages/citas/_hooks/use-medical-appointments.ts` · `useMedicalAppointments`)
2. Los filtros Todas, Con hoja de referencia y Sin hoja de referencia (con su conteo) filtran el calendario y la tabla. (`citas-page.tsx`)
3. El calendario agrupa por fecha de cita; las citas sin fecha no se dibujan y se avisa cuántas hay "por confirmar". La tabla suma buscador. (`src/pages/citas/_components/appointment-calendar.tsx`, `appointment-table.tsx`)
4. "Agendar Cita" pide paciente, especialidad, hospital, fecha, hora, próxima cita, hoja de referencia, SEPA, recordatorio y dificultades. (`src/pages/citas/_components/create-appointment-dialog.tsx`; `useCreateMedicalAppointment`)
5. "Editar" exige el motivo del cambio. La especialidad no se cambia. Vaciar "Referido a", "Dificultades" o la próxima cita los borra (se envía `null`); un campo no tocado no se envía. (`src/pages/citas/_components/edit-appointment-dialog.tsx`; `_lib/appointment-rules.ts` · `clearableValue`)
7. La pantalla usa el design system (`src/components/ds/`).
6. En el detalle de una cita, "Enviar Recordatorio" hace un `fetch` directo a un webhook externo con los datos de la cita. No pasa por `src/api`. (`appointment-calendar.tsx` · `REMINDER_WEBHOOK`)

## Reglas de negocio

Seguimiento: acceso y modo

- Solo ADMIN, FOUNDATION y AGENT gestionan seguimientos. Un AGENT solo actúa sobre los suyos. (`follow-up-content.tsx` · `canManage`, `canAct`)
- Si un AGENT abre el seguimiento de otro agente, lo ve en solo lectura con un aviso. (`follow-up-header.tsx` · `FollowUpHeader`)
- El modo de registro solo aparece si el seguimiento está abierto y el usuario puede actuar. (`follow-up-content.tsx` · `isOpen`)
- Un prospecto (paciente UNENROLLED) no tiene ficha clínica. Solo se registra contacto y nota, y se le pide enrolarlo. (`follow-up-content.tsx` · `isProspect`)
- Un seguimiento de propósito REENROLLMENT de un paciente inactivo registra el reenrolamiento al completar. Un fallecido no se reenrola (ticket 31) y cierra como uno normal. (`follow-up-content.tsx` · `registersReenrollment`)
- El reenrolamiento exige motivo, punto de ingreso, situación de salud (cáncer diagnosticado o signos y síntomas), subcategoría si es cáncer, y confirmar que se revisaron los datos de contacto. (`SEG/_lib/reenrollment.ts` · `reenrollmentMissing`, `toReenrollmentInput`)

Seguimiento: completar y cerrar

- Para completar es obligatorio haber registrado un intento Contactado. (`follow-up-content.tsx` · `complete`)
- Los intentos fallidos se guardan al instante. El backend deja el seguimiento en No contestó.
- Tras un intento fallido por llamada, el canal sugerido pasa a WhatsApp. (`follow-up-attempts-panel.tsx`)
- Con el contacto ya hecho o el seguimiento cerrado, el formulario de intento se oculta.
- Cancelar guarda solo la nota y descarta ficha y acciones en borrador. (`follow-up-status-confirmation-dialog.tsx`)
- El interlocutor ("Habló con") por defecto es el del seguimiento o el paciente. Las opciones son el paciente y sus acompañantes. Solo se envía si el usuario eligió otro, desde "Habló con" o desde la pestaña Contacto. (`follow-up-draft-store.ts` · `setInterlocutor`)
- El seguimiento no oncológico vigente se precarga, pero solo se envía si el agente lo cambió; sin cambios no cuenta como borrador. (`clinical-drafts.ts`, `commit-follow-up-drafts.ts`)
- Si se quita un diagnóstico nuevo que tiene tratamientos en borrador asociados, se pide confirmación; esos tratamientos quedan marcados y hay que asociarlos a otro diagnóstico antes de completar. (`clinical-drafts.ts` · `orphanTreatmentDrafts`)
- El siguiente seguimiento necesita agente: "Completar" espera a que carguen los agentes y, si faltara, avisa en vez de descartarlo. (`commit-follow-up-drafts.ts` · `buildCompletionPayload`)
- Al corregir el estado de un seguimiento cerrado, la confirmación habla solo de estado y nota, no de borradores. (`follow-up-status-confirmation-dialog.tsx`)
- Solo se corrigen diagnósticos y tratamientos vigentes. Los históricos solo se consultan.

Ficha clínica

- Una pestaña solo guarda en el borrador si sus obligatorias visibles están respondidas. (`ficha/answers.ts` · `complete`)
- Las preguntas de atención primaria vía SEPA solo se hacen si en el último enrolamiento el paciente no estaba en consultas ni en tratamiento, o no hay enrolamiento. (`ficha/clinical-sheet.tsx`; `ficha/sintomas-tab.tsx`)
- Si el paciente se enroló ya con cáncer, no hay búsqueda diagnóstica que cerrar. (`ficha/busqueda-section.tsx`)
- Resultado de la búsqueda: "Cáncer encontrado" pide subcategoría, diagnóstico formal y fecha. "Cáncer descartado" y "Sospecha" piden la fecha del hecho. La sospecha pide el posible diagnóstico. (`ficha/busqueda-section.tsx`)
- En Síntomas, "no oncológico" se registra como descarte y "posible diagnóstico" como sospecha. Se pueden marcar ambos y gana la sospecha. Se guardan como seguimiento no oncológico, no en el reporte de síntomas. (`ficha/sintomas-tab.tsx`)
- Con sospecha, el paciente sigue en signos y síntomas. Con descarte, pasa a control anual.
- Un diagnóstico no oncológico con controles exige especialidad y periodicidad. Con alta exige el motivo. Una próxima consulta exige especialidad (lo pide el backend).
- Un diagnóstico nuevo puede ser adicional (PARALLEL) o reemplazar uno activo (REPLACE). La corrección (EDIT) exige motivo. (`ficha/diagnostico-tab.tsx`; `SEG/_components/clinical-drafts.ts` · `DiagnosisDraft`)
- Tiempo de espera del diagnóstico: si no lo recuerda, se envía el valor fijo. Si lo informó, ese. Con fecha de síntomas y de diagnóstico sin editar, lo calcula el backend. (`commit-follow-up-drafts.ts` · `diagnosisWaitTime`)
- Tratamiento: una cirugía no lleva frecuencia, sesiones ni programa. La quimioterapia suma vía. REPLACE exige elegir la línea a actualizar. (`ficha/treatment-config.ts`; `commit-follow-up-drafts.ts` · `treatmentCreateInput`)
- Un tratamiento puede apuntar a un diagnóstico en borrador del mismo lote. Se enlaza con un id marcador. (`clinical-drafts.ts` · `draftDiagnosisOptionId`, `isDraftDiagnosisOptionId`, `draftDiagnosisIdFromOption`)
- Derivaciones sociales: FISSAL solo con seguro SIS (cuenta el del borrador). CONADIS solo si no tiene carnet. Los canales de reclamo salen del seguro del paciente. (`ficha/derivaciones-tab.tsx`)
- La afiliación se separa en SIS (o sin seguro) y EsSalud. Cada una alimenta su indicador SEPA. (`ficha/seguro-tab.tsx`)
- En la carga histórica el contacto queda en borrador y se ofrece el abandono del programa, que da de baja al paciente con esa fecha. (`ficha/contacto-tab.tsx`, `ficha/social-tab.tsx`)
- Las duraciones con valor sin unidad abortan el commit. Una nota diagnóstica CONFIRMED sin diagnóstico formal, o SUSPECTED sin posible diagnóstico, también. (`commit-follow-up-drafts.ts`)
- La consulta médica del enrolamiento de signos y síntomas queda en una cita. Para precargarla se toma la primera consulta registrada. La siguiente consulta no se arrastra, porque ya quedó agendada. (`SEG/_components/clinical-symptom-draft.ts`)

Acciones derivadas

- La incidencia exige título de 3 o más caracteres y descripción de 5 o más. Severidad por defecto: MEDIUM. (`derived-action-modals.tsx`)
- El siguiente seguimiento no puede tener fecha anterior a hoy. Por defecto: canal CALL, motivo FOLLOW_UP, 10:00.
- El recordatorio exige fecha y hora futuras. Si es cita médica, la descripción por defecto es "Cita: <especialidad>".
- Psicooncología: solo voluntarios activos y horarios AVAILABLE futuros. Recordatorio por defecto "1 día antes".
- Si no hay agente responsable, el siguiente seguimiento no se crea. (`commit-follow-up-drafts.ts` · `buildCompletionPayload`)

Alertas

- Estados: REPORTED, IN_REVIEW y RESOLVED. Resolver exige nota y lo hacen ADMIN y FOUNDATION. (`alert-copy.ts` · `alertStatusChip`; `alert-detail-modal.tsx`)
- Derivar exige entidad activa del catálogo y nota. (`alert-manage-panel.tsx`)
- Avisar a pacientes por correo pide confirmación. Si el correo no está configurado, se copia el texto a mano.
- El "Contexto del paciente" de la incidencia es solo para el equipo y no va en el correo al hospital. (`src/lib/alert-questions.ts` · `alertGroups`)
- Las alertas de carga histórica muestran solo la fecha. Solo se conoce el día y se guardan a mediodía; mostrar la hora la inventaría. (`alert-copy.ts` · `formatAlertDate`)
- La lista se ordena por fecha de creación descendente. La antigüedad es relativa. (`alert-copy.ts` · `relativeAge`)
- Los conteos por estado respetan los otros filtros. (`alert-filters.ts` · `countByStatus`)
- Una alerta abierta del paciente aparece como aviso en la cabecera del seguimiento. (`src/pages/pacientes/[id]/_hooks/use-patient-alerts.ts`)

Citas médicas

- Cada cita dura 30 minutos. Se agenda de 08:00 a 18:00 en pasos de 30. (`create-appointment-dialog.tsx`, `appointment-calendar.tsx`)
- Solo se agendan citas para pacientes del segmento CARE. (`create-appointment-dialog.tsx`)
- Paciente, especialidad, fecha y hora son obligatorios: el recordatorio se calcula con la fecha y la hora. La fecha no puede ser pasada ni hoy con una hora que ya pasó; las citas anteriores se cargan desde la carga histórica. Con anticipación personalizada se exige fecha y hora del recordatorio. (`_lib/appointment-rules.ts` · `appointmentScheduleIssue`)
- Por defecto: recordatorio "1 día antes" por correo y primera consulta en falso.
- Editar una cita exige motivo del cambio y no permite cambiar la especialidad (el backend lo prohíbe). La API devuelve la hora como HH:mm:ss y el formulario usa HH:mm. (`edit-appointment-dialog.tsx`)
- Una cita sin fecha se muestra "Por confirmar" en la tabla. (`appointment-table.tsx` · `displayDate`)
- "Con hoja" cuenta `hasReferralSheet === true`. "Sin hoja" cuenta falso o nulo. (`citas-page.tsx`)

Encuestas y recordatorios (etiquetas)

- Tipos de encuesta: Enrolamiento, 3 meses, Psicooncología, Charla y Navegación SEPA. (`src/lib/survey-labels.ts` · `SURVEY_TYPE_LABELS`)
- La calificación va de 1 a 5. 0 significa "No indica" y no cuenta en promedios. Verde si es 4 o más, ámbar si es 3, rojo si es menor. (`survey-labels.ts` · `surveyRatingLabel`, `surveyAnswerTone`)
- La navegación SEPA se responde Sí mucho, Sí un poco o No (rojo). (`survey-labels.ts` · `SURVEY_NAVIGATION_LABELS`)
- Un recordatorio de cita médica admite anticipación (2 h, 1 día, personalizada) y canal (correo, manual). Uno genérico solo admite canal. (`src/lib/reminder-labels.ts` · `reminderScheduleInput`, `reminderLeadLabels`)

## Datos y estado

Endpoints principales

- Seguimientos: `GET|PATCH /follow-ups/{id}`, `POST /follow-ups/{id}/attempts`, `schedule-next`, `reminders`, `reenrollment`, `reschedule`. (`src/api/follow-ups.ts` · `followUpsApi`)
- Alertas: `GET|POST /alerts`, `PATCH /alerts/{id}`, `resolve`, `derive`, `events`, `reports`, `affected-patients`, `ai-summary`. (`src/api/alerts.ts` · `alertsApi`)
- Citas: `GET|POST /medical-appointments`, `PATCH /medical-appointments/{id}`. (`src/api/medical-appointments.ts` · `medicalAppointmentsApi`)
- Psicooncología: `src/api/psychooncology-appointments.ts` · `psychooncologyAppointmentsApi`, `src/api/psychooncology-cycles.ts` · `psychooncologyCyclesApi`.
- Encuestas y recordatorios: `src/api/surveys.ts` · `surveysApi`, `src/api/reminders.ts` · `remindersApi`.
- El commit de borradores también usa `patientsApi`, `nonOncologicalFollowUpsApi` y `alertsApi`.

Estado

- Store de borradores: `useFollowUpDraftStore`. Solo `notesDrafts` se persiste, en `sessionStorage` con la clave `fpc-follow-up-notes`.
- Estado local de `FollowUpContent`: `editing`, `derived`, `isCompleting`, `rescheduling`, `confirmation`, diagnóstico y tratamiento seleccionados o en corrección, `reenrollment`.
- Query keys de seguimiento: `["follow-up", followUpId]`, `["patient-timeline", patientId]`, `["agents"]`, `["patient-summary", patientId]`.
- Al completar o corregir se invalidan: `follow-up`, `patient-timeline`, `patient-follow-ups`, `patient-profile`, `patient-diagnostic-status-current`, `patient-addresses`, `patient-social-notes`, `patient-social-referrals`, `psychooncology-appointments`, `agent-follow-ups`, `patients`, `patient-change-log` y, en segundo plano, `patient-summary`. El resumen con IA tarda varios segundos, por eso no bloquea el guardado. (`follow-up-content.tsx` · `refreshAfterFollowUpUpdate`)
- Alertas: `["alerts", filter]` (15 s), `["alert-events", alertId]` (5 s). Filtros en la URL: `estado`, `severidad`, `establecimiento`.
- Citas: `["medical-appointments"]` (15 s). Al crear o editar también se invalida `["patients"]`. Estado local: modo de vista, filtro KPI, cita en edición y mes visible.

## Dónde tocar

| Quiero cambiar… | Archivo |
| --- | --- |
| El contenido de lo que se envía al completar | `SEG/_lib/commit-follow-up-drafts.ts` · `buildCompletionPayload` |
| El orden y la transacción del cierre | `fpc-backend/src/modules/follow-ups/completion/` |
| Qué se valida o hace al pulsar Completar, Cancelar o Guardar nota | `SEG/_components/follow-up-content.tsx` · `complete`, `discard`, `saveAndExit` |
| Qué guarda el borrador | `SEG/_store/follow-up-draft-store.ts` |
| Los textos del resumen antes de completar | `SEG/_lib/pending-summary.ts` · `pendingSummary` |
| Una pestaña de la ficha clínica | `SEG/_components/ficha/<pestaña>-tab.tsx` y `ficha/sheet-tabs.ts` |
| Los tipos de borrador clínico | `SEG/_components/clinical-drafts.ts` |
| Los modales de psicooncología, alerta, siguiente seguimiento y recordatorio | `SEG/_components/derived-action-modals.tsx` |
| Intentos de contacto | `SEG/_components/follow-up-attempts-panel.tsx` |
| Reglas de reprogramación | `SEG/_lib/follow-up-reschedule.ts`, `SEG/_components/follow-up-reschedule-panel.tsx` |
| Reenrolamiento | `SEG/_lib/reenrollment.ts`, `SEG/_components/reenrollment-form.tsx` |
| Vista de un seguimiento cerrado | `SEG/_components/follow-up-closed-view.tsx` |
| Etiquetas de estado, tipo y propósito | `src/lib/follow-up-labels.ts` |
| Preguntas de una incidencia | `src/lib/alert-questions.ts` · `alertGroups` |
| Filtros y textos de alertas | `src/pages/alertas/_lib/alert-filters.ts`, `alert-copy.ts` |
| Gestión de una alerta (derivar, vincular, avisar) | `src/pages/alertas/_components/alert-manage-panel.tsx` |
| Quién puede resolver una alerta | `src/pages/alertas/_components/alert-detail-modal.tsx` |
| Calendario o tabla de citas | `src/pages/citas/_components/appointment-calendar.tsx`, `appointment-table.tsx` |
| Formulario de cita | `src/pages/citas/_components/create-appointment-dialog.tsx`, `edit-appointment-dialog.tsx` |
| Etiquetas de encuestas | `src/lib/survey-labels.ts` |
| Etiquetas de recordatorios | `src/lib/reminder-labels.ts` |
