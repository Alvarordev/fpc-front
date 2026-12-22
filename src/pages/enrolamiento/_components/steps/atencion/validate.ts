import type {
  CategoriaClinica,
  EnrollmentDraft,
} from "../../../_store/enrollment-store"
import { assertFirstTreatment } from "../../../_utils/first-treatment"

function value(input: string | null | undefined) {
  return input?.trim() || undefined
}

function validateDiagnosesAndTreatments(
  draft: EnrollmentDraft,
  categoriaClinica: CategoriaClinica,
): string | null {
  if (categoriaClinica !== "CANCER_DIAGNOSIS") return null
  const meta = draft.enrollmentMetadata

  for (const [index, diagnosis] of draft.diagnoses.entries()) {
    if (!value(diagnosis.diagnosis)) return `Completa el diagnóstico ${index + 1}`
  }
  if (draft.diagnoses.length === 0)
    return "Completa al menos un diagnóstico oncológico"

  const diagnosisRefs = new Set(draft.diagnoses.map((item) => item.draftId))
  if (meta.currentlyReceivingTreatment !== false) {
    for (const [index, treatment] of draft.treatments.entries()) {
      const n = index + 1
      const treatmentType = value(treatment.treatmentType)
      if (!treatmentType) return `Completa el tipo del tratamiento ${n}`
      if (!diagnosisRefs.has(treatment.diagnosisRef))
        return `Asocia el tratamiento ${n} a un diagnóstico válido`
      const isReferred = treatment.isReferred ?? false
      if (
        treatment.treatmentSituation === "ABANDONADO" &&
        !value(treatment.treatmentAbandonmentReason)
      )
        return `Indica el motivo de abandono del tratamiento ${n}`
      if (
        treatment.treatmentSituation === "SUSPENDIDO" &&
        !treatment.interruptionReason
      )
        return `Indica el motivo de interrupción del tratamiento ${n}`
      if (
        treatment.interruptionReason === "OTHER" &&
        !value(treatment.interruptionReasonOther)
      )
        return `Especifica el motivo de interrupción del tratamiento ${n}`
      if (treatmentType === "CIRUGIA" && !value(treatment.operationName))
        return `Selecciona el procedimiento de la cirugía ${n}`
      const start = value(treatment.startDate)
      const end = value(treatment.endDate)
      if (start && end && end < start)
        return `La fecha de fin del tratamiento ${n} debe ser posterior o igual a la fecha de inicio`
      if (
        isReferred &&
        (!treatment.sourceHealthCenterId || !treatment.receivingHealthCenterId)
      )
        return `Completa el hospital de origen y el hospital receptor del tratamiento ${n}`
      if (
        isReferred &&
        treatment.sourceHealthCenterId === treatment.receivingHealthCenterId
      )
        return "El hospital de origen y el receptor deben ser diferentes"
      if (!isReferred && treatment.sourceHealthCenterId)
        return `El hospital de origen solo aplica a tratamientos derivados (tratamiento ${n})`
      for (const [medicationIndex, medication] of (
        treatment.medications ?? []
      ).entries()) {
        if (!value(medication.name))
          return `Completa el nombre del medicamento ${medicationIndex + 1} del tratamiento ${n}`
      }
    }
  }
  return null
}

function validateConsultations(
  draft: EnrollmentDraft,
  categoriaClinica: CategoriaClinica,
): string | null {
  if (categoriaClinica !== "CANCER_DIAGNOSIS") return null
  for (const [index, diagnosis] of draft.diagnoses.entries()) {
    const label =
      draft.diagnoses.length > 1 ? ` del diagnóstico ${index + 1}` : ""
    if (typeof diagnosis.attendingConsultations !== "boolean")
      return `Indica si asiste a sus consultas médicas${label}`
    if (!diagnosis.attendingConsultations) {
      if (!value(diagnosis.notAttendingConsultationsNote))
        return `Indica por qué no asiste a consultas médicas${label}`
      continue
    }
    const appointment = draft.medicalAppointments.find(
      (item) => item.diagnosisRef === diagnosis.draftId,
    )
    if (!value(appointment?.healthCenterId))
      return `Indica el establecimiento de las consultas médicas${label}`
    if (!value(appointment?.specialty))
      return `Indica la especialidad de la consulta${label}`
  }
  return null
}

function validateTreatmentStatus(
  draft: EnrollmentDraft,
  categoriaClinica: CategoriaClinica,
): string | null {
  if (categoriaClinica !== "CANCER_DIAGNOSIS") return null
  const meta = draft.enrollmentMetadata
  if (typeof meta.currentlyReceivingTreatment !== "boolean")
    return "Indica si actualmente recibe tratamiento médico"
  try {
    assertFirstTreatment(meta)
  } catch (error) {
    return (error as Error).message
  }
  if (
    meta.currentlyReceivingTreatment === false &&
    !value(meta.notReceivingTreatmentReason)
  )
    return "Indica el motivo por el que no recibe tratamiento"
  return null
}

function validateSymptoms(
  draft: EnrollmentDraft,
  categoriaClinica: CategoriaClinica,
): string | null {
  if (categoriaClinica !== "SIGNS_AND_SYMPTOMS") return null
  const symptom = draft.symptomReport
  const nonOncologicalDiagnosis =
    value(symptom.nonOncologicalDiagnosis) ??
    (symptom.isNonOncologicalDiagnosis
      ? value(symptom.reportedDiagnosis)
      : undefined)
  const suspectedDiagnosis = value(symptom.suspectedDiagnosis)
  const nonOncologicalDiagnosisDate = nonOncologicalDiagnosis
    ? value(symptom.nonOncologicalDiagnosisDate)
    : undefined
  const suspectedDiagnosisDate = suspectedDiagnosis
    ? value(symptom.suspectedDiagnosisDate)
    : undefined
  const reportedDiagnosis = symptom.isNonOncologicalDiagnosis
    ? undefined
    : value(symptom.reportedDiagnosis)

  if (symptom.hasDiscomfort === undefined)
    return "Indica si presenta algún malestar o dolor"
  if (symptom.hasDiscomfort === false && !value(symptom.checkupMotivation))
    return "Indica qué motivó el examen médico"
  if (typeof symptom.hasMedicalConsultation !== "boolean")
    return "Indica si actualmente ha solicitado o asistió a una consulta médica"
  if (symptom.hasMedicalConsultation === false) {
    if (!value(symptom.noMedicalConsultationReason))
      return "Indica por qué no ha solicitado ni asistido a una consulta médica"
    return null
  }
  if (!value(symptom.healthCenterId) || !value(symptom.specialty))
    return "Indica establecimiento y especialidad de la consulta"
  if (typeof symptom.appointmentGranted !== "boolean")
    return "Indica si le dieron la cita"
  if (
    symptom.appointmentGranted === true &&
    !value(symptom.grantedAppointmentDate)
  )
    return "Indica la fecha de la cita"
  if (
    symptom.appointmentGranted === false &&
    !value(symptom.appointmentNotGrantedReason)
  )
    return "Indica el motivo por el que no le dieron la cita"
  if (
    value(symptom.nextConsultationDate) &&
    !value(symptom.nextConsultationSpecialty)
  )
    return "Indica la especialidad de la siguiente consulta médica"
  if (symptom.hasReferral === undefined)
    return "Indica si le han brindado una hoja de referencia"
  if (symptom.hasReferral === true && !value(symptom.referredHealthCenterId))
    return "Indica a dónde lo han referido"
  if (symptom.hasReferral === false && !value(symptom.referralNotProvidedReason))
    return "Indica por qué o el motivo de no haberle brindado la hoja de referencia"
  if (typeof symptom.hasReceivedDiagnosis !== "boolean")
    return "Indica si le han brindado un diagnóstico no oncológico o posible diagnóstico"
  if (symptom.hasReceivedDiagnosis === true) {
    if (
      typeof symptom.nonOncologicalDiagnosis === "string" &&
      !nonOncologicalDiagnosis
    )
      return "Indica el diagnóstico no oncológico"
    if (typeof symptom.suspectedDiagnosis === "string" && !suspectedDiagnosis)
      return "Indica el posible diagnóstico oncológico"
    if (nonOncologicalDiagnosis && !nonOncologicalDiagnosisDate)
      return "Indica la fecha del hecho del diagnóstico no oncológico"
    if (suspectedDiagnosis && !suspectedDiagnosisDate)
      return "Indica la fecha del hecho del posible diagnóstico"
    if (!nonOncologicalDiagnosis && !suspectedDiagnosis && !reportedDiagnosis)
      return "Selecciona el tipo de diagnóstico recibido y completa su descripción"
  }
  return null
}

export function validateAtencion(
  draft: EnrollmentDraft,
  categoriaClinica: CategoriaClinica,
): string | null {
  return (
    validateDiagnosesAndTreatments(draft, categoriaClinica) ??
    validateConsultations(draft, categoriaClinica) ??
    validateTreatmentStatus(draft, categoriaClinica) ??
    validateSymptoms(draft, categoriaClinica)
  )
}
