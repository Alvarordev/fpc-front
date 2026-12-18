import { compact, fromDuration, toBool, toDuration, toTri } from "@/pages/pacientes/[id]/seguimientos/_components/ficha/answers"
import type { Values } from "@/components/ds/questions"
import type { EnrollmentSymptomReportDraft } from "../../../_store/enrollment-store"

import { REFERRAL_NOT_REQUIRED_REASON } from "@/types"

function yn(value: boolean | null | undefined) {
  return value === true ? "yes" : value === false ? "no" : null
}

export function symptomValues(report: EnrollmentSymptomReportDraft, other: boolean): Values {
  const nonOncological = report.nonOncologicalDiagnosis ?? (other ? report.reportedDiagnosis ?? "" : null)
  const suspected = typeof report.suspectedDiagnosis === "string"
  return compact({
    discomfort: report.hasDiscomfort === null ? "unknown" : yn(report.hasDiscomfort),
    signs: report.signsAndSymptoms,
    motivation: report.checkupMotivation,
    consulted: yn(report.hasMedicalConsultation),
    noConsult: report.noMedicalConsultationReason,
    center: report.healthCenterId,
    specialty: report.specialty,
    granted: yn(report.appointmentGranted),
    grantedDate: report.grantedAppointmentDate,
    notGrantedReason: report.appointmentNotGrantedReason,
    firstDate: report.firstConsultationDate,
    searchDuration: fromDuration(report.diagnosisSearchDuration),
    referral: report.hasReferral === false && report.referralNotProvidedReason === REFERRAL_NOT_REQUIRED_REASON
      ? "not-required"
      : report.hasReferral === null ? "unknown" : yn(report.hasReferral),
    referredCenter: report.referredHealthCenterId,
    referralReason: report.referralNotProvidedReason,
    hasReceived: yn(report.hasReceivedDiagnosis),
    diagnosisKinds: [
      nonOncological !== null && "NON_ONCOLOGICAL",
      suspected && "SUSPECTED",
    ].filter(Boolean).join(","),
    legacyDiagnosis: other ? null : report.reportedDiagnosis,
    reportedText: nonOncological,
    nonOncologicalDate: report.nonOncologicalDiagnosisDate,
    suspected: report.suspectedDiagnosis,
    suspectedDate: report.suspectedDiagnosisDate,
    nextDate: report.nextConsultationDate,
    nextSpecialty: report.nextConsultationSpecialty,
    nextNote: report.nextConsultationNote,
    receiving: yn(report.isReceivingReportedTreatment),
    reportedTreatment: report.reportedTreatment,
    reportedFrequency: fromDuration(report.reportedTreatmentFrequency),
    notReceiving: report.notReceivingTreatmentReason,
  })
}

export function applySymptom(report: EnrollmentSymptomReportDraft, id: string, value: string | null, historical: boolean, other: boolean): Partial<EnrollmentSymptomReportDraft> {
  const keep = <T extends Partial<EnrollmentSymptomReportDraft>>(cleared: T): T | Record<string, never> => (historical ? {} : cleared)
  switch (id) {
    case "discomfort": {
      const hasDiscomfort = value === "unknown" ? null : toBool(value)
      return {
        hasDiscomfort,
        ...keep(hasDiscomfort === true ? { checkupMotivation: null } : hasDiscomfort === false ? { signsAndSymptoms: null } : { signsAndSymptoms: null, checkupMotivation: null }),
      }
    }
    case "signs":
      return { signsAndSymptoms: value }
    case "motivation":
      return { checkupMotivation: value }
    case "consulted": {
      const hasMedicalConsultation = toBool(value) ?? null
      return {
        hasMedicalConsultation,
        ...keep(
          hasMedicalConsultation === false
            ? {
                healthCenterId: null,
                specialty: null,
                firstConsultationDate: null,
                appointmentGranted: null,
                grantedAppointmentDate: null,
                appointmentNotGrantedReason: null,
                hasReferral: null,
                referredHealthCenterId: null,
                referralNotProvidedReason: null,
                hasReceivedDiagnosis: null,
                isNonOncologicalDiagnosis: undefined,
                reportedDiagnosis: null,
                nonOncologicalDiagnosis: null,
                suspectedDiagnosis: null,
                nextConsultationDate: null,
                nextConsultationSpecialty: null,
                nextConsultationNote: null,
              }
            : { noMedicalConsultationReason: null },
        ),
      }
    }
    case "noConsult":
      return { noMedicalConsultationReason: value }
    case "center":
      return { healthCenterId: value }
    case "specialty":
      return { specialty: value }
    case "granted": {
      const appointmentGranted = toBool(value) ?? null
      return {
        appointmentGranted,
        ...keep(
          appointmentGranted === true
            ? { appointmentNotGrantedReason: null }
            : appointmentGranted === false
              ? { grantedAppointmentDate: null }
              : { grantedAppointmentDate: null, appointmentNotGrantedReason: null },
        ),
      }
    }
    case "grantedDate":
      return { grantedAppointmentDate: value }
    case "notGrantedReason":
      return { appointmentNotGrantedReason: value }
    case "firstDate":
      return { firstConsultationDate: value }
    case "searchDuration":
      return { diagnosisSearchDuration: toDuration(value) }
    case "referral": {
      const notRequired = value === "not-required"
      const hasReferral = notRequired ? false : toTri(value)
      const wasNotRequired = report.referralNotProvidedReason === REFERRAL_NOT_REQUIRED_REASON
      return {
        hasReferral,
        ...keep({
          referredHealthCenterId: hasReferral === true ? report.referredHealthCenterId : null,
          referralNotProvidedReason: hasReferral === false ? report.referralNotProvidedReason : null,
        }),
        ...(notRequired
          ? { referralNotProvidedReason: REFERRAL_NOT_REQUIRED_REASON }
          : wasNotRequired ? { referralNotProvidedReason: null } : {}),
      }
    }
    case "referredCenter":
      return { referredHealthCenterId: value }
    case "referralReason":
      return { referralNotProvidedReason: value }
    case "hasReceived":
      return {
        hasReceivedDiagnosis: value === "yes",
        ...keep(value === "yes" ? {} : {
          isNonOncologicalDiagnosis: undefined,
          reportedDiagnosis: null,
          nonOncologicalDiagnosis: null,
          suspectedDiagnosis: null,
        }),
      }
    case "diagnosisKinds": {
      const kinds = value?.split(",") ?? []
      return {
        isNonOncologicalDiagnosis: undefined,
        reportedDiagnosis: null,
        nonOncologicalDiagnosis: kinds.includes("NON_ONCOLOGICAL")
          ? report.nonOncologicalDiagnosis ?? (other ? report.reportedDiagnosis ?? "" : "")
          : null,
        suspectedDiagnosis: kinds.includes("SUSPECTED") ? report.suspectedDiagnosis ?? "" : null,
        nonOncologicalDiagnosisDate: kinds.includes("NON_ONCOLOGICAL") ? report.nonOncologicalDiagnosisDate : undefined,
        suspectedDiagnosisDate: kinds.includes("SUSPECTED") ? report.suspectedDiagnosisDate : undefined,
      }
    }
    case "legacyDiagnosis":
      return { reportedDiagnosis: value }
    case "reportedText":
      return { nonOncologicalDiagnosis: value ?? "", reportedDiagnosis: null, isNonOncologicalDiagnosis: undefined }
    case "suspected":
      return { suspectedDiagnosis: value ?? "" }
    case "nonOncologicalDate":
      return { nonOncologicalDiagnosisDate: value ?? undefined }
    case "suspectedDate":
      return { suspectedDiagnosisDate: value ?? undefined }
    case "nextDate":
      return { nextConsultationDate: value }
    case "nextSpecialty":
      return { nextConsultationSpecialty: value }
    case "nextNote":
      return { nextConsultationNote: value }
    case "receiving": {
      const isReceivingReportedTreatment = toBool(value)
      return {
        isReceivingReportedTreatment,
        ...keep(
          isReceivingReportedTreatment
            ? { notReceivingTreatmentReason: null }
            : { reportedTreatment: null, reportedTreatmentFrequency: undefined },
        ),
      }
    }
    case "reportedTreatment":
      return { reportedTreatment: value }
    case "reportedFrequency":
      return { reportedTreatmentFrequency: toDuration(value) }
    case "notReceiving":
      return { notReceivingTreatmentReason: value }
    default:
      return {}
  }
}
