import type { PatientMedicalAppointment, PatientSymptomReport } from "@/api/patients"
import { normalizeDuration } from "@/types/duration"
import type { SymptomReportDraft } from "./clinical-drafts"

export function enrollmentSymptomDraft(
  report: PatientSymptomReport,
  appointments: PatientMedicalAppointment[] = [],
): SymptomReportDraft {
  const draft: SymptomReportDraft = {
    hasDiscomfort: report.hasDiscomfort,
    checkupMotivation: report.checkupMotivation ?? undefined,
    signsAndSymptoms: report.signsAndSymptoms ?? undefined,
    hasMedicalConsultation: report.hasMedicalConsultation,
    noMedicalConsultationReason:
      report.noMedicalConsultationReason ?? undefined,
    firstConsultationDate: report.firstConsultationDate ?? undefined,
    isAwaitingDiagnosis: report.isAwaitingDiagnosis,
    diagnosisSearchDuration: normalizeDuration(report.diagnosisSearchDuration),
    hasReferral: report.hasReferral,
    referredHealthCenterId: report.referredHealthCenterId ?? undefined,
    referralNotProvidedReason: report.referralNotProvidedReason ?? undefined,
    hasReceivedDiagnosis: report.hasReceivedDiagnosis,
    reportedDiagnosis: report.reportedDiagnosis ?? undefined,
    nextConsultationDate: report.nextConsultationDate ?? undefined,
    healthCenterId: report.healthCenterId ?? undefined,
    specialty: report.specialty ?? undefined,
    isReceivingReportedTreatment: report.isReceivingReportedTreatment,
    reportedTreatment: report.reportedTreatment ?? undefined,
    reportedTreatmentFrequency: normalizeDuration(
      report.reportedTreatmentFrequency,
    ),
    notReceivingTreatmentReason:
      report.notReceivingTreatmentReason ?? undefined,
    referredViaSepa: report.referredViaSepa ?? undefined,
    attendedPrimaryCareViaSepa: report.attendedPrimaryCareViaSepa ?? undefined,
    firstPrimaryCareViaSepaAt: report.firstPrimaryCareViaSepaAt ?? undefined,
  }
  return withEnrollmentConsultation(draft, report, appointments)
}

/**
 * Al enrolar, el backend pasa la consulta médica del reporte de síntomas a una
 * cita (establecimiento, especialidad, fechas y hoja de referencia) y la quita
 * del reporte. Para precargar el seguimiento se recupera de esa cita: la
 * primera consulta registrada en el seguimiento del enrolamiento.
 */
function withEnrollmentConsultation(
  draft: SymptomReportDraft,
  report: PatientSymptomReport,
  appointments: PatientMedicalAppointment[],
): SymptomReportDraft {
  if (report.hasMedicalConsultation !== true) return draft
  const consultation = appointments.find(
    (a) => a.followUpId === report.followUpId && a.isFirstConsultation === true,
  )
  if (!consultation) return draft
  return {
    ...draft,
    healthCenterId: draft.healthCenterId ?? consultation.healthCenterId ?? undefined,
    specialty: draft.specialty ?? consultation.specialty,
    firstConsultationDate:
      draft.firstConsultationDate ?? consultation.appointmentDate ?? undefined,
    // La siguiente consulta no se arrastra: ya quedó agendada con su
    // recordatorio, y reenviarla al guardar crearía otra cita duplicada.
    hasReferral: draft.hasReferral ?? consultation.hasReferralSheet ?? undefined,
    referralNotProvidedReason:
      draft.referralNotProvidedReason ??
      consultation.referralNotProvidedReason ??
      undefined,
  }
}
