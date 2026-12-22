# Enrolamiento, prospectos y carga histórica

Este módulo registra a las personas que llegan a la fundación. Un prospecto es alguien que contactó pero aún no es paciente. El enrolamiento convierte esa llamada en una ficha de paciente. La carga histórica transcribe fichas antiguas con las fechas reales de cada hecho. Rutas relativas a `src/`.

## Pantallas

| Ruta | Roles | Para qué |
| --- | --- | --- |
| `/enrolamiento` | ADMIN, AGENT | Wizard de 8 pasos, con guion lateral, para enrolar durante una llamada. (`router.tsx` · `RoleGuard`, `pages/enrolamiento/page.tsx`) |
| `/prospectos` | ADMIN, AGENT, FOUNDATION | Listado filtrable y alta de prospecto. (`pages/prospectos/_components/prospects-content.tsx` · `ProspectList`) |
| `/prospectos/:id` | ADMIN, AGENT, FOUNDATION | Ficha con gestiones, comunicaciones y derivaciones. (`pages/prospectos/_components/prospect-file.tsx` · `ProspectFile`) |
| `/carga-historica` | ADMIN | Buscador de pacientes y botón de alta histórica. (`pages/carga-historica/_components/historical-patient-picker.tsx` · `HistoricalPatientPicker`) |
| `/carga-historica/nuevo` | ADMIN | El mismo wizard en modo continuo: los 8 pasos en una página. (`pages/carga-historica/new/page.tsx`) |
| `/carga-historica/pacientes/:id` | ADMIN | Perfil histórico: línea de tiempo, alertas y diálogos para agregar hechos. (`pages/carga-historica/_components/historical-records-panel.tsx` · `HistoricalRecordsPanel`) |
| Embebido en agenda y callcenter | según la ruta | Llamadas pendientes a prospectos con `pending="mine"` o `pending="all"`. (`pages/agente-agenda/page.tsx`, `pages/callcenter/page.tsx` · `ProspectList`) |

El botón "Enrolamiento" del menú lateral y el botón "Enrolar" de la ficha del prospecto se muestran sólo a ADMIN y AGENT. (`components/app-sidebar.tsx`, `pages/prospectos/_components/prospect-file.tsx` · `canEnroll`)

## Flujos

### Wizard de enrolamiento

Cada paso con obligatorios usa `useStepGate`: el botón Continuar queda habilitado. Si falta algo, marca los campos vacíos, hace scroll al primero y muestra el aviso. (`pages/enrolamiento/_components/steps/use-step-gate.ts` · `useStepGate`)

```mermaid
flowchart TD
    E["/enrolamiento: modo OPERATIONAL, borrador en localStorage"] --> P1
    P1["1 Inicio: hora de inicio"] -->|"hora vacía"| B1(["Bloquea"])
    P1 --> P2
    P2["2 Datos: política de datos y tipo de afiliación"] -->|"política = No"| R1(["Rechazo q3_no: Inscripción no autorizada"])
    P2 -->|"falta algún obligatorio"| B2(["Bloquea"])
    P2 --> P3
    P3["3 Identificación: quien llama, sólo si afiliación FAMILY"] -->|"falta nombre, parentesco o teléfono"| B3(["Bloquea"])
    P3 --> P4
    P4["4 Consentimiento: texto fijo y respuesta"] -->|"No acepto"| R2(["Rechazo q8_no: Consentimiento no aceptado"])
    P4 -->|"sin respuesta"| B4(["Bloquea"])
    P4 --> P5
    P5["5 Paciente: identidad, contactos, residencia, seguro, ingreso"] -->|"DNI ya enrolado, ficha de prospecto sin abrir, inactivo sin Reenrolar, paciente fallecido, búsqueda en curso, contacto principal inválido, URL inválida"| B5(["Bloquea"])
    P5 --> P6
    P6["6 Categorización: signos y síntomas o diagnóstico"] -->|"sin categoría"| B6(["Bloquea"])
    P6 --> P7
    P7["7 Atención: rama según categoría, apoyo y SIS"] --> P8
    P8["8 Cierre: resumen, encuesta, agente, hora de fin"] -->|"falta agente (ADMIN) u hora de fin, o faltan datos del paso 7"| B8(["Bloquea o muestra error"])
    P8 -->|"Finalizar"| OK(["Registro exitoso: sale a /pacientes"])
```

1. `/enrolamiento` fija el modo `OPERATIONAL` al montar. (`pages/enrolamiento/page.tsx`, `pages/enrolamiento/_store/enrollment-store.ts` · `setEnrollmentMode`)
2. Los 8 pasos son fijos. Sólo se puede volver atrás desde el stepper. (`pages/enrolamiento/_store/enrollment-store.ts` · `STEP_LABELS`, `pages/enrolamiento/_components/enrollment-stepper.tsx`)
3. Responder "No" en la política de datos o en el consentimiento abre el rechazo al instante, sin esperar a Continuar. (`pages/enrolamiento/_components/steps/datos/index.tsx`, `pages/enrolamiento/_components/steps/consentimiento/index.tsx`, `pages/enrolamiento/_components/enrollment-rejection.tsx`)
4. El paso 5 busca el documento y puede bloquear. (`pages/enrolamiento/_components/steps/paciente/validate.ts` · `validatePaciente`, `pages/enrolamiento/_components/use-enrollment-dni-lookup.ts` · `useEnrollmentDniLookup`)
5. El paso 7 no tiene compuerta. Sus obligatorios se exigen al finalizar, al armar el envío. (`pages/enrolamiento/_components/steps/atencion/index.tsx`, `pages/enrolamiento/_components/steps/step-8-payload.ts` · `buildEnrollmentPayload`)
6. Al finalizar, el paso 8 resuelve el agente, arma el payload y crea el enrolamiento. Luego registra los acompañantes que no quedaron como contacto. (`pages/enrolamiento/_components/steps/cierre/index.tsx` · `registerUnlinked`, `api/enrollments.ts` · `enrollmentsApi`)
7. Al terminar se invalidan `["patients"]`, `["prospects"]` y `["patient-profile", id]`. Salir reinicia el borrador. (`pages/enrolamiento/_components/steps/cierre/index.tsx`, `pages/enrolamiento/_store/enrollment-store.ts` · `resetEnrollment`)

Alt+N abre las notas del enrolamiento. Se guardan en el borrador y viajan como comentarios y notas del seguimiento. (`pages/enrolamiento/_components/enrollment-shell.tsx`, `pages/enrolamiento/_components/enrollment-notes-modal.tsx`)

### Prospecto, enrolamiento y paciente

```mermaid
flowchart TD
    A["Llamada o contacto entrante"] --> B["Alta de prospecto: nombre y celular"]
    B --> C["Ficha: gestión RECEIVED"]
    C -->|"Programar, asignar, registrar comunicación"| D["Gestión IN_CONTACT"]
    D --> D
    C -->|"Cerrar con motivo"| N["NOT_ENROLLED"]
    D -->|"Cerrar con motivo"| N
    N -->|"Reabrir con motivo"| C
    C -->|"Anular"| X["CANCELLED"]
    C -->|"Enrolar (ADMIN o AGENT)"| W
    D -->|"Enrolar (ADMIN o AGENT)"| W
    W["Wizard con borrador precargado y prospectReferralId"] -->|"Finalizar"| P["Paciente enrolado"]
    P --> F["Prospecto marcado como enrolado: acciones ocultas"]
```

1. "Agregar prospecto" crea el prospecto y navega a `/prospectos/:id`. (`pages/prospectos/_components/prospects-content.tsx`, `api/prospects.ts` · `prospectsApi`)
2. Cada gestión se opera desde `ManagementDialog` con una operación: programar, asignar, cerrar, reabrir, anular, agregar ingreso, contacto o comunicación. (`pages/prospectos/_components/management-dialog.tsx` · `Operation`)
3. "Enrolar" aparece si el prospecto no está enrolado y la gestión está `RECEIVED` o `IN_CONTACT`. (`pages/prospectos/_components/prospect-file.tsx` · `open`, `canEnroll`)
4. `enroll` arma el borrador. Con `patient_id` precarga desde la ficha del paciente. Sin él usa nombre, teléfono y documento de la gestión. Luego fija modo `OPERATIONAL`, reinicia el store y navega. (`pages/prospectos/_components/prospect-file.tsx` · `enroll`, `pages/pacientes/[id]/_utils/build-enrollment-prefill.ts` · `buildEnrollmentPrefill`)
5. En el paso 5 el documento coincide con el paciente del prospecto. La validación lo deja pasar sólo si `draft.patientId` es ese paciente. (`pages/enrolamiento/_components/steps/paciente/validate.ts` · `validatePaciente`)
6. El payload lleva `patientId` y `prospectReferralId`. El backend marca "Enrolado" al completar. (`pages/enrolamiento/_components/steps/step-8-payload.ts` · `buildEnrollmentPayload`)

### Reenrolar un paciente inactivo

1. En el paso 5, un documento DNI de 8 dígitos dispara la búsqueda. (`pages/enrolamiento/_components/use-enrollment-dni-lookup.ts` · `useEnrollmentDniLookup`)
2. Si el paciente está `INACTIVE` o con `CANCER_RULED_OUT`, el estado es `reenroll`. El botón "Reenrolar" fija `draft.patientId`. (`pages/enrolamiento/_components/enrollment-dni-lookup.tsx`)

Un paciente fallecido nunca se enrola ni se reenrola: el estado `deceased` no muestra el botón "Reenrolar" y bloquea el paso 5. (`pages/enrolamiento/_components/steps/paciente/validate.ts` · `validatePaciente`, `pages/enrolamiento/_components/enrollment-dni-lookup.tsx`)

### Seguro de salud en el paso 5

- La pregunta "¿Cuenta con un seguro de salud?" nace sin respuesta; el borrador ya no asume SIS. (`pages/enrolamiento/_store/enrollment-store.ts` · `DEFAULT_DRAFT`)
- Responder "Sí" exige elegir el tipo de seguro antes de continuar. (`pages/enrolamiento/_components/steps/paciente/validate.ts` · `validatePaciente`, `pages/enrolamiento/_components/steps/paciente/adapter.ts` · `applyPaciente`)
- Sin tipo de seguro el payload no envía `insurance`. (`pages/enrolamiento/_components/steps/step-8-payload.ts` · `buildEnrollmentPayload`)

### Alta histórica de un paciente nuevo

```mermaid
flowchart LR
    A["/carga-historica"] -->|"Nuevo paciente histórico: reinicia el borrador"| B["/carga-historica/nuevo: modo HISTORICAL"]
    B --> C["Wizard continuo: 8 pasos en una página, sin guion"]
    C -->|"Finalizar"| D["historicalRecordsApi.createEnrollment con enrolledOn"]
    D --> E["/carga-historica/pacientes/:id"]
```

1. `/carga-historica/nuevo` fija el modo `HISTORICAL` y recién entonces monta el wizard. (`pages/carga-historica/new/page.tsx`)
2. Al finalizar se llama `historicalRecordsApi.createEnrollment`, se guarda `historicalPatientId` y se registran los acompañantes no vinculados. (`pages/enrolamiento/_components/steps/cierre/index.tsx`, `api/historical-records.ts` · `historicalRecordsApi`, `pages/enrolamiento/_store/enrollment-store.ts` · `setHistoricalResult`)
3. Salir lleva al perfil histórico. (`pages/enrolamiento/_components/steps/cierre/index.tsx`)

### Perfil histórico: agregar o corregir hechos

1. El panel carga perfil, enrolamientos y línea de tiempo paginada. (`pages/carga-historica/_components/historical-records-panel.tsx` · `HistoricalRecordsPanel`)
2. El seguimiento guarda, en este orden: seguimiento, ficha clínica, resultado de búsqueda diagnóstica, derivaciones sociales y baja. La baja va al final porque deja al paciente inactivo. (`pages/carga-historica/_components/historical-follow-up-dialog.tsx` · `HistoricalFollowUpDialog`)
3. Recordatorios, sesiones de psicooncología y alertas tienen cada uno su diálogo, que valida y guarda por su cuenta. (`pages/carga-historica/_components/historical-reminder-dialog.tsx`, `pages/carga-historica/_components/historical-psychooncology-dialog.tsx`, `pages/carga-historica/_components/historical-alert-dialog.tsx`)
4. Eliminar un seguimiento borra también su ficha clínica y las alertas reportadas en él. (`pages/carga-historica/_components/use-delete-historical-follow-up.ts` · `useDeleteHistoricalFollowUp`)

## Reglas de negocio

### Acceso

- El enrolamiento lo abren ADMIN y AGENT. Los prospectos, ADMIN, AGENT y FOUNDATION. La carga histórica, sólo ADMIN. (`router.tsx` · `RoleGuard`)
- Un 403 en la carga histórica casi siempre es un cambio de cuenta en otra pestaña. Por eso el error nombra el perfil con el que se opera. (`api/historical-records.ts`)

### Wizard

- Si el paciente no acuerda la política de datos (Ley 29733), la inscripción se detiene. Si no acepta el consentimiento informado, también. (`pages/enrolamiento/_components/enrollment-rejection.tsx`)
- La hora de inicio y la de fin son obligatorias en operativo y opcionales en histórico. (`pages/enrolamiento/_components/steps/inicio/config.ts` · `validateInicio`, `pages/enrolamiento/_components/steps/cierre/config.ts` · `validateCierre`)
- En histórico la fecha real del enrolamiento es obligatoria. La fecha de carga se registra aparte. (`pages/enrolamiento/_components/steps/inicio/config.ts`)
- Con afiliación de tercero, quien llama necesita nombre, parentesco y teléfono principal. (`pages/enrolamiento/_components/steps/identificacion/config.ts` · `validateIdentificacion`)
- El teléfono del paciente es obligatorio sólo si él es el contacto principal. (`pages/enrolamiento/_components/steps/paciente/validate.ts` · `validatePaciente`)
- Búsqueda de documento: corre sólo con tipo DNI y 8 dígitos. Estados: ya enrolado (bloquea), ya tiene ficha de prospecto (bloquea hasta abrirla), inactivo o cáncer descartado (bloquea hasta Reenrolar) y fallecido (bloquea siempre, sin opción de Reenrolar). (`pages/enrolamiento/_components/use-enrollment-dni-lookup.ts`, `pages/enrolamiento/_components/enrollment-dni-lookup.tsx`)
- Cambiar tipo o número de documento anula el `patientId` del borrador. (`pages/enrolamiento/_components/steps/paciente/index.tsx`)
- Un menor de 18 años no puede ser su propio contacto principal. Hace falta un acompañante o tutor. (`lib/patient-age.ts`, `pages/enrolamiento/_utils/contacts.ts`)
- El contacto principal es el paciente, quien llamó o un acompañante. Quien pasa a principal deja de ser secundario. (`pages/enrolamiento/_utils/contacts.ts`)
- Con contactos secundarios activados debe haber al menos uno marcado. Cada acompañante requiere nombre, parentesco y teléfono. (`pages/enrolamiento/_utils/contacts.ts`)
- Sólo hay un cuidador: marcar a uno desmarca a los demás. (`pages/enrolamiento/_utils/contacts.ts`)
- La API sólo da de alta como contacto a un acompañante nuevo marcado. Los demás se registran tras enrolar. Si falla, se avisa con un toast y el enrolamiento no se deshace. (`pages/enrolamiento/_utils/contacts.ts`, `pages/enrolamiento/_components/steps/cierre/index.tsx` · `registerUnlinked`)
- Quien llamó aparece como acompañante. Si se pide contacto secundario sin nadie a quien marcar, se agrega uno ya marcado. (`pages/enrolamiento/_components/steps/paciente/companions.tsx`)
- Procedencia: nació en Perú pide departamento. Nació fuera pide país. "No menciona" no se envía. (`pages/enrolamiento/_components/steps/paciente/config.ts`, `pages/enrolamiento/_components/steps/step-8-payload.ts`)
- La URL de ubicación se pide sólo si el paciente acepta compartirla y debe ser http(s). (`pages/enrolamiento/_utils/address-housing.ts`, `pages/enrolamiento/_components/steps/paciente/validate.ts`)
- Un gasto de alojamiento sólo es comparable con su periodo (por noche o por mes). Las viviendas provisionales que piden dirección son propia, de familiar y albergue. (`pages/enrolamiento/_utils/address-housing.ts`)
- Sin seguro fija `NONE` y el bloque SIS aparece en el paso 7. Sólo EPS pide proveedor. (`pages/enrolamiento/_components/steps/paciente/adapter.ts`, `pages/enrolamiento/_components/steps/atencion/index.tsx`)
- En histórico la residencia va antes de los contactos, como en la ficha en papel. (`pages/enrolamiento/_components/steps/paciente/index.tsx`)
- La categoría clínica es obligatoria y no ofrece `ANNUAL_CHECKUP`. (`pages/enrolamiento/_components/steps/categoria/config.ts` · `validateCategoria`)
- Signos y síntomas sólo con `SIGNS_AND_SYMPTOMS`. Diagnósticos, consultas y tratamientos sólo con `CANCER_DIAGNOSIS`. (`pages/enrolamiento/_components/steps/atencion/index.tsx`)
- Psicooncología sólo con diagnóstico de cáncer y afiliación para sí mismo. En histórico siempre se ofrece. (`pages/enrolamiento/_components/steps/step-8-payload.ts`)
- Las consultas médicas se registran por diagnóstico. "Asiste" exige establecimiento y especialidad. "No asiste" exige nota y descarta la consulta. (`pages/enrolamiento/_components/steps/atencion/consults.tsx`)
- Sin tratamiento actual exige motivo. Cirugía exige procedimiento. Derivado exige hospital de origen y receptor distintos. El fin no puede ser anterior al inicio. (`pages/enrolamiento/_components/steps/atencion/treatment-config.ts`, `pages/enrolamiento/_components/steps/atencion/treatments.tsx`)
- No se puede quitar el último diagnóstico ni uno con tratamientos asociados. (`pages/enrolamiento/_components/steps/atencion/diagnoses.tsx`)
- "Primer tratamiento" (Sí con fecha, No, No recuerda) se comparte con la carga histórica. (`pages/enrolamiento/_utils/first-treatment.ts`)
- El tiempo de espera del diagnóstico se calcula entre primeros síntomas y fecha del diagnóstico mientras no se edite a mano. Con el toggle apagado se envía la respuesta `waitTimeRecall`. (`pages/enrolamiento/_components/steps/atencion/diagnosis-config.ts`, `pages/enrolamiento/_store/enrollment-store.ts`)
- El agente responsable es obligatorio para ADMIN. Un AGENT queda asignado a sí mismo y no ve el campo. (`pages/enrolamiento/_components/steps/cierre/config.ts`, `pages/enrolamiento/_components/steps/cierre/index.tsx`)
- Lo tecleado se guarda sin recortar. El recorte se hace al armar el envío. (`pages/enrolamiento/_components/steps/paciente/adapter.ts`, `pages/enrolamiento/_components/steps/step-8-payload.ts`)
- El seguimiento del enrolamiento es de tipo `CALL`. La afiliación se envía como `FAMILY_FRIEND` o `SELF`. (`pages/enrolamiento/_components/steps/step-8-payload.ts` · `buildEnrollmentPayload`)
- En histórico los instantes llevan `-05:00` (Lima). El enrolamiento lleva `enrolledOn`, estado `COMPLETED` y no lleva `prospectReferralId`. (`pages/enrolamiento/_components/steps/step-8-payload.ts`)
- En histórico no se muestra el guion, porque se transcribe desde un archivo. En operativo va en un panel lateral en pantallas anchas y arriba del paso en las angostas. (`pages/enrolamiento/_components/enrollment-shell.tsx`, `pages/enrolamiento/_components/enrollment-script.tsx`)

### Prospectos

- Un prospecto tiene gestiones. Estados: Recibido, En contacto, No enrolado, Enrolado, Anulado, Ya enrolado. Una gestión está abierta si es `RECEIVED` o `IN_CONTACT`. (`pages/prospectos/_components/labels.ts`, `pages/prospectos/_components/prospect-file.tsx` · `open`)
- Con el prospecto enrolado se ocultan las acciones de gestión y contactos. (`pages/prospectos/_components/prospect-file.tsx`)
- "No llamar": banner rojo, sólo se permite registrar atención entrante. No se ofrece programar ni reabrir. (`pages/prospectos/_components/prospect-file.tsx`, `pages/prospectos/_components/management-dialog.tsx`)
- Programar y asignar sólo en gestiones abiertas. Dejar la fecha vacía retira la llamada de la agenda. Reabrir sólo si está `NOT_ENROLLED`. (`pages/prospectos/_components/prospect-file.tsx`, `pages/prospectos/_components/management-dialog.tsx`)
- Cerrar exige motivo. Con "otro" el detalle es obligatorio. Con "no contactar" se bloquea el contacto saliente y se cancelan las llamadas pendientes. Reabrir y anular exigen motivo en texto. (`pages/prospectos/_components/management-dialog.tsx`, `pages/prospectos/_components/labels.ts`)
- Registrar comunicación: es sólo entrante si el prospecto es "no llamar" o la gestión está `NOT_ENROLLED`. "Orientación" exige orientación brindada. "Volver a llamar" exige fecha de próxima llamada. (`pages/prospectos/_components/management-dialog.tsx`)
- Las fechas de agenda se capturan en hora de Lima y se muestran en `America/Lima`. La fecha de una comunicación no puede ser futura. (`pages/prospectos/_components/labels.ts`, `pages/prospectos/_components/labels.test.ts`)
- Cada escritura envía `version` del prospecto como control de concurrencia. Si otro usuario lo cambió, el backend rechaza y el diálogo muestra el error. (`pages/prospectos/_components/management-dialog.tsx`)
- Listado: páginas de 30 (`limit` y `offset` en `GET /prospects`; el backend acepta hasta 100). Se resalta la próxima llamada vencida. Los filtros de estado no incluyen "Ya enrolado". (`pages/prospectos/_components/prospects-content.tsx`)
- Alta: nombre (255) y celular (25) obligatorios. El punto de ingreso es texto libre con sugerencias. (`pages/prospectos/_components/prospects-content.tsx`, `pages/prospectos/_components/fields.tsx`)

### Carga histórica

- No crea actividad operativa futura. Las fechas son las del hecho original. El seguimiento de enrolamiento no se edita ni se elimina desde el perfil. (`pages/carga-historica/_components/historical-records-panel.tsx`)
- Seguimiento: agente obligatorio y al menos fecha programada o de realización. Por defecto, llamada, propósito seguimiento y estado completado. (`pages/carga-historica/_components/historical-follow-up-dialog.tsx`)
- El resultado de la búsqueda diagnóstica usa la fecha del seguimiento y no puede ser anterior al último estado registrado. Confirmado exige diagnóstico formal. (`pages/carga-historica/_components/historical-follow-up-dialog.tsx`)
- Baja del programa: sin fecha futura. El abandono exige un motivo vigente. (`pages/carga-historica/_components/historical-follow-up-dialog.tsx`)
- Reintento seguro: si el seguimiento ya se creó y falla un paso posterior, no se vuelve a crear ni se repiten estado, derivaciones ni baja. (`pages/carga-historica/_components/historical-follow-up-dialog.tsx`)
- Nunca se corrigen diagnósticos activos en el lugar. (`pages/carga-historica/_components/build-historical-clinical-payload.ts`)
- Recordatorio: fecha prevista o de realización, agente y descripción. La cita médica exige especialidad. (`pages/carga-historica/_components/historical-reminder-dialog.tsx`)
- Sesión de psicooncología: fecha programada y número de sesión positivo. El voluntario no identificado se envía como anónimo. El beneficiario es el paciente o `companion:<id>`. (`pages/carga-historica/_components/historical-psychooncology-dialog.tsx`)
- Alerta: fecha del reporte (no futura, día local), agente, establecimiento, categoría, título y descripción. Cada avance es del mismo día o posterior al anterior. (`pages/carga-historica/_components/historical-alert-dialog.tsx`, `pages/carga-historica/_components/historical-alert-updates-dialog.tsx`, `pages/carga-historica/_components/historical-record-options.ts` · `toDateInputValue`; "hoy" es `toLocalDateKey` de `lib/local-date.ts`)
- Seguimiento, recordatorio y sesión de psicooncología históricos: su fecha no puede ser futura (`max` en el campo y validación al guardar, "La fecha no puede ser futura"). (`historical-follow-up-dialog.tsx`, `historical-reminder-dialog.tsx`, `historical-psychooncology-dialog.tsx`)
- Al terminar una carga histórica nueva se navega a la ficha y se reinicia el borrador, para que `/carga-historica/nuevo` vuelva a empezar vacío. (`steps/cierre/index.tsx`)
- El buscador pide al menos 2 caracteres y trae hasta 10 pacientes. (`pages/carga-historica/_components/historical-patient-picker.tsx`)

## Datos y estado

- Store `useEnrollmentStore` con `persist` en `localStorage`, clave `fpc-enrollment-draft`, versión 6. Persiste paso, borrador, rechazo, categoría y modo. (`pages/enrolamiento/_store/enrollment-store.ts`)
- `normalizeDraft` migra borradores antiguos: acompañante suelto en metadatos, contactos sueltos, diagnóstico único a lista, consultas por diagnóstico. Conserva valores legacy de campos ocultos. (`pages/enrolamiento/_store/enrollment-store.ts` · `normalizeDraft`)
- Operativo e histórico comparten clave. Cambiar de modo reinicia el borrador. (`pages/enrolamiento/_store/enrollment-store.ts` · `setEnrollmentMode`)
- Endpoints de enrolamiento: `POST /enrollments`, `GET /patients` (búsqueda de DNI), `GET /agents`. (`api/enrollments.ts` · `enrollmentsApi`, `api/patients.ts` · `patientsApi`, `api/agents.ts` · `agentsApi`)
- Endpoints de prospectos: listar, detalle, crear, `actions` y `referrals`. Query keys: `["prospects","list",filters]`, `["prospects",id]`. Guardar una gestión invalida `["prospects"]` y `["dashboard"]`. (`api/prospects.ts` · `prospectsApi`)
- Endpoints históricos bajo `/historical-records/`: enrolamientos, seguimientos, recordatorios, citas médicas, psicooncología y alertas. (`api/historical-records.ts` · `historicalRecordsApi`)
- Query keys históricas: `["historical-patient-search",q]`, `["patient-profile",id]`, `["patient-enrollments",id]`, `["patient-timeline",id,"infinite"]`, `["patient-alerts",id]`, `["follow-up",id]`.

## Carga histórica y el flag VITE_HISTORICAL_UI

El flag se fija al compilar y no cambia en caliente. (`lib/feature-flags.ts` · `isLegacyHistoricalUi`)

| Valor | Qué usa la carga histórica |
| --- | --- |
| `legacy` (por defecto) | Wizard y ficha clínica anteriores, en `legacy/`, adaptados al contrato actual del backend. Es lo que usa el equipo hoy. |
| `new` | Wizard y ficha del design system Síntesis. |

- Un único punto elige la UI: `pages/carga-historica/_lib/historical-ui.ts` · `HistoricalEnrollmentShell`, `HistoricalClinicalSheet`, `useHistoricalEnrollmentStore`.
- El enrolamiento operativo siempre usa la UI nueva.
- Cada UI guarda su borrador con otra clave: la nueva usa `fpc-enrollment-draft`, la legacy `fpc-historical-enrollment-draft-legacy`. Cambiar el flag no mezcla borradores. La legacy recupera una vez un borrador de la clave compartida. (`legacy/enrolamiento/_store/enrollment-store.ts` · `LEGACY_DRAFT_KEY`)
- Las dos UI comparten la API y `ClinicalDrafts`.
- El flag llega al build como ARG. (`Dockerfile`, `.env.example`, `.github/workflows/deploy-prod.yml`, `.github/workflows/deploy-staging.yml`)

Al pasar a `new` se borra:

1. `src/legacy/` completo (wizard `enrolamiento/`, `ficha/clinical-data-tabs.tsx`, `create-health-center-dialog.tsx`, `use-relationship-items.ts`).
2. `lib/feature-flags.ts` y `pages/carga-historica/_lib/historical-ui.ts`.
3. En esos lugares se importan directo los componentes nuevos: `EnrollmentShell`, `ClinicalSheet` y `useEnrollmentStore`. Los usan `pages/carga-historica/page.tsx`, `pages/carga-historica/new/page.tsx`, `pages/carga-historica/pacientes/[id]/page.tsx`, `pages/carga-historica/_components/historical-records-panel.tsx` y `pages/carga-historica/_components/historical-follow-up-dialog.tsx`. Este último además usa `isLegacyHistoricalUi` para el estilo del contenedor de la ficha.
4. La variable `VITE_HISTORICAL_UI` en `Dockerfile`, `.env.example` y los dos workflows de deploy.

## Dónde tocar

| Quiero cambiar… | Archivo |
| --- | --- |
| Pasos, etiquetas o borrador del wizard | `pages/enrolamiento/_store/enrollment-store.ts` |
| Preguntas y validación de un paso | `pages/enrolamiento/_components/steps/<paso>/config.ts` |
| Qué bloquea el paso 5 | `pages/enrolamiento/_components/steps/paciente/validate.ts` |
| Búsqueda de documento | `pages/enrolamiento/_components/use-enrollment-dni-lookup.ts` |
| Reglas de contactos y acompañantes | `pages/enrolamiento/_utils/contacts.ts` |
| Lo que se envía al backend | `pages/enrolamiento/_components/steps/step-8-payload.ts` |
| Cierre, agente y navegación final | `pages/enrolamiento/_components/steps/cierre/index.tsx` |
| Rechazos por política o consentimiento | `pages/enrolamiento/_components/enrollment-rejection.tsx` |
| Guion lateral | `pages/enrolamiento/_components/enrollment-script.tsx` |
| Ficha, acciones y estados de prospecto | `pages/prospectos/_components/prospect-file.tsx`, `pages/prospectos/_components/labels.ts` |
| Operaciones de gestión | `pages/prospectos/_components/management-dialog.tsx` |
| Quién ve "Enrolar" | `pages/prospectos/_components/prospect-file.tsx` · `canEnroll` |
| Perfil histórico y diálogos | `pages/carga-historica/_components/` |
| Orden de guardado del seguimiento histórico | `pages/carga-historica/_components/historical-follow-up-dialog.tsx` |
| Payload clínico histórico | `pages/carga-historica/_components/build-historical-clinical-payload.ts` |
| Elegir UI legacy o nueva | `lib/feature-flags.ts`, `pages/carga-historica/_lib/historical-ui.ts` |
| Roles por ruta | `router.tsx` |
