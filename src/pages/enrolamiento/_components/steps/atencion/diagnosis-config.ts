import { HEALTH_CENTER } from "@/components/app-catalog-source"
import { compact, fromBool, fromDuration, text, toBool, toDuration } from "@/pages/pacientes/[id]/seguimientos/_components/ficha/answers"
import { no, yes, type Group, type Values } from "@/components/ds/questions"
import { calculateDurationBetweenDates } from "@/types/duration"
import { WAIT_TIME_RECALL_OPTIONS, type FixedWaitTimeRecall } from "@/types/wait-time-recall"
import type { CancerStage } from "@/types"
import type { EnrollmentDiagnosisDraft } from "../../../_store/enrollment-store"

export function diagnosisGroups(historical: boolean): Group[] {
  return [
    {
      title: "Diagnóstico",
      questions: [
        { id: "diagnosis", label: "Diagnóstico general", type: "select", catalog: "cancer_diagnosis", required: true, wide: true },
        { id: "specificDiagnosis", label: "Diagnóstico específico (opcional)", type: "select", catalog: "cancer_specific_diagnosis", wide: true, placeholder: "Sin especificar", hint: "Selecciona el subtipo si lo conoces. Puedes dejarlo sin especificar." },
        { id: "stage", label: "¿Conoce el estadio del diagnóstico? (1, 2, 3, 4 o desconoce)", type: "select", catalog: "cancer_stage" },
        { id: "evolution", label: "Evolución de la enfermedad", type: "textarea", placeholder: "Ej: Metástasis ósea; otros órganos comprometidos" },
        { id: "symptom", label: "¿Qué síntoma lo llevó a realizarse su chequeo médico?", type: "textarea" },
        { id: "diagnosisDate", label: "¿Cuándo fue diagnosticado?", type: "date" },
        { id: "rememberSymptoms", label: "¿Recuerda la fecha de los primeros síntomas?", type: "yesno", showIf: () => historical },
        {
          id: "firstSymptoms",
          label: "¿Cuándo aparecieron los primeros síntomas?",
          type: "date",
          showIf: (v) => !historical || v.rememberSymptoms !== "no",
        },
        { id: "waitRecall", label: "¿Recuerda el tiempo de espera?", type: "select", options: WAIT_TIME_RECALL_OPTIONS, wide: true },
        { id: "wait", label: "Tiempo de espera para el diagnóstico", type: "duration", units: ["DAY", "WEEK", "MONTH", "YEAR"], showIf: (v) => !v.waitRecall || v.waitRecall === "REMEMBERS" },
        { id: "center", label: "¿Dónde fue diagnosticado?", type: "select", catalog: HEALTH_CENTER, wide: true },
        { id: "specialty", label: "¿Qué especialidad lo diagnosticó?", type: "select", catalog: "medical_specialty" },
        ...(historical ? [
          { id: "referred", label: "Luego de su atención, ¿a qué centro de salud fue derivado?", type: "select", catalog: HEALTH_CENTER, wide: true },
          { id: "hasReferral", label: "¿Cuenta con referencia a los centros de salud mencionados?", type: "yesno" },
        ] as const : [
          { id: "currentCareCenter", label: "¿Dónde se atiende actualmente?", type: "select", catalog: HEALTH_CENTER, wide: true },
          { id: "hasReferral", label: "¿Cuenta con referencia al establecimiento de salud mencionado anteriormente?", type: "yesno", wide: true },
          { id: "referralDate", label: "¿Cuándo fue registrada su referencia?", type: "date", showIf: yes("hasReferral") },
          { id: "referralOriginCenter", label: "¿Cuál es el establecimiento de origen de la referencia?", type: "select", catalog: HEALTH_CENTER, showIf: yes("hasReferral") },
          { id: "noReferralNote", label: "Nota", type: "textarea", showIf: no("hasReferral") },
        ] as const),
        { id: "report", label: "¿Cuenta con informe médico de respaldo?", type: "yesno" },
      ],
    },
  ]
}

export function diagnosisValues(dx: EnrollmentDiagnosisDraft, historical: boolean): Values {
  const remembersWait = (dx.remembersWaitTimeForDiagnosis ?? true) !== false
  const calculated = calculateDurationBetweenDates(dx.firstSymptomsDate, dx.diagnosisDate)
  const visible = !remembersWait ? undefined : dx.waitTimeForDiagnosisManuallyEdited ? dx.waitTimeForDiagnosis : (calculated ?? dx.waitTimeForDiagnosis)
  return compact({
    diagnosis: dx.diagnosis,
    specificDiagnosis: dx.specificDiagnosis,
    stage: dx.cancerStage,
    evolution: dx.diseaseEvolution,
    symptom: dx.symptomLeadingToCheckup,
    diagnosisDate: dx.diagnosisDate,
    rememberSymptoms: historical ? ((dx.remembersFirstSymptomsDate ?? true) ? "yes" : "no") : null,
    firstSymptoms: dx.firstSymptomsDate,
    waitRecall: remembersWait ? "REMEMBERS" : (dx.waitTimeRecall ?? "DOES_NOT_REMEMBER"),
    wait: fromDuration(visible),
    center: dx.healthCenterId,
    specialty: dx.diagnosisSpecialty,
    referred: dx.referredHealthCenterId,
    hasReferral: fromBool(dx.hasReferral),
    currentCareCenter: dx.currentCareHealthCenterId,
    referralDate: dx.referralDate,
    referralOriginCenter: dx.referralOriginHealthCenterId,
    noReferralNote: dx.noReferralNote,
    report: fromBool(dx.hasMedicalReport),
  })
}

export function toDiagnosis(values: Values, base: EnrollmentDiagnosisDraft, historical: boolean): EnrollmentDiagnosisDraft {
  const remembersSymptoms = !historical || values.rememberSymptoms !== "no"
  const firstSymptomsDate = remembersSymptoms ? text(values.firstSymptoms) ?? null : null
  const diagnosisDate = text(values.diagnosisDate) ?? null
  const remembersWait = !values.waitRecall || values.waitRecall === "REMEMBERS"
  const typed = toDuration(values.wait)
  const calculated = calculateDurationBetweenDates(firstSymptomsDate, diagnosisDate)
  const same = Boolean(typed && calculated && typed.valueMin === calculated.valueMin && typed.unit === calculated.unit)
  const hasReferral = values.hasReferral == null ? null : toBool(values.hasReferral)
  return {
    ...base,
    diagnosis: values.diagnosis?.trim() ?? "",
    specificDiagnosis: text(values.specificDiagnosis) ?? null,
    cancerStage: (values.stage as CancerStage | null) || null,
    diseaseEvolution: text(values.evolution),
    symptomLeadingToCheckup: text(values.symptom) ?? null,
    diagnosisDate,
    firstSymptomsDate,
    remembersFirstSymptomsDate: remembersSymptoms,
    healthCenterId: text(values.center) ?? null,
    diagnosisSpecialty: text(values.specialty),
    hasReferral,
    ...(historical ? { referredHealthCenterId: text(values.referred) ?? null } : {
      currentCareHealthCenterId: text(values.currentCareCenter) ?? null,
      referralDate: hasReferral === true ? text(values.referralDate) ?? null : null,
      referralOriginHealthCenterId: hasReferral === true ? text(values.referralOriginCenter) ?? null : null,
      noReferralNote: hasReferral === false ? text(values.noReferralNote) ?? null : null,
    }),
    hasMedicalReport: toBool(values.report),
    remembersWaitTimeForDiagnosis: remembersWait,
    waitTimeRecall: remembersWait ? undefined : (values.waitRecall as FixedWaitTimeRecall),
    waitTimeForDiagnosis: remembersWait ? (same ? calculated : typed) : undefined,
    waitTimeForDiagnosisManuallyEdited: remembersWait && Boolean(typed) && !same,
    isCurrent: true,
  }
}
