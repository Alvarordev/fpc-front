import { QuestionForm } from "@/components/ds/question-form"
import { multiValues, no, yes, type Group, type Values } from "@/components/ds/questions"
import type { PatientDiagnosticStatusEvent, PatientMedicalAppointment, PatientSymptomReport } from "@/api/patients"
import { HEALTH_CENTER } from "@/components/app-catalog-source"
import { enrollmentSymptomDraft } from "../clinical-symptom-draft"
import type { ClinicalDrafts, SymptomReportDraft } from "../clinical-drafts"
import { compact, complete, fromBool, fromDuration, fromNumber, text, toBool, toDuration, toInt, toTri, TRI_MENTION, useAnswers } from "./answers"
import { BusquedaSection } from "./busqueda-section"
import { MissingNote, TabNote } from "./parts"
import type { SheetTabProps } from "./sheet-types"

// Lo que le dijeron en la consulta, cuando no es un cáncer confirmado (el
// cáncer confirmado se registra en el resultado de la búsqueda). Se puede
// marcar ambas: un diagnóstico no oncológico y, además, una sospecha.
const NON_ONCOLOGICAL = "NON_ONCOLOGICAL"
const SUSPECTED = "SUSPECTED"
const DIAGNOSIS_ANSWERS = new Set(["consulted", "diagnosed", "diagnosisKinds", "nonOncological", "nonOncologicalDate", "suspected", "suspectedDate", "suspectedNotes"])
const marked = (kind: string) => (v: Values) => v.consulted === "yes" && v.diagnosed === "yes" && multiValues(v.diagnosisKinds).includes(kind)

function symptomGroups(primaryCareQuestions: boolean, historical: boolean): Group[] {
  const groups: Group[] = [
    {
      title: "Malestar",
      questions: [
        { id: "discomfort", label: "¿Presenta malestar o dolor?", type: "tri", options: TRI_MENTION },
        { id: "signs", label: "Signos y síntomas", type: "textarea", placeholder: "Describe los signos o síntomas", showIf: yes("discomfort") },
        { id: "motivation", label: "¿Qué lo motivó a realizarse su examen médico?", type: "textarea", required: true, showIf: no("discomfort") },
        { id: "indications", label: "Indicaciones recibidas", type: "textarea", placeholder: "Indicaciones de la consulta" },
      ],
    },
    {
      title: "Consulta médica",
      questions: [
        { id: "consulted", label: "¿Actualmente ha solicitado o asistió a una consulta médica?", type: "tri", options: TRI_MENTION, wide: true },
        { id: "noConsultReason", label: "¿Sabe por qué no ha solicitado ni asistido a una consulta médica?", type: "textarea", required: true, showIf: no("consulted") },
        { id: "center", label: "¿En qué establecimiento de salud?", type: "select", catalog: HEALTH_CENTER, required: true, showIf: yes("consulted") },
        { id: "specialty", label: "¿Con qué especialidad?", type: "select", catalog: "medical_specialty", required: true, showIf: yes("consulted") },
        { id: "firstConsultation", label: "¿Cuándo fue la primera consulta que tuvo?", type: "date", required: true, showIf: yes("consulted") },
        { id: "nextConsultation", label: "¿Cuándo es su siguiente consulta médica?", type: "date", showIf: yes("consulted") },
        // El backend exige la especialidad cuando hay próxima consulta.
        { id: "nextSpecialty", label: "Especialidad de la siguiente consulta", type: "select", catalog: "medical_specialty", required: true, showIf: (v) => v.consulted === "yes" && Boolean(v.nextConsultation) },
      ],
    },
    {
      title: "Diagnóstico",
      // Opcional: el seguimiento puede ser antes de la cita y aún no hay resultado.
      showIf: yes("consulted"),
      questions: [
        { id: "awaiting", label: "¿Está a la espera de un diagnóstico?", type: "yesno" },
        { id: "searchDuration", label: "¿Hace cuánto tiempo está esperando o buscando un diagnóstico?", type: "duration", units: ["DAY", "WEEK", "MONTH", "YEAR"], showIf: yes("awaiting") },
        { id: "referral", label: "¿Le han brindado una hoja de referencia?", type: "tri", options: TRI_MENTION },
        { id: "referredCenter", label: "¿A dónde lo han referido?", type: "select", catalog: HEALTH_CENTER, required: true, showIf: yes("referral") },
        { id: "noReferralReason", label: "¿Sabe por qué no le brindaron la hoja de referencia?", type: "textarea", required: true, showIf: no("referral") },
        { id: "diagnosed", label: "¿Le han brindado un diagnóstico no oncológico o posible diagnóstico?", type: "yesno", wide: true },
        {
          id: "diagnosisKinds",
          label: "¿Qué le dijeron?",
          type: "multi",
          required: true,
          hint: "Puedes marcar las dos.",
          options: [
            { value: NON_ONCOLOGICAL, label: "No oncológico" },
            { value: SUSPECTED, label: "Posible diagnóstico" },
          ],
          wide: true,
          showIf: yes("diagnosed"),
        },
        { id: "nonOncological", label: "Diagnóstico no oncológico", type: "select", catalog: "non_oncological_diagnosis", required: true, placeholder: "Ej. melasma", showIf: marked(NON_ONCOLOGICAL) },
        { id: "nonOncologicalDate", label: "Fecha del hecho", type: "date", required: true, hint: "Cuándo le dieron el diagnóstico no oncológico.", showIf: marked(NON_ONCOLOGICAL) },
        {
          id: "suspected",
          label: "Posible diagnóstico oncológico",
          type: "text",
          required: true,
          placeholder: "Ej. posible melanoma",
          hint: "Lo que le dijeron, aunque no sea definitivo. Ej. prediagnóstico de carcinoma basocelular en pabellón de oído derecho.",
          wide: true,
          showIf: marked(SUSPECTED),
        },
        { id: "suspectedDate", label: "Fecha del hecho", type: "date", required: true, hint: "Cuándo le dieron el posible diagnóstico.", showIf: marked(SUSPECTED) },
        { id: "suspectedNotes", label: "Notas de la sospecha", type: "textarea", placeholder: "Exámenes pendientes, qué le indicaron, próximos pasos", showIf: marked(SUSPECTED) },
      ],
    },
    {
      title: "Soporte del programa",
      questions: [
        { id: "referredViaSepa", label: "¿Logró ser referido a un establecimiento de mayor complejidad a partir del soporte del programa?", type: "yesno", wide: true },
        ...(primaryCareQuestions
          ? [
              { id: "primaryCare", label: "¿Asistió a su primera consulta en atención primaria a partir del soporte del programa?", type: "yesno" as const, wide: true },
              { id: "primaryCareAt", label: "¿Cuándo fue esa primera consulta?", type: "date" as const, showIf: yes("primaryCare") },
            ]
          : []),
      ],
    },
  ]
  if (!historical) return groups

  return [
    ...groups,
    {
      title: "Tratamiento informado",
      questions: [
        { id: "treated", label: "¿Actualmente le han brindado algún tratamiento?", type: "tri", options: TRI_MENTION, wide: true },
        { id: "treatment", label: "Tratamiento informado", type: "select", catalog: "treatment_type", required: true, showIf: yes("treated") },
        { id: "treatmentFrequency", label: "Frecuencia del tratamiento", type: "duration", units: ["DAY", "WEEK", "MONTH", "YEAR"], required: true, showIf: yes("treated") },
        { id: "noTreatmentReason", label: "¿Por qué no recibe el tratamiento?", type: "textarea", required: true, showIf: no("treated") },
      ],
    },
    {
      title: "Dolor",
      questions: [
        { id: "pain", label: "¿El dolor está presente actualmente?", type: "yesno" },
        { id: "painIntensity", label: "Intensidad del dolor, de 0 a 10", type: "scale", showIf: yes("pain") },
        { id: "painLocation", label: "Ubicación del dolor", type: "text", placeholder: "Ej: abdomen", showIf: yes("pain") },
        { id: "painDescription", label: "Descripción del dolor", type: "textarea", showIf: yes("pain") },
      ],
    },
  ]
}

function initialValues(drafts: ClinicalDrafts, enrollment: PatientSymptomReport | undefined, appointments: PatientMedicalAppointment[], historical: boolean): Values {
  const draft = drafts.symptomReport
  const d: SymptomReportDraft = { ...(enrollment ? enrollmentSymptomDraft(enrollment, appointments) : {}), ...draft }
  // En seguimiento operativo solo se conservan estas respuestas si ya estaban
  // en el borrador de este seguimiento.
  const treatmentAndPain = historical ? d : draft
  // El diagnóstico que le dieron es de esta consulta: no se arrastra del enrolamiento.
  const result = drafts.diagnosticStatus?.fromSymptoms ? drafts.diagnosticStatus : undefined
  const nonOncological = result ? drafts.nonOncologicalFollowUp?.diagnosis : undefined
  const suspected = result?.status === "SUSPECTED"
  return compact({
    discomfort: fromBool(d.hasDiscomfort),
    signs: d.signsAndSymptoms,
    motivation: d.checkupMotivation,
    indications: d.indicationsReceived,
    consulted: fromBool(d.hasMedicalConsultation),
    noConsultReason: d.noMedicalConsultationReason,
    center: d.healthCenterId,
    specialty: d.specialty,
    firstConsultation: d.firstConsultationDate,
    nextConsultation: d.nextConsultationDate,
    nextSpecialty: d.nextConsultationSpecialty,
    awaiting: fromBool(d.isAwaitingDiagnosis),
    searchDuration: fromDuration(d.diagnosisSearchDuration),
    referral: fromBool(d.hasReferral),
    referredCenter: d.referredHealthCenterId,
    noReferralReason: d.referralNotProvidedReason,
    diagnosed: fromBool(draft?.hasReceivedDiagnosis),
    diagnosisKinds: [nonOncological && NON_ONCOLOGICAL, suspected && SUSPECTED].filter(Boolean).join(",") || undefined,
    nonOncological,
    nonOncologicalDate: nonOncological ? drafts.nonOncologicalFollowUp?.occurredOn : undefined,
    suspected: suspected ? result.suspectedDiagnosis : undefined,
    suspectedDate: suspected ? result.factDate : undefined,
    suspectedNotes: suspected ? result.notes : undefined,
    referredViaSepa: fromBool(d.referredViaSepa),
    primaryCare: fromBool(d.attendedPrimaryCareViaSepa),
    primaryCareAt: d.firstPrimaryCareViaSepaAt,
    treated: fromBool(treatmentAndPain?.isReceivingReportedTreatment),
    treatment: treatmentAndPain?.reportedTreatment,
    treatmentFrequency: fromDuration(treatmentAndPain?.reportedTreatmentFrequency),
    noTreatmentReason: treatmentAndPain?.notReceivingTreatmentReason,
    pain: fromBool(treatmentAndPain?.isPainPresent),
    painIntensity: fromNumber(treatmentAndPain?.painIntensity),
    painLocation: treatmentAndPain?.painLocation,
    painDescription: treatmentAndPain?.painDescription,
  })
}

function toDraft(v: Values, previous: SymptomReportDraft | undefined): SymptomReportDraft {
  const consulted = toTri(v.consulted)
  const inConsult = consulted === true
  const referral = toTri(v.referral)
  const diagnosed = toBool(v.diagnosed)
  const treated = toTri(v.treated)
  const pain = toBool(v.pain)
  return {
    hasDiscomfort: toTri(v.discomfort),
    signsAndSymptoms: v.discomfort === "yes" ? text(v.signs) : undefined,
    checkupMotivation: v.discomfort === "no" ? text(v.motivation) : undefined,
    indicationsReceived: text(v.indications),
    hasMedicalConsultation: consulted,
    noMedicalConsultationReason: consulted === false ? text(v.noConsultReason) : undefined,
    healthCenterId: inConsult ? (v.center ?? undefined) : undefined,
    specialty: inConsult ? text(v.specialty) : undefined,
    firstConsultationDate: inConsult ? (v.firstConsultation ?? undefined) : undefined,
    nextConsultationDate: inConsult ? (v.nextConsultation ?? undefined) : undefined,
    nextConsultationSpecialty: inConsult && v.nextConsultation ? text(v.nextSpecialty) : undefined,
    isAwaitingDiagnosis: inConsult ? toBool(v.awaiting) : undefined,
    diagnosisSearchDuration: inConsult && v.awaiting === "yes" ? toDuration(v.searchDuration) : undefined,
    hasReferral: inConsult ? referral : undefined,
    referredHealthCenterId: inConsult && referral === true ? (v.referredCenter ?? undefined) : undefined,
    referralNotProvidedReason: inConsult && referral === false ? text(v.noReferralReason) : undefined,
    hasReceivedDiagnosis: inConsult ? diagnosed : undefined,
    referredViaSepa: toBool(v.referredViaSepa),
    attendedPrimaryCareViaSepa: toBool(v.primaryCare),
    firstPrimaryCareViaSepaAt: v.primaryCare === "yes" ? (v.primaryCareAt ?? undefined) : undefined,
    isReceivingReportedTreatment: treated,
    reportedTreatment: treated === true ? text(v.treatment) : undefined,
    reportedTreatmentFrequency: treated === true ? toDuration(v.treatmentFrequency) : undefined,
    notReceivingTreatmentReason: treated === false ? text(v.noTreatmentReason) : undefined,
    isPainPresent: pain,
    painIntensity: pain ? toInt(v.painIntensity) : undefined,
    painLocation: pain ? text(v.painLocation) : undefined,
    painDescription: pain ? text(v.painDescription) : undefined,
    symptomDuration: previous?.symptomDuration,
    symptomFrequency: previous?.symptomFrequency,
  }
}

/**
 * El no oncológico y el posible diagnóstico son el resultado de la búsqueda:
 * se guardan como descarte (o descarte parcial, si hay sospecha) y como
 * seguimiento no oncológico, no en el reporte de síntomas.
 */
function symptomResult(v: Values, prev: ClinicalDrafts): Pick<ClinicalDrafts, "diagnosticStatus" | "nonOncologicalFollowUp"> {
  const kinds = v.consulted === "yes" && v.diagnosed === "yes" ? multiValues(v.diagnosisKinds) : []
  const suspected = kinds.includes(SUSPECTED) ? text(v.suspected) : undefined
  const nonOncological = kinds.includes(NON_ONCOLOGICAL) ? (v.nonOncological ?? undefined) : undefined
  const nonOncologicalDate = nonOncological ? (v.nonOncologicalDate ?? undefined) : undefined
  const own = prev.diagnosticStatus?.fromSymptoms ? prev.diagnosticStatus : undefined
  const status = suspected ? "SUSPECTED" : nonOncological ? "RULED_OUT" : undefined
  return {
    diagnosticStatus: status
      ? {
          ...(own?.status === status ? own : {}),
          status,
          fromSymptoms: true,
          suspectedDiagnosis: suspected,
          factDate: (suspected ? v.suspectedDate : nonOncologicalDate) ?? undefined,
          notes: status === "SUSPECTED" ? (text(v.suspectedNotes) ?? "") : (own?.status === status ? own.notes : ""),
          supportedBySepa: own?.supportedBySepa,
        }
      : own
        ? undefined
        : prev.diagnosticStatus,
    nonOncologicalFollowUp: nonOncological
      ? { status: "ACTIVE", ...(own ? prev.nonOncologicalFollowUp : {}), diagnosis: nonOncological, occurredOn: nonOncologicalDate ?? null }
      : own
        ? undefined
        : prev.nonOncologicalFollowUp,
  }
}

type Props = SheetTabProps & {
  enrollmentReport: PatientSymptomReport | undefined
  /** Citas del paciente: la consulta del enrolamiento vive en una de ellas. */
  appointments?: PatientMedicalAppointment[]
  historical: boolean
  current: PatientDiagnosticStatusEvent | null | undefined
  locked: boolean
  ruledOutEventId: string | null
  /** Solo si en el último enrolamiento no se atendía ni recibía tratamiento. */
  primaryCareQuestions: boolean
}

export function SintomasTab({ drafts, onDraftsChange, enrollmentReport, appointments = [], historical, primaryCareQuestions, current, locked, ruledOutEventId }: Props) {
  const groups = symptomGroups(primaryCareQuestions, historical)
  const { values, answer } = useAnswers(
    () => initialValues(drafts, enrollmentReport, appointments, historical),
    (v, changed) =>
      onDraftsChange((prev) => ({
        ...prev,
        symptomReport: complete(groups, v) ? toDraft(v, prev.symptomReport) : undefined,
        ...(DIAGNOSIS_ANSWERS.has(changed) ? symptomResult(v, prev) : {}),
      })),
  )
  return (
    <div className="space-y-6">
      {enrollmentReport && !drafts.symptomReport && <TabNote>Las respuestas parten de lo que se registró en el enrolamiento. Actualiza lo que haya cambiado.</TabNote>}
      {/* La búsqueda diagnóstica va después de la consulta y el diagnóstico que le dieron. */}
      <QuestionForm groups={groups.slice(0, 3)} values={values} onChange={answer} />
      <BusquedaSection
        drafts={drafts}
        onDraftsChange={onDraftsChange}
        current={current}
        locked={locked}
        ruledOutEventId={ruledOutEventId}
      />
      <QuestionForm groups={groups.slice(3)} values={values} onChange={answer} />
      <MissingNote groups={groups} values={values} what="el reporte de síntomas" />
    </div>
  )
}
