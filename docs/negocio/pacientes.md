# Pacientes

Este módulo muestra a las personas en seguimiento y su ficha clínica y social. Permite buscarlas, filtrarlas, darlas de baja, reenrolarlas y gestionar seguimientos, recordatorios, acompañantes, psicooncología, documentos y derivaciones.

Rutas relativas a `src/pages/pacientes/` salvo que se indique. `[id]` es `src/pages/pacientes/[id]`.

## Pantallas
| Ruta | Roles | Para qué |
| --- | --- | --- |
| `/pacientes` | ADMIN, AGENT, FOUNDATION, VOLUNTEER (la ruta no lleva `RoleGuard`) | `_components/patients-content.tsx` despacha por rol: el VOLUNTEER ve "Mis Pacientes"; el resto ve el listado general. |
| `/pacientes` (listado general) | ADMIN, AGENT, FOUNDATION | `_components/admin-patients-content.tsx`: tabla paginada de 50 en 50 con búsqueda, toggles de estado, panel de filtros y chips. La fila abre la ficha. |
| `/pacientes` (voluntario) | VOLUNTEER | `_components/volunteer-patients-content.tsx`: próximas sesiones de psicooncología y tarjetas de sus pacientes. |
| `/pacientes/:id` | ADMIN, AGENT, FOUNDATION, VOLUNTEER (sin `RoleGuard`) | `[id]/_components/patient-detail-content.tsx`: cabecera (identidad, estado, alertas, acciones) y pestañas controladas por `?tab=`. |
| `/pacientes/:id/seguimientos/:followUpId` | según el router | Detalle de un seguimiento. Pertenece al dominio de seguimientos. |

### Pestañas de la ficha y quién edita qué

```mermaid
flowchart TD
  F["Ficha /pacientes/:id"] --> R["resumen"]
  F --> S["seguimiento"]
  F --> P["psicooncologia"]
  F --> RC["recordatorios"]
  F --> A["acompanantes"]
  F --> D["documentos"]

  R --> R1["Lectura: todos los roles"]
  R --> R2["Editar perfil: canEdit"]
  R --> R3["Historial de cambios: solo ADMIN"]

  S --> S1["Lectura: todos los roles"]
  S --> S2["Agendar: canEdit"]

  P --> P1["VOLUNTEER: solo sus sesiones"]
  P --> P2["Gestionar: canEdit"]
  P --> P3["Registrar resultado: voluntario dueño"]

  RC --> RC1["Lectura: todos los roles"]
  RC --> RC2["Crear, editar, completar, descartar: canEdit"]

  A --> A1["Lectura: todos los roles"]
  A --> A2["Alta, edición, enrolar, charlas: canEdit"]

  D --> D1["Pestaña visible: ADMIN, FOUNDATION, AGENT con canEdit"]
  D --> D2["Subir, ver, descargar, archivar"]
```

`canEdit` es verdadero solo si el rol es ADMIN, FOUNDATION o AGENT y el backend devuelve `canEdit` en el detalle. El agente solo edita los pacientes que enroló o que se le asignaron en la carga histórica. El VOLUNTEER nunca edita. (`[id]/_hooks/use-can-edit-patient.ts` · `useCanEditPatient`)

## Flujos

### Listado de pacientes (admin, agente, fundación)
1. Los filtros se leen de la URL (`q`, `estado`, `fase`, `subcategoria`, `diagnostico`, `hospital`, `departamento`, `seguimiento`, `edad`, `acompanante`). (`_lib/patient-filters.ts` · `readPatientFilters`)
2. Todos los filtros viajan al backend en una sola consulta paginada: `limit` 50 y `offset` según `?page=`. Cambiar cualquier filtro borra `page` y vuelve a la página 1. (`_components/admin-patients-content.tsx` · `AdminPatientsContent`; `_lib/patient-filters.ts` · `toListFilters`)
3. Las opciones del panel (diagnóstico, hospital, departamento) y los conteos de estado salen de `GET /patients/facets`, con los mismos filtros menos el estado. (`_hooks/use-patients.ts` · `usePatientFacets`; `_lib/patient-filters.ts` · `toFacetFilters`)
4. La tabla conserva la página anterior mientras llega la nueva (`keepPreviousData`). El orden por columna se aplica solo a las 50 filas de la página. (`_hooks/use-patients.ts` · `usePatientsPage`; `_components/patients-table.tsx`)
5. Clic en una fila lleva a `/pacientes/<id>`.
6. La búsqueda escribe `q` con debounce de 250 ms y `replace`. (`_components/patients-filters.tsx` · `PatientsFilters`)

Endpoints: `GET /patients` y `GET /patients/facets`. (`src/api/patients.ts` · `patientsApi.list`, `patientsApi.facets`)

`usePatients` (descarga todas las páginas de 100 en 100) queda solo para selectores que necesitan el universo completo: el diálogo de nueva cita y el reporte de alertas.

### Mis Pacientes (voluntario)
1. Se obtiene el `volunteerId` del voluntario. (`_components/volunteer-patients-content.tsx` · `useVolunteerProfile`)
2. Se listan sus citas de psicooncología y se conservan las SCHEDULED, COMPLETED, OVERDUE y NO_SHOW.
3. Por cada paciente distinto se pide su detalle en paralelo. (`src/api/patients.ts` · `patientsApi.getById`)
4. Se muestran "Próximas sesiones" y "Todos mis pacientes".

### Baja de paciente
```mermaid
flowchart TD
  A["Ficha del paciente"] --> B{"role PATIENT y canEdit?"}
  B -- no --> X["Sin acciones"]
  B -- si --> C{"Fallecido?"}
  C -- si --> X
  C -- no --> D{"Estado de actividad"}
  D -- "ACTIVE o REACTIVE" --> E["Dar de baja"]
  D -- INACTIVE --> F["Reenrolar"]
  E --> G["Motivo y seguimiento opcional"]
  G --> H["PATCH deactivate"]
  F --> I{"Rol"}
  I -- AGENT --> J["Se autoasigna"]
  I -- "ADMIN o FOUNDATION" --> K["Elige agente"]
  J --> L["POST follow-ups: REENROLLMENT"]
  K --> L
```
1. `PatientActivityActions` aparece solo con `patient.role === "PATIENT"` y `canEdit`. (`[id]/_components/patient-activity-actions.tsx` · `PatientActivityActions`)
2. "Dar de baja" abre `DeactivateModal` con motivo (voluntario, no ubicable, fallecido, transferido). El fallecimiento exige fecha. (`patient-activity-actions.tsx` · `DeactivateModal`)
3. Se llama a `PATCH /patients/{id}/deactivate` y se invalidan `patient-profile`, `patients` y `patient-change-log`. (`src/api/patients.ts` · `patientsApi.deactivate`)

### Reenrolamiento de un inactivo
1. "Reenrolar" aparece si el paciente está INACTIVE, no fallecido y hay `canEdit`.
2. El AGENT crea el seguimiento directo; ADMIN y FOUNDATION eligen agente en un modal.
3. Se crea un seguimiento CALL con propósito REENROLLMENT, programado para ahora. (`_hooks/use-start-reenrollment.ts` · `useStartReenrollment`)
4. La app navega al seguimiento, donde se registra el motivo.

Este es el único camino para reactivar. El backend ya no tiene reactivación directa.

### Enrolar un prospecto desde la ficha
1. Con estado UNENROLLED y `canEdit`, la cabecera muestra "Enrolar". Solo ADMIN y AGENT pueden entrar a `/enrolamiento`.
2. `enroll` reinicia el store del wizard, precarga el borrador y navega a `/enrolamiento`. (`[id]/_components/patient-detail-content.tsx` · `enroll`; `[id]/_utils/build-enrollment-prefill.ts` · `buildEnrollmentPrefill`)
3. La categoría del wizard se fija solo con la fase CANCER_DIAGNOSIS o SIGNS_AND_SYMPTOMS.

### Agendar seguimientos
1. "Agendar seguimiento" lleva a `?tab=seguimiento&agendar=1`. La pestaña abre el diálogo si hay `canEdit`. (`[id]/_components/seguimiento-tab.tsx` · `SeguimientoTab`)
2. El diálogo admite varias filas (tipo, motivo, fecha, hora, notas). Cada una debe ser futura. (`[id]/_components/schedule-follow-ups-dialog.tsx` · `ScheduleFollowUpsDialog`)
3. ADMIN y FOUNDATION eligen agente; el AGENT usa el suyo.
4. Se envía en lote. El interlocutor es el acompañante de contacto principal o el propio paciente. (`src/api/follow-ups.ts` · `followUpsApi.createBatch`)

### Acompañantes
1. Alta: persona (nombre, DNI, nacimiento, género, celulares, correo) y relación (parentesco, rol de contacto, informante, cuidador). (`[id]/_components/acompanantes-tab.tsx` · `AcompanantesTab`)
2. Edición: primero se guardan los datos de la persona y luego el vínculo.
3. "Enrolar como paciente" crea un prospecto con los datos del acompañante y abre su ficha. (`src/api/patients.ts` · `patientsApi.convertCompanionToPatient`)
4. Charlas de interés: alta y baja por acompañante. (`src/api/talk-interests.ts` · `talkInterestsApi`)

### Documentos
1. Subir: archivo (pdf, doc, docx, jpg, jpeg, png, webp, máximo 10 MB) y tipo. (`[id]/_components/patient-document-upload-dialog.tsx` · `PatientDocumentUploadDialog`)
2. Previsualizar PDF e imágenes y descargar por blob. (`[id]/_components/patient-document-preview-dialog.tsx` · `PatientDocumentPreviewDialog`)
3. Archivar con confirmación. Un archivado no se descarga.

Endpoints en `src/api/patient-documents.ts` · `patientDocumentsApi`.

### Derivaciones
1. Se lista la ruta de atención (origen a destino) con estado y tipo. (`[id]/_components/patient-referrals-section.tsx` · `PatientReferralsSection`)
2. Crear o editar: el destino es obligatorio, el origen no puede igualar al destino y la hoja de referencia es opcional. La hoja se sube antes como documento `REFERRAL_OR_COUNTERREFERRAL`.
3. Eliminar pide confirmación. El documento ya cargado permanece.

Endpoints en `src/api/referrals.ts` · `referralsApi`.

### Recordatorios
1. Crear: tipo (cita médica o genérico), fecha futura, canal (correo o manual), anticipación y agente. (`[id]/_components/reminder-form-dialog.tsx` · `ReminderFormDialog`)
2. Completar: una cita médica abre `CompleteMedicalReminderDialog`; el genérico se completa directo. (`[id]/_components/recordatorios-tab.tsx` · `RecordatoriosTab`)
3. Editar y descartar solo en pendientes y con `canEdit`.

### Psicooncología
1. Se cargan las sesiones del paciente. El VOLUNTEER solo ve las suyas. (`[id]/_components/psico-tab.tsx` · `PsicoTab`)
2. Agendar y reprogramar usan los horarios libres del psicooncólogo. Reprogramar crea una cita nueva. (`[id]/_components/schedule-psychooncology-dialog.tsx` · `SchedulePsychooncologyDialog`)
3. "No se presentó" exige nota y deja la sesión en NO_SHOW. El banner permite marcar inasistencias como gestionadas. (`[id]/_components/unmanaged-no-shows-banner.tsx` · `UnmanagedNoShowsBanner`)
4. Solo el voluntario dueño registra el resultado.

## Reglas de negocio

### Listado
- El VOLUNTEER ve solo pacientes con los que tiene sesiones de psicooncología. (`_components/patients-content.tsx` · `PatientsContent`)
- El listado general muestra solo pacientes en seguimiento: segmento `CARE` y rol `PATIENT`. (`_components/admin-patients-content.tsx` · `AdminPatientsContent`)
- Con algún filtro activo el encabezado muestra "N resultados"; sin filtros, "N en seguimiento". (`admin-patients-content.tsx` · `AdminPatientsContent`)
- El backend aplica todos los filtros y pagina: búsqueda, estado, fase, subcategoría, diagnóstico, hospital (`healthCenterId`, el centro principal de los detalles), departamento, seguimiento, edad (`minAge`/`maxAge`) y acompañante (`hasCompanion`). (`_lib/patient-filters.ts` · `toListFilters`)
- En la URL, `hospital` guarda el id del centro, no su nombre. Un enlace antiguo con nombre no filtra.
- Los conteos Todos, Activos, Reenrolados e Inactivos son los de `facets.activity`: pacientes que cumplen todos los filtros salvo el estado. (`_components/patients-filters.tsx` · `PatientsFilters`)
- Cada lista de opciones (diagnóstico, hospital, departamento) ignora su propio filtro para que la selección actual siga visible. Las etiquetas de diagnóstico vienen del catálogo en el backend.
- Estados de actividad: ACTIVE "Activos", REACTIVE "Reenrolados", INACTIVE "Inactivos". (`_lib/patient-filter-options.ts`)
- Al cambiar la fase se limpia la subcategoría que no le pertenece. "UNASSIGNED" (Sin subcategoría) vale para cualquier fase. (`_lib/patient-filters.ts` · `readPatientFilters`)
- "Último seguimiento" es `latestFollowUp` de la lista. Un seguimiento vencido o agendado usa su fecha programada; el resto, la fecha en que ocurrió o se completó. (`_lib/follow-up-moment.ts`)
- Filtro `followUp` del backend, sobre el último seguimiento (el mismo de `latestFollowUp`): `none` es no tener ninguno, `overdue` es OVERDUE y `scheduled` es SCHEDULED. (`fpc-backend` · `patient-search-filters.ts` · `followUpFilterSql`)
- `stale` ("Sin contacto 30+ días"): hay seguimiento, no está SCHEDULED y su fecha tiene 30 días o más en hora de Lima. La fecha es la programada si está OVERDUE; en otro caso, la de cierre, y si falta, la programada o la de creación.
- Rangos de edad: menor de 18 (`maxAge` 17), 18 a 39, 40 a 59 y 60 o más (`minAge` 60). Sin fecha de nacimiento no calza con ninguno. (`_lib/patient-filter-options.ts`)
- "Con acompañante" es tener al menos un acompañante vinculado (`hasCompanion`).
- Columna "Situación de salud": subcategoría, si no fase, si no "Sin clasificar". (`_components/patients-column-cells.tsx`)
- "Último seguimiento" ordena descendente primero y manda los vacíos al final. (`_components/patients-columns.tsx`)
- Los filtros viven en la URL con `replace`. No se guardan en localStorage.
- Las fechas de calendario (YYYY-MM-DD) se leen en hora local, no en UTC, para que no cambien de día. (`[id]/_components/patient-care-journey-board.tsx`)
- "Próximas sesiones" del voluntario: SCHEDULED u OVERDUE con fecha de hoy o posterior. La sesión 0 se rotula "Sesión extra". (`_components/volunteer-patients-content.tsx`)

### Ficha: permisos y cabecera
- Solo ADMIN, FOUNDATION y AGENT con `canEdit` modifican un paciente. (`[id]/_hooks/use-can-edit-patient.ts` · `useCanEditPatient`)
- Si un AGENT no puede editar, la cabecera avisa quién sí puede hacer cambios. (`[id]/_components/patient-detail-content.tsx` · `PatientDetailContent`)
- La pestaña "Documentos" la ven ADMIN, FOUNDATION y AGENT; VOLUNTEER no, y para él `?tab=documentos` cae a "resumen". Quien no tiene `canEdit` (un AGENT que no es el responsable) la ve en solo lectura: lista, previsualiza y descarga, sin subir ni archivar. (`patient-detail-content.tsx` · `PatientDetailContent`, `patient-documents-tab.tsx`)
- Registrar una encuesta exige `canEdit`: un AGENT que no es el responsable no la registra. (`patient-surveys-section.tsx`)
- Una pestaña desconocida en `?tab=` se trata como "resumen". (`[id]/_lib/patient-tabs.ts` · `getPatientTab`)
- Un paciente que no está ENROLLED se marca "Prospecto". Si además es UNENROLLED y se puede editar, se ofrece "Enrolar" en lugar de "Agendar seguimiento".
- La encuesta del Resumen solo se consulta para pacientes enrolados. (`[id]/_components/ficha/resumen-tab.tsx` · `ResumenTab`)
- Las alertas abiertas (REPORTED o IN_REVIEW) se muestran en la cabecera. (`[id]/_hooks/use-patient-alerts.ts` · `usePatientAlerts`)
- La cabecera dice "en SEPA desde el <fecha>" si hay enrolamiento; si no, "registrado el <fecha>".
- El historial completo de cambios del Resumen es solo para ADMIN. (`[id]/_components/patient-change-log.tsx` · `PatientChangeLog`)
- La edición de perfil requiere `canEdit`. Los "detalles" de procedencia y salud solo aplican con `role === "PATIENT"`. (`[id]/_components/ficha/resumen-data-cards.tsx`; `[id]/_components/patient-profile-dialog.tsx` · `PatientProfileDialog`)

### Baja, fallecimiento y reenrolamiento
- Es fallecido quien tiene motivo de baja DECEASED o `deceasedAt`. (`src/lib/patient-deceased.ts` · `isDeceased`)
- Un fallecido no vuelve al programa: no se reenrola ni se da de baja otra vez, y la ficha lo indica. (`patient-activity-actions.tsx` · `PatientActivityActions`)
- Un inactivo no fallecido ve un aviso para usar "Reenrolar".
- El AGENT se asigna el seguimiento a sí mismo; ADMIN y FOUNDATION eligen a quién.
- La fecha de fallecimiento es obligatoria con el motivo "Fallecido" y solo se envía en ese caso.
- Baja y reenrolamiento aplican solo a `role === "PATIENT"`.

### Datos del paciente
- La edad usa la fecha local. Una fecha futura o inválida da `null`. (`src/lib/patient-age.ts` · `getAge`)
- "Cáncer infantil" es Sí si la edad es menor de 18. (`ficha/resumen-data-cards.tsx`)
- Un menor sin acompañante de contacto principal muestra una advertencia. (`[id]/_components/acompanantes-tab.tsx`)
- Acompañante: el documento se valida por tipo como el del paciente; los teléfonos aceptan dígitos, espacios, `+`, `-` y paréntesis con 6 a 15 dígitos; el correo es opcional pero, si viene, debe tener formato válido. (`_lib/contact-validation.ts`)
- Editar un acompañante solo llama a lo que cambió (persona y/o vínculo). Si la persona se guarda y el vínculo falla, se avisa que la relación no se guardó y se refresca la ficha. (`acompanantes-tab.tsx`)
- El interlocutor por defecto al planificar es el acompañante principal (`contactRole` PRIMARY o `isPrimaryContact`); mientras cargan los acompañantes no se envía. (`seguimiento-tab.tsx`, `_lib/companion-groups.ts` · `isPrimaryContactLink`)
- El contacto de seguimiento es el acompañante con rol PRIMARY o `isPrimaryContact`. Sin él se habla con el paciente. (`[id]/_lib/companion-groups.ts`)
- Cuidador: el acompañante con `isCaregiver`. Si no hay, se usa el contacto de emergencia de los detalles.
- Solo hay un contacto principal por paciente. Si ya existe, la opción desaparece y el alta nueva arranca como SECONDARY. (`acompanantes-tab.tsx`)
- Los datos personales de un acompañante se comparten con todos los pacientes que acompaña.
- Un acompañante ya convertido muestra "Ver su ficha de paciente" y "También es paciente".
- Una charla ya registrada no se ofrece de nuevo.
- Seguro vigente: el marcado `isCurrent`, si no el primero. Afiliación SIS: "Puede afiliarse" o el motivo. (`ficha/resumen-data-cards.tsx`)
- Procedencia: se muestra el país de nacimiento si existe; si no, el departamento.
- La fase y la subcategoría de salud solo se envían si cambiaron. Enviarlas sin cambios las fijaría como manuales. (`patient-profile-dialog.tsx` · `PatientProfileDialog`)
- Al cambiar de fase, la subcategoría anterior deja de aplicar. Sin diagnóstico activo se ocultan las subcategorías oncológicas. (`src/lib/patient-health-subcategory.ts` · `patientHealthSubcategoryPhase`)
- Fase a subcategorías: SIGNS_AND_SYMPTOMS a SIGNS_AND_SYMPTOMS_PATIENT; CANCER_DIAGNOSIS a ACTIVE_TREATMENT, UNDER_CONTROLS, TREATMENT_ABANDONED y PALLIATIVE_NO_ACTIVE_TREATMENT; ANNUAL_CHECKUP a CANCER_RULED_OUT.
- Frecuencia de contacto sugerida: signos y síntomas y tratamiento activo cada 15 días; controles mensual; abandono cada 3 meses; paliativo y descarte entre 3 y 4 semanas. (`src/lib/patient-health-subcategory.ts` · `patientHealthSubcategoryOptions`)

### Diagnósticos, tratamientos y comorbilidades
- El diagnóstico actual es el `isCurrent`. Los anteriores van en "Anteriores" con chip "Histórico". (`ficha/resumen-clinical-cards.tsx`)
- Los registros clínicos se corrigen desde un seguimiento, no desde la ficha.
- El backend versiona los tratamientos: cada actualización inserta una fila con el mismo `seriesId` y marca la anterior `isCurrent: false`. La ficha las agrupa. (`[id]/_lib/treatment-series.ts`)
- Un tratamiento cuya versión actual está en CULMINADO, ABANDONADO, FALLECIDO, NO_APLICA o REMISION va al "Historial de tratamientos". (`treatment-series.ts`)
- Sin situación registrada: vigente es EN_PROCESO; no vigente es CULMINADO.
- En el historial de un tratamiento solo se resaltan los campos que difieren del estado siguiente. (`[id]/_components/treatment-card.tsx`)
- El progreso de sesiones nunca excede lo programado.
- Comorbilidades activas: se toma la última ficha completa de antecedentes y los registros posteriores, con el detalle más reciente por condición. Los nombres corregidos solo se ven en el seguimiento original. (`[id]/_lib/active-comorbidities.ts`)
- Seguimientos no oncológicos: los ACTIVE figuran "Activo"; el resto, "Dados de alta".

### Recorrido de atención
- Cada diagnóstico, tratamiento y cita médica con centro genera eventos. Un tratamiento con origen y receptor distintos genera dos. (`[id]/_lib/patient-care-journey.ts`)
- La fecha del evento es la clínica; si falta, la de registro.
- Hay un "salto" cuando el departamento cambia entre eventos consecutivos.
- El departamento sale del centro de salud. Si no se puede cargar, se muestra "Centro no registrado". (`[id]/_components/patient-care-journey-board.tsx`)
- El mapa usa el GeoJSON estático `/peru-departamentos.geojson`. (`[id]/_lib/use-peru-departments-geojson.ts`; `[id]/_lib/fit-department-projection.ts`)

### Seguimientos, recordatorios y psicooncología
- "Abierto" es SCHEDULED u OVERDUE. (`seguimiento-tab.tsx`)
- Fecha de contacto: un No contestó vale su último intento; uno histórico, su fecha programada; uno operativo sin intentos, cuando se cerró. (`seguimiento-tab.tsx` · `contactDateOf`)
- "Registrar resultado" aparece solo si el seguimiento abierto es de hoy y hay `canEdit`.
- Cada seguimiento nuevo debe ser futuro. (`schedule-follow-ups-dialog.tsx`)
- Motivos de agendado: FIRST_CONTACT, ENROLLMENT, FOLLOW_UP, PSYCHOONCOLOGY_REFERRAL, REENROLLMENT, OTHER. Canales: CALL, WHATSAPP, VIDEO_CALL, EMAIL, IN_PERSON, FACEBOOK. (`[id]/_components/schedule-follow-up-schema.ts`)
- Un recordatorio nuevo siempre es a futuro. Lo pasado se registra en carga histórica. (`reminder-form-dialog.tsx`)
- La anticipación decide cuándo sale el correo automático. Con canal Manual no se pregunta y se envía la de por defecto.
- En un recordatorio de cita médica la especialidad no cambia al editar.
- Completar una cita registra solo qué pasó y las barreras de acceso. (`[id]/_components/complete-medical-reminder-dialog.tsx`)
- Las dificultades de la cita se guardan como texto libre: nombres de barreras, con el detalle en lugar de "Otra". (`[id]/_components/appointment-difficulties.ts`)
- Ciclo de psicooncología: 4 sesiones base. "Agendar sesión adicional" aparece cuando las agendadas alcanzan las base. El cierre lleva motivo (Completó, Abandonó, No lo necesita). (`[id]/_components/psycho-cycle-panel.tsx` · `PsychoCyclePanel`)
- Solo se ofrecen psicooncólogos activos (o el ya asignado) y horarios libres y futuros.
- El beneficiario de la sesión es el paciente, un acompañante o "Otro familiar". No cambia una vez agendada.

### Documentos y derivaciones
- Tipos de documento: informe médico, historia clínica, receta, programación de cita, orden médica, resultados, referencia o contrarreferencia, documento de identidad, CONADIS y otro. (`patient-document-upload-dialog.tsx`)
- El informe médico exige diagnóstico, la receta exige tratamiento y "Otro" exige nombre. Ese nombre se guarda en `description`. (`[id]/_lib/patient-document-title.ts`)
- Solo PDF e imágenes tienen vista previa. Los archivados no ofrecen acciones y se listan con "Ver archivados". (`patient-documents-tab.tsx`)
- Derivación: estados Solicitada, Emitida, Atendida, Rechazada, Vencida. Tipos Formal o Por cuenta propia. Una hoja nueva reemplaza la anterior. (`patient-referrals-section.tsx`)

### Resumen y encuestas
- El resumen del caso lo genera la IA. A los 10 s se ofrece reintentar y se muestra el guardado como respaldo. Mientras el estado es `PENDING` o `PROCESSING` se muestra "Generando el resumen…" y se vuelve a consultar cada 4 s; solo `FAILED` es un fallo. (`ficha/resumen-activity.tsx`)
- La actividad reciente trae los últimos 50 eventos y oculta los futuros, salvo las notas sociales.
- La calificación 0 significa que el paciente no calificó. No cuenta en promedios. (`src/lib/survey-labels.ts`)
- Solo la encuesta de enrolamiento admite "No indica". (`[id]/_components/enrollment-rating-options.ts`)

## Datos y estado
- Query keys principales: `["patients", "page", filters, page]` (listado paginado, 30 s), `["patients", "facets", filters]` (opciones y conteos, 30 s), `["patients", filters]` (universo completo para selectores, 30 s), `["patient-profile", id]` (ficha, 30 s), `["patient-companions", id]`, `["patient-documents", id, filters]`, `["patient-referrals", id, "route"]`, `["patient-follow-ups", id]`, `["reminders", id]`, `["agents"]`, `["psychooncology-appointments", id]`, `["psychooncology-cycles", id]`, `["psychooncology-unmanaged-no-shows", id]`, `["patient-change-log", id, followUpId]`, `["surveys", id]`, `["alerts","patient",id]`, `["patient-summary", id]` (5 min), `["patient-timeline", id, "recent"]`, `["peru-departamentos-geojson"]`.
- Estado en la URL: `?tab=` (pestaña), `?agendar=1` (abre el planificador) y los filtros y la página (`page`) del listado.
- Stores: `useAuthStore` (rol y usuario) y `useEnrollmentStore` (se llena al enrolar desde la ficha). No hay store propio.
- No hay localStorage ni feature flags en este dominio.
- Clientes de API: `src/api/patients.ts`, `src/api/patient-documents.ts` (multipart y blob), `src/api/patient-timeline.ts`, `src/api/referrals.ts`, `src/api/non-oncological-follow-ups.ts`. Los tipos vienen del OpenAPI del backend.
- OpenAPI tipa los enteros de Nest como `Object`, pero en runtime son `number`. (`src/api/patient-timeline.ts`)
- El historial de cambios oculta columnas técnicas e identificadores y muestra fechas en hora de Lima. (`src/lib/change-log-labels.ts`)

## Dónde tocar
| Quiero cambiar… | Archivo |
| --- | --- |
| Quién edita un paciente | `[id]/_hooks/use-can-edit-patient.ts` |
| Pestañas visibles de la ficha | `[id]/_components/patient-detail-content.tsx`, `[id]/_lib/patient-tabs.ts` |
| Filtros del listado | `_lib/patient-filters.ts`, `_lib/patient-filter-options.ts`, `_components/patients-filters.tsx` |
| Columnas de la tabla | `_components/patients-columns.tsx`, `_components/patients-column-cells.tsx` |
| Consultas del listado (página, facets) | `_hooks/use-patients.ts` |
| Baja de paciente | `[id]/_components/patient-activity-actions.tsx` |
| Reenrolamiento | `_hooks/use-start-reenrollment.ts` |
| Definición de fallecido | `src/lib/patient-deceased.ts` |
| Perfil del paciente | `[id]/_components/patient-profile-dialog.tsx` |
| Fases y subcategorías de salud | `src/lib/patient-health-subcategory.ts` |
| Agendar seguimientos | `[id]/_components/seguimiento-tab.tsx`, `[id]/_components/schedule-follow-ups-dialog.tsx` |
| Recordatorios | `[id]/_components/recordatorios-tab.tsx`, `[id]/_components/reminder-form-dialog.tsx` |
| Acompañantes | `[id]/_components/acompanantes-tab.tsx`, `[id]/_lib/companion-groups.ts` |
| Psicooncología | `[id]/_components/psico-tab.tsx`, `[id]/_components/psycho-cycle-panel.tsx` |
| Documentos | `[id]/_components/patient-documents-tab.tsx`, `[id]/_components/patient-document-upload-dialog.tsx` |
| Derivaciones | `[id]/_components/patient-referrals-section.tsx` |
| Tratamientos y comorbilidades | `[id]/_lib/treatment-series.ts`, `[id]/_lib/active-comorbidities.ts` |
| Recorrido de atención | `[id]/_lib/patient-care-journey.ts`, `[id]/_components/patient-care-journey-board.tsx` |
| Resumen y IA | `[id]/_components/ficha/resumen-tab.tsx`, `[id]/_components/ficha/resumen-activity.tsx` |
| Vista de voluntario | `_components/volunteer-patients-content.tsx` |
