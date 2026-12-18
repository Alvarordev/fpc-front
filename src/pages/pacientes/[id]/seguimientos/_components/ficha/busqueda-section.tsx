import { QuestionForm } from "@/components/ds/question-form"
import { catalogSelectItems, useCatalog } from "@/hooks/use-catalog"
import { is, yes, type Group, type Values } from "@/components/ds/questions"
import type { PatientDiagnosticStatusEvent } from "@/api/patients"
import { patientHealthSubcategoriesByPhase, patientHealthSubcategoryLabels } from "@/lib/patient-health-subcategory"
import { diagnosticStatusLabels } from "../../../_lib/clinical-labels"
import { formatDate } from "../../../_lib/ficha-format"
import type { ClinicalDrafts, DiagnosticStatusDraft, NonOncologicalFollowUpDraft } from "../clinical-drafts"
import { compact, complete, fromBool, fromDuration, text, toBool, toDuration, toTri, TRI_MENTION, useAnswers } from "./answers"
import { MissingNote, TabNote } from "./parts"
import type { SheetTabProps } from "./sheet-types"

// Resultado de la búsqueda diagnóstica, dentro de Síntomas. Es la ruta de quien
// fue a consultar por sus síntomas: si encontraron cáncer pasa a diagnóstico; si
// lo descartaron, se registra el diagnóstico no oncológico y su tratamiento, y
// el paciente pasa a la subcategoría de descarte. Si en Síntomas contó un
// diagnóstico no oncológico o un posible diagnóstico, el resultado sale de ahí:
// descarte, o descarte parcial (sospecha) si le dieron un posible diagnóstico.

const statusGroups: Group[] = [
  {
    title: "Resultado de la búsqueda diagnóstica",
    description: "Si ya tiene un resultado de sus consultas, regístralo aquí. Mientras no lo registres, sigue en búsqueda.",
    questions: [
      {
        id: "dsStatus",
        label: "¿Qué resultado le dieron?",
        type: "choice",
        options: [
          { value: "CONFIRMED", label: "Cáncer encontrado" },
          { value: "RULED_OUT", label: "Cáncer descartado" },
          { value: "SUSPECTED", label: "Sospecha (posible diagnóstico)" },
        ],
        wide: true,
      },
      {
        id: "dsSuspected",
        label: "Posible diagnóstico oncológico",
        type: "text",
        required: true,
        placeholder: "Ej. posible melanoma",
        hint: "Lo que le dijeron, aunque no sea definitivo.",
        showIf: is("dsStatus", "SUSPECTED"),
      },
      {
        id: "dsFactDate",
        label: "Fecha del hecho",
        type: "date",
        required: true,
        hint: "Cuándo le dieron el resultado, no la fecha de este seguimiento.",
        showIf: (v) => v.dsStatus === "RULED_OUT" || v.dsStatus === "SUSPECTED",
      },
      {
        id: "dsSubcategory",
        label: "Subcategoría del paciente",
        type: "select",
        required: true,
        options: patientHealthSubcategoriesByPhase.CANCER_DIAGNOSIS.map((value) => ({ value, label: patientHealthSubcategoryLabels[value] })),
        showIf: is("dsStatus", "CONFIRMED"),
      },
      { id: "dsDiagnosis", label: "Diagnóstico formal", type: "text", required: true, placeholder: "Escribe el diagnóstico confirmado", showIf: is("dsStatus", "CONFIRMED") },
      { id: "dsDiagnosisDate", label: "Fecha de diagnóstico", type: "date", required: true, showIf: is("dsStatus", "CONFIRMED") },
      { id: "dsSepa", label: "¿Soportado por SEPA?", type: "yesno", showIf: (v) => Boolean(v.dsStatus) },
      { id: "dsNotes", label: "Detalle del cambio de estado", type: "text", placeholder: "Opcional", showIf: (v) => Boolean(v.dsStatus) },
    ],
  },
]

// Con el resultado tomado de Síntomas solo falta saber si lo apoyó SEPA.
const fromSymptomsGroups = (status: DiagnosticStatusDraft["status"]): Group[] => [
  {
    title: "Resultado de la búsqueda diagnóstica",
    questions: [
      { id: "dsSepa", label: "¿Soportado por SEPA?", type: "yesno" },
      ...(status === "RULED_OUT" ? [{ id: "dsNotes", label: "Detalle del cambio de estado", type: "text" as const, placeholder: "Opcional" }] : []),
    ],
  },
]

const hasDiagnosis = (v: Values) => Boolean(v.noDiagnosis?.trim())

const nonOncologicalGroups: Group[] = [
  {
    title: "Diagnóstico no oncológico",
    description: "Si además le diagnosticaron otra enfermedad, regístrala con su tratamiento. Si no, déjalo vacío.",
    questions: [
      { id: "noDiagnosis", label: "Diagnóstico no oncológico", type: "select", catalog: "non_oncological_diagnosis", placeholder: "Opcional. Ej. gastritis, anemia, hipertensión" },
      // Con un resultado nuevo, la fecha es la del descarte (arriba); solo se
      // pide aquí si el descarte ya estaba registrado.
      { id: "noOccurredOn", label: "Fecha del hecho", type: "date", required: true, showIf: (v) => hasDiagnosis(v) && !v.dsStatus },
      { id: "noTreated", label: "¿Recibe tratamiento?", type: "tri", options: TRI_MENTION },
      { id: "noTreatment", label: "Nombre del tratamiento", type: "text", showIf: yes("noTreated") },
      { id: "noMedication", label: "Medicación", type: "text", showIf: yes("noTreated") },
      { id: "noFrequency", label: "Frecuencia del tratamiento", type: "duration", units: ["DAY", "WEEK", "MONTH", "YEAR"], showIf: yes("noTreated") },
      { id: "noControls", label: "¿Mantiene controles?", type: "tri", options: TRI_MENTION },
      { id: "noControlSpecialty", label: "Especialidad de control", type: "select", catalog: "medical_specialty", required: true, showIf: yes("noControls") },
      { id: "noPeriodicity", label: "Periodicidad de controles", type: "duration", units: ["WEEK", "MONTH", "YEAR"], required: true, showIf: yes("noControls") },
      {
        id: "noStatus",
        label: "Estado",
        type: "choice",
        options: [
          { value: "ACTIVE", label: "Activo" },
          { value: "DISCHARGED", label: "Dado de alta" },
        ],
      },
      { id: "noDischargedOn", label: "Fecha del alta", type: "date", showIf: is("noStatus", "DISCHARGED") },
      { id: "noDischargeReason", label: "Motivo del alta", type: "textarea", required: true, showIf: is("noStatus", "DISCHARGED") },
    ],
  },
]

type Props = SheetTabProps & {
  current: PatientDiagnosticStatusEvent | null | undefined
  /** Enrolado ya con diagnóstico de cáncer: no hay búsqueda que cerrar. */
  locked: boolean
  /** Evento de descarte ya guardado al que se asocia el diagnóstico no oncológico. */
  ruledOutEventId: string | null
}

function initialValues(drafts: ClinicalDrafts, current: Props["current"]): Values {
  const ds = drafts.diagnosticStatus
  const no = drafts.nonOncologicalFollowUp
  return compact({
    dsStatus: ds?.fromSymptoms ? undefined : ds?.status,
    dsSubcategory: ds?.healthSubcategory ?? "ACTIVE_TREATMENT",
    dsDiagnosis: ds?.diagnosis ?? current?.reportedDiagnosis,
    dsDiagnosisDate: ds?.fromSymptoms ? undefined : ds?.diagnosisDate,
    dsSuspected: ds?.fromSymptoms ? undefined : ds?.suspectedDiagnosis,
    dsFactDate: ds?.fromSymptoms ? undefined : (ds?.factDate ?? no?.occurredOn ?? undefined),
    dsSepa: fromBool(ds?.supportedBySepa ?? current?.supportedBySepa ?? undefined),
    dsNotes: ds?.notes ?? current?.notes,
    noDiagnosis: no?.diagnosis,
    noTreated: fromBool(no?.receivesTreatment),
    noTreatment: no?.treatmentName,
    noMedication: no?.medication,
    noFrequency: fromDuration(no?.treatmentFrequency),
    noControls: fromBool(no?.hasControls),
    noControlSpecialty: no?.controlSpecialty,
    noPeriodicity: fromDuration(no?.controlPeriodicity),
    noStatus: no?.status ?? "ACTIVE",
    noDischargedOn: no?.dischargedOn,
    noDischargeReason: no?.dischargeReason,
    noOccurredOn: no?.occurredOn,
  })
}

function statusDraft(v: Values): DiagnosticStatusDraft | undefined {
  if (!v.dsStatus || !complete(statusGroups, v)) return undefined
  const status = v.dsStatus as DiagnosticStatusDraft["status"]
  return {
    status,
    supportedBySepa: toBool(v.dsSepa),
    notes: v.dsNotes ?? "",
    ...(status === "CONFIRMED"
      ? { diagnosis: v.dsDiagnosis ?? "", diagnosisDate: v.dsDiagnosisDate ?? undefined, healthSubcategory: v.dsSubcategory as DiagnosticStatusDraft["healthSubcategory"] }
      : { factDate: v.dsFactDate ?? undefined }),
    ...(status === "SUSPECTED" ? { suspectedDiagnosis: text(v.dsSuspected) ?? "" } : {}),
  }
}

function nonOncologicalDraft(v: Values, previous: NonOncologicalFollowUpDraft | undefined, eventId: string | null): NonOncologicalFollowUpDraft | undefined {
  // Sin diagnóstico no oncológico no hay nada que registrar: el descarte no lo exige.
  if (!hasDiagnosis(v) || !complete(nonOncologicalGroups, v)) return undefined
  const treated = toTri(v.noTreated)
  const controls = toTri(v.noControls)
  const discharged = v.noStatus === "DISCHARGED"
  return {
    id: previous?.id,
    diagnosticStatusEventId: eventId ?? previous?.diagnosticStatusEventId ?? null,
    diagnosis: v.noDiagnosis!.trim(),
    occurredOn: (v.dsStatus === "RULED_OUT" ? v.dsFactDate : v.noOccurredOn) || null,
    receivesTreatment: treated,
    treatmentName: treated === false ? null : (text(v.noTreatment) ?? null),
    medication: treated === false ? null : (text(v.noMedication) ?? null),
    treatmentFrequency: toDuration(v.noFrequency),
    hasControls: controls,
    controlSpecialty: controls === true ? (v.noControlSpecialty ?? null) : null,
    controlPeriodicity: toDuration(v.noPeriodicity),
    status: discharged ? "DISCHARGED" : "ACTIVE",
    dischargedOn: discharged ? v.noDischargedOn || null : null,
    dischargeReason: discharged ? (text(v.noDischargeReason) ?? null) : null,
  }
}

/** Lo que se cambia aquí cuando el resultado ya viene de Síntomas. */
function fromSymptomsChange(v: Values, changed: string, prev: ClinicalDrafts, eventId: string | null): Partial<ClinicalDrafts> {
  const ds = prev.diagnosticStatus!
  if (changed.startsWith("ds"))
    return { diagnosticStatus: { ...ds, supportedBySepa: toBool(v.dsSepa), ...(ds.status === "RULED_OUT" ? { notes: v.dsNotes ?? "" } : {}) } }
  const no = prev.nonOncologicalFollowUp
  if (!changed.startsWith("no") || !no) return {}
  // El diagnóstico lo eligió en Síntomas; aquí se completa su tratamiento y controles.
  return { nonOncologicalFollowUp: nonOncologicalDraft({ ...v, noDiagnosis: no.diagnosis, noOccurredOn: no.occurredOn ?? null }, no, eventId) ?? no }
}

export function BusquedaSection({ drafts, onDraftsChange, current, locked, ruledOutEventId }: Props) {
  const { values, answer } = useAnswers(
    () => initialValues(drafts, current),
    (v, changed) =>
      onDraftsChange((prev) =>
        prev.diagnosticStatus?.fromSymptoms
          ? { ...prev, ...fromSymptomsChange(v, changed, prev, ruledOutEventId) }
          : {
              ...prev,
              diagnosticStatus: changed.startsWith("ds") ? statusDraft(v) : prev.diagnosticStatus,
              nonOncologicalFollowUp:
                changed.startsWith("no") || changed === "dsFactDate" || (changed === "dsStatus" && v.dsStatus === "RULED_OUT")
                  ? v.dsStatus === "RULED_OUT" || !v.dsStatus ? nonOncologicalDraft(v, prev.nonOncologicalFollowUp, ruledOutEventId) : undefined
                  : prev.nonOncologicalFollowUp,
            },
      ),
  )
  const fromSymptoms = drafts.diagnosticStatus?.fromSymptoms ? drafts.diagnosticStatus : undefined
  const status = values.dsStatus ?? current?.status

  if (locked)
    return <TabNote>Este paciente se enroló con diagnóstico de cáncer, sin pasar por signos y síntomas: no hay una búsqueda diagnóstica que cerrar.</TabNote>
  return (
    <div className="space-y-6 border-t border-zinc-100 pt-5">
      {current && (
        <TabNote>
          Búsqueda diagnóstica actual: {diagnosticStatusLabels[current.status]}
          {current.occurredAt ? `, desde el ${formatDate(current.occurredAt)}` : ""}
          {current.supportedBySepa !== null ? `. Soporte SEPA: ${current.supportedBySepa ? "sí" : "no"}` : ""}.
        </TabNote>
      )}
      {fromSymptoms ? (
        <FromSymptoms result={fromSymptoms} nonOncological={drafts.nonOncologicalFollowUp?.diagnosis} values={values} onChange={answer} />
      ) : (
        <ManualResult values={values} onChange={answer} status={status} />
      )}
    </div>
  )
}

function FromSymptoms({
  result,
  nonOncological,
  values,
  onChange,
}: {
  result: DiagnosticStatusDraft
  nonOncological: string | undefined
  values: Values
  onChange: (id: string, value: string | null) => void
}) {
  const labels = catalogSelectItems(useCatalog("non_oncological_diagnosis").data ?? [])
  const groups = fromSymptomsGroups(result.status)
  const diagnosis = nonOncological && (labels.find((item) => item.value === nonOncological)?.label ?? nonOncological)
  // El diagnóstico ya se eligió en Síntomas: aquí no se vuelve a preguntar.
  const details: Group[] = nonOncologicalGroups.map((g) => ({
    ...g,
    title: `Diagnóstico no oncológico: ${diagnosis}`,
    description: "Completa su tratamiento y controles, si los tiene.",
    questions: g.questions.filter((q) => q.id !== "noDiagnosis" && q.id !== "noOccurredOn"),
  }))
  const detailValues = { ...values, noDiagnosis: nonOncological ?? null }
  return (
    <>
      <TabNote>
        {result.status === "SUSPECTED" ? (
          <>
            Se registrará la sospecha «{result.suspectedDiagnosis}» en el historial.
            El paciente seguirá en <strong className="font-medium text-zinc-900">Signos y síntomas</strong> mientras continúa la búsqueda diagnóstica.
          </>
        ) : (
          <>
            Según lo que contó en Diagnóstico, se registrará el <strong className="font-medium text-zinc-900">cáncer descartado</strong>. El paciente pasará a control anual, en la
            subcategoría de pacientes con descarte.
          </>
        )}
      </TabNote>
      <QuestionForm groups={groups} values={values} onChange={onChange} />
      {diagnosis && (
        <>
          <QuestionForm groups={details} values={detailValues} onChange={onChange} />
          <MissingNote groups={details} values={detailValues} what="el diagnóstico no oncológico" />
        </>
      )}
    </>
  )
}

function ManualResult({ values, onChange: answer, status }: { values: Values; onChange: (id: string, value: string | null) => void; status: string | undefined }) {
  return (
    <>
      <QuestionForm groups={statusGroups} values={values} onChange={answer} />
      {values.dsStatus && (
        <TabNote>
          {values.dsStatus === "SUSPECTED"
            ? "Al guardar el seguimiento se registrará la sospecha en el historial. El paciente seguirá en signos y síntomas mientras continúa la búsqueda diagnóstica."
            : `Al guardar el seguimiento el paciente pasará a ${
                values.dsStatus === "CONFIRMED"
                  ? `diagnóstico de cáncer, ${patientHealthSubcategoryLabels[values.dsSubcategory as keyof typeof patientHealthSubcategoryLabels]?.toLowerCase()}`
                  : "control anual, en la subcategoría de pacientes con descarte"
              }.`}
        </TabNote>
      )}
      <MissingNote groups={statusGroups} values={values} what="el resultado de la búsqueda" />
      {status === "RULED_OUT" && (
        <>
          <QuestionForm groups={nonOncologicalGroups} values={values} onChange={answer} />
          <MissingNote groups={nonOncologicalGroups} values={values} what="el diagnóstico no oncológico" />
        </>
      )}
    </>
  )
}
