import { parseDateKey } from "@/lib/local-date"
import type {
  CreatePatientDiagnosisInput,
  CreatePatientAddressInput,
  CreatePatientInsuranceInput,
  CreatePatientHealthBackgroundAssessmentInput,
  CreatePatientSisAffiliationInput,
  CreatePatientSymptomReportInput,
  CreatePatientTreatmentInput,
  CreatePatientSocialReferralInput,
  CreatePatientSocialReferralUpdateInput,
  DeactivatePatientInput,
  PatientDetailsInput,
  TransitionPatientDiagnosticStatusDto,
} from "@/api/patients"
import type { DurationDraft } from "@/types/duration"
import type { FixedWaitTimeRecall } from "@/types/wait-time-recall"

const DRAFT_DIAGNOSIS_ID = "__DRAFT_DIAGNOSIS__"

export function draftDiagnosisOptionId(draftId: string) {
  return `${DRAFT_DIAGNOSIS_ID}:${draftId}`
}

export function isDraftDiagnosisOptionId(value: string) {
  return value.startsWith(`${DRAFT_DIAGNOSIS_ID}:`)
}

export function draftDiagnosisIdFromOption(value: string) {
  return value.slice(`${DRAFT_DIAGNOSIS_ID}:`.length)
}

export type DiagnosisDecisionMode = "REPLACE" | "PARALLEL"

export type DiagnosisDraft = Omit<
  CreatePatientDiagnosisInput,
  "followUpId" | "waitTimeForDiagnosis" | "mode" | "replacementDiagnosisId"
> & {
  draftId: string
  mode: DiagnosisDecisionMode | "EDIT"
  replacementDiagnosisId?: string
  editedDiagnosisId?: string
  waitTimeForDiagnosis?: DurationDraft
  waitTimeForDiagnosisManuallyEdited?: boolean
  remembersWaitTimeForDiagnosis?: boolean
  waitTimeRecall?: FixedWaitTimeRecall
}
export type TreatmentDecisionMode = "REPLACE" | "PARALLEL"
export type TreatmentDraft = Omit<
  CreatePatientTreatmentInput,
  "followUpId" | "seriesId"
> & {
  mode: TreatmentDecisionMode
  seriesId?: string
}
export type SocialNoteType = "SOCIAL_WORKER" | "CONADIS" | "FISSAL"
export type SocialNoteDraft = {
  type: SocialNoteType
  note: string
}
export type SocialReferralDraft = Omit<
  CreatePatientSocialReferralInput,
  "followUpId" | "openedAt"
> & { clientId: string }
export type SocialReferralUpdateDraft = Omit<
  CreatePatientSocialReferralUpdateInput,
  "followUpId"
> & { referralId: string }
export type InsuranceDraft = Omit<CreatePatientInsuranceInput, "followUpId">
export type SisAffiliationDraft = Omit<
  CreatePatientSisAffiliationInput,
  "followUpId"
>
export type HealthBackgroundAssessmentDraft = Omit<
  CreatePatientHealthBackgroundAssessmentInput,
  "followUpId"
>
export type SymptomReportDraft = Omit<
  CreatePatientSymptomReportInput,
  | "followUpId"
  | "symptomDuration"
  | "symptomFrequency"
  | "diagnosisSearchDuration"
  | "reportedTreatmentFrequency"
  | "hasDiscomfort"
  | "hasMedicalConsultation"
  | "isAwaitingDiagnosis"
  | "hasReferral"
  | "hasReceivedDiagnosis"
> & {
  hasDiscomfort?: boolean | null
  hasMedicalConsultation?: boolean | null
  noMedicalConsultationReason?: string | null
  firstConsultationDate?: string | null
  isAwaitingDiagnosis?: boolean | null
  hasReferral?: boolean | null
  referredHealthCenterId?: string | null
  referralNotProvidedReason?: string | null
  hasReceivedDiagnosis?: boolean | null
  reportedDiagnosis?: string | null
  nextConsultationDate?: string | null
  referredViaSepa?: boolean | null
  attendedPrimaryCareViaSepa?: boolean | null
  firstPrimaryCareViaSepaAt?: string | null
  symptomDuration?: DurationDraft
  symptomFrequency?: DurationDraft
  diagnosisSearchDuration?: DurationDraft
  reportedTreatmentFrequency?: DurationDraft
}

export type NonOncologicalFollowUpDraft = {
  id?: string
  diagnosticStatusEventId?: string | null
  diagnosis: string
  occurredOn?: string | null
  receivesTreatment?: boolean | null
  treatmentName?: string | null
  medication?: string | null
  treatmentFrequency?: DurationDraft
  hasControls?: boolean | null
  controlSpecialty?: string | null
  controlPeriodicity?: DurationDraft
  status?: "ACTIVE" | "DISCHARGED"
  dischargedOn?: string | null
  dischargeReason?: string | null
}

export type DiagnosticStatusDraft = {
  eventId?: string
  status: Exclude<TransitionPatientDiagnosticStatusDto["status"], "SEARCHING">
  diagnosis?: string
  suspectedDiagnosis?: string
  factDate?: string
  diagnosisDate?: string
  supportedBySepa?: boolean
  notes?: string
  healthSubcategory?: TransitionPatientDiagnosticStatusDto["healthSubcategory"]
  fromSymptoms?: boolean
}

export type ProgramDropoutDraft = {
  reason: DeactivatePatientInput["reason"]
  occurredOn?: string
  notes?: string
}
type ContactDraft = {
  interlocutorId: string
  kind: "PATIENT" | "COMPANION" | "NEW_CAREGIVER"
  note?: string
}

export type BenefitsDraft = PatientDetailsInput & { sepaWhatsAppChannelsPending?: boolean }

export interface ClinicalDrafts {
  details?: PatientDetailsInput
  social?: PatientDetailsInput
  benefits?: BenefitsDraft
  diagnoses?: DiagnosisDraft[]
  treatments?: TreatmentDraft[]
  socialNotes?: SocialNoteDraft[]
  socialReferrals?: SocialReferralDraft[]
  socialReferralUpdates?: SocialReferralUpdateDraft[]
  symptomReport?: SymptomReportDraft
  nonOncologicalFollowUp?: NonOncologicalFollowUpDraft
  diagnosticStatus?: DiagnosticStatusDraft
  insurance?: InsuranceDraft
  sisAffiliation?: SisAffiliationDraft
  healthBackground?: HealthBackgroundAssessmentDraft
  address?: Omit<CreatePatientAddressInput, "followUpId">
  temporaryAddress?: Omit<CreatePatientAddressInput, "followUpId">
  contact?: ContactDraft
  programDropout?: ProgramDropoutDraft
}

const durationKey = (value: unknown) => (value && typeof value === "object" ? JSON.stringify(Object.entries(value).filter(([, entry]) => entry != null).sort(([a], [b]) => a.localeCompare(b))) : "")

const nonOncologicalKey = (record: NonOncologicalFollowUpDraft) =>
  JSON.stringify([
    record.id ?? null,
    record.diagnosticStatusEventId ?? null,
    record.diagnosis.trim(),
    record.occurredOn ?? null,
    record.receivesTreatment ?? null,
    record.treatmentName ?? null,
    record.medication ?? null,
    durationKey(record.treatmentFrequency),
    record.hasControls ?? null,
    record.controlSpecialty ?? null,
    durationKey(record.controlPeriodicity),
    record.status ?? null,
    record.dischargedOn ?? null,
    record.dischargeReason ?? null,
  ])

export function sameNonOncologicalFollowUp(a: NonOncologicalFollowUpDraft, b: NonOncologicalFollowUpDraft) {
  return nonOncologicalKey(a) === nonOncologicalKey(b)
}

export function withoutUnchangedNonOncological(drafts: ClinicalDrafts, baseline: NonOncologicalFollowUpDraft | null | undefined): ClinicalDrafts {
  const record = drafts.nonOncologicalFollowUp
  if (!record || !baseline || !record.id || !sameNonOncologicalFollowUp(record, baseline)) return drafts
  const { nonOncologicalFollowUp: _unchanged, ...rest } = drafts
  void _unchanged
  return rest
}

export function orphanTreatmentDrafts(drafts: ClinicalDrafts): TreatmentDraft[] {
  const known = new Set((drafts.diagnoses ?? []).filter((d) => d.mode !== "EDIT").map((d) => draftDiagnosisOptionId(d.draftId)))
  return (drafts.treatments ?? []).filter((t) => isDraftDiagnosisOptionId(t.diagnosisId) && !known.has(t.diagnosisId))
}

export function treatmentsLinkedToDiagnosisDraft(drafts: ClinicalDrafts, draftId: string): TreatmentDraft[] {
  const optionId = draftDiagnosisOptionId(draftId)
  return (drafts.treatments ?? []).filter((t) => t.diagnosisId === optionId)
}

export function clinicalDetailsInput(drafts: ClinicalDrafts): PatientDetailsInput {
  const { sepaWhatsAppChannelsPending, sepaWorkshopResponse, ...benefits } = drafts.benefits ?? {}
  if (sepaWhatsAppChannelsPending) throw new Error("Selecciona al menos un canal de WhatsApp.")
  if (sepaWorkshopResponse?.attended && (
    !sepaWorkshopResponse.workshops.length
    || sepaWorkshopResponse.workshops.some(({ name, occurredOn }) => !name.trim() || !parseDateKey(occurredOn))
  )) {
    throw new Error("Completa el nombre y la fecha de cada charla o taller.")
  }
  const details = {
    ...drafts.details,
    ...drafts.social,
    ...benefits,
    ...(sepaWorkshopResponse ? { sepaWorkshopResponse } : {}),
  }
  if (details.hasChildren && details.childrenCount === undefined) {
    throw new Error("Indica una cantidad de hijos mayor a cero o selecciona «No indica».")
  }
  return details
}

export function hasAnyClinicalDraft(drafts: ClinicalDrafts): boolean {
  return Boolean(
    drafts.details ||
    drafts.social ||
    drafts.benefits ||
    drafts.diagnoses?.length ||
    drafts.treatments?.length ||
    drafts.socialNotes?.length ||
    drafts.socialReferrals?.length ||
    drafts.socialReferralUpdates?.length ||
    drafts.symptomReport ||
    drafts.nonOncologicalFollowUp ||
    drafts.diagnosticStatus ||
    drafts.insurance ||
    drafts.sisAffiliation ||
    drafts.healthBackground ||
    drafts.address ||
    drafts.temporaryAddress ||
    drafts.contact ||
    drafts.programDropout,
  )
}
