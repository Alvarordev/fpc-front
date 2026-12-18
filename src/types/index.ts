// ============================================================
// Enums — exact matches to backend Java enums
// ============================================================

import type { DurationDraft } from "./duration"
import type { IdentityDocumentType } from "./identity-document"
import type { LodgingCostPeriod } from "@/pages/enrolamiento/_utils/address-housing"

export type { DurationDraft, DurationInput, DurationUnit } from "./duration"

export type PatientRole = "UNKNOWN" | "PATIENT" | "COMPANION"

export type PatientStatus = "UNENROLLED" | "ENROLLED"

export type PatientActivityStatus = "ACTIVE" | "INACTIVE" | "REACTIVE"

export type PatientHealthPhase =
  | "CANCER_DIAGNOSIS"
  | "ANNUAL_CHECKUP"
  | "SIGNS_AND_SYMPTOMS"

export type EducationLevel =
  | "NONE"
  | "INITIAL"
  | "PRIMARY_INCOMPLETE"
  | "PRIMARY"
  | "SECONDARY_INCOMPLETE"
  | "SECONDARY"
  | "TECHNICAL_INCOMPLETE"
  | "TECHNICAL"
  | "HIGHER_INCOMPLETE"
  | "HIGHER"

export type InsuranceType = string

export type EpsProvider = string

export type CancerStage =
  | "STAGE_1"
  | "STAGE_2"
  | "STAGE_3"
  | "STAGE_4"
  | "UNKNOWN"

export type AvailabilityStatus = "AVAILABLE" | "RESERVED"

export type ReferralType =
  | "PSYCHIATRY"
  | "NEUROLOGY"
  | "CONTINUE_PSYCHOLOGY"
  | "PSYCHOONCOLOGIST"
  | "NONE"

export type UserRole = "ADMIN" | "FOUNDATION" | "AGENT" | "VOLUNTEER"

export type AffiliationType = "PATIENT" | "FAMILY"

export type CompanionContactRole = "PRIMARY" | "SECONDARY"

export type EnrollmentContactSource = "PATIENT" | "CALLER" | "NEW"

/** UI-only value used to keep the `No menciona` selection visible. */
export const UNKNOWN_BIRTH_DEPARTMENT = "__NO_MENCIONA__"

export type MedicalConsultationStatus =
  | "NOT_OBTAINED"
  | "SCHEDULED"
  | "ATTENDED"

export type PsychooncologySupportModality = "CALL" | "VIDEO_CALL"

export type AddressType = "PERMANENT" | "TEMPORARY"

export type PeruDepartment =
  | "AMAZONAS"
  | "ANCASH"
  | "APURIMAC"
  | "AREQUIPA"
  | "AYACUCHO"
  | "CAJAMARCA"
  | "CALLAO"
  | "CUSCO"
  | "HUANCAVELICA"
  | "HUANUCO"
  | "ICA"
  | "JUNIN"
  | "LA_LIBERTAD"
  | "LAMBAYEQUE"
  | "LIMA"
  | "LORETO"
  | "MADRE_DE_DIOS"
  | "MOQUEGUA"
  | "PASCO"
  | "PIURA"
  | "PUNO"
  | "SAN_MARTIN"
  | "TACNA"
  | "TUMBES"
  | "UCAYALI"

// ============================================================
// Auth
// ============================================================

export interface User {
  id: string
  email: string
  role: UserRole
  isActive?: boolean
  createdAt?: string
  updatedAt?: string
}

export interface LoginRequest {
  email: string
  password: string
}

// ============================================================
// Patients — requests
// ============================================================

export interface CreatePatientRequest {
  fullName: string
  documentType?: IdentityDocumentType | null
  /** Identity document number (DNI, CE or CPP per `documentType`). */
  dni?: string | null
  birthDate?: string | null
  gender?: string | null
  primaryPhone: string
  secondaryPhone?: string | null
  hasWhatsapp?: boolean
  role?: PatientRole
  status?: PatientStatus | null
  email?: string | null
}

export interface EnrollPatientDetailsRequest {
  birthDepartment?: string | null
  birthCountry?: string | null
  /** UI-only; omitted from the enrollment payload. */
  bornInPeru?: boolean
  primaryHealthCenterId?: string | null
  travelTimeToHospital?: DurationDraft
  emergencyContactName?: string | null
  emergencyContactPhone?: string | null
  zoneType?: string | null
  emergencyContactGender?: string | null
  educationLevel?: string | null
  nativeLanguage?: string | null
  requiresTranslation?: boolean
  evidenceOfDomesticViolence?: boolean | null
  usesWoodStove?: boolean | null
  isWorking?: boolean | null
  receivesFinancialSupport?: boolean | null
  referredToSocialWorker?: boolean | null
  hasConadisCard?: boolean | null
  knowsAboutFissal?: boolean | null
  isDeceased?: boolean | null
}

export interface PsychooncologySupportAssessmentRequest {
  excessiveWorry?: boolean
  emotionalDistressScore?: number
  preferredModality?: PsychooncologySupportModality
}

export interface AddInsuranceRequest {
  insuranceType: InsuranceType
  epsProvider?: EpsProvider | null
  isCurrent: boolean
  changeReason?: string | null
  startDate?: string | null
  endDate?: string | null
}

export interface AddDiagnosisRequest {
  diagnosis: string
  specificDiagnosis?: string | null
  cancerStage?: CancerStage | null
  diagnosisDate?: string | null
  firstSymptomsDate?: string | null
  healthCenterId?: string | null
  referredHealthCenterId?: string | null
  hasReferral?: boolean | null
  currentCareHealthCenterId?: string | null
  referralDate?: string | null
  referralOriginHealthCenterId?: string | null
  noReferralNote?: string | null
  diagnosisSpecialty?: string | null
  symptomLeadingToCheckup?: string | null
  /** How the disease progressed, e.g. metastasis to other organs. */
  diseaseEvolution?: string | null
  waitTimeForDiagnosis?: DurationDraft | null
  hasMedicalReport?: boolean
  isSepaActiveReferral?: boolean | null
  isCurrent: boolean
  changeReason?: string | null
}

export type TreatmentSituation =
  | "EN_PROCESO"
  | "EN_ESPERA"
  | "SUSPENDIDO"
  | "CULMINADO"
  | "EN_BUSQUEDA"
  | "ABANDONADO"
  | "FALLECIDO"
  | "NO_APLICA"
  | "REMISION"

export type CareProgram = "COPHOES" | "PADOMI"

export type InterruptionReason =
  | "ADVERSE_REACTION"
  | "THERAPEUTIC_OPTION_EVAL"
  | "OTHER"

export type MedicationDoseUnit =
  | "MG"
  | "G"
  | "ML"
  | "UI"
  | "TABLET"
  | "DROP"
  | "OTHER"
export type MedicationRoute =
  | "ORAL"
  | "IV"
  | "IM"
  | "SUBCUTANEOUS"
  | "TOPICAL"
  | "OTHER"

export interface AddTreatmentMedicationRequest {
  name: string
  doseAmount?: number
  doseUnit?: MedicationDoseUnit
  doseDescription?: string
  route?: MedicationRoute
  frequency?: DurationDraft
  startDate?: string
  endDate?: string
  isActive?: boolean
  notes?: string
}

export interface AddTreatmentRequest {
  diagnosisId: string
  treatmentType: string
  treatmentFrequency?: DurationDraft
  isReferred?: boolean
  sourceHealthCenterId?: string
  receivingHealthCenterId?: string
  startDate?: string | null
  endDate?: string | null
  isCurrent: boolean
  changeReason?: string | null
  notReceivingReason?: string | null
  treatmentSituation?: TreatmentSituation | null
  operationName?: string | null
  chemotherapyRoute?: string | null
  careProgram?: CareProgram | null
  receivesTeleconsultation?: boolean | null
  teleconsultationNote?: string | null
  teleconsultationSpecialties?: string[] | null
  treatmentAbandonmentReason?: string | null
  interruptionReason?: InterruptionReason | null
  interruptionReasonOther?: string | null
  hasLatestPrescription?: boolean
  latestPrescriptionDate?: string | null
  medications?: AddTreatmentMedicationRequest[]
}

export interface AddMedicalAppointmentRequest {
  healthCenterId?: string | null
  specialty?: string | null
  appointmentDate?: string | null
  nextAppointmentDate?: string | null
  nextAppointmentSpecialty?: string | null
  hasReferralSheet?: boolean
  referredTo?: string | null
  referralNotProvidedReason?: string | null
  difficulties?: string | null
  isFirstConsultation?: boolean
}

export interface AddSisAffiliationRequest {
  canAffiliate: boolean
  affiliatedViaSepa?: boolean | null
  expectedDate?: string | null
  cantAffiliateReason?: string | null
  comments?: string | null
}

export type HealthBackgroundCause =
  | "DIAGNOSIS"
  | "TREATMENT"
  | "NATURAL_CONDITION"

export interface ActiveComorbidityRequest {
  conditionName: string
  treatmentDescription?: string
  followUpSpecialty?: string
}

export interface LimitationRequest {
  description: string
  cause: HealthBackgroundCause
}

export interface FamilyCancerHistoryRequest {
  relationship: string
  cancerType?: string
}

export interface HealthBackgroundAssessmentRequest {
  hasPsychiatry?: boolean | null
  activeComorbidities?: ActiveComorbidityRequest[]
  limitations?: LimitationRequest[]
  familyCancerHistory?: FamilyCancerHistoryRequest[]
}

export type FirstTreatmentStatus = "YES" | "NO" | "DOES_NOT_REMEMBER"

export interface EnrollmentMetadataRequest {
  caseComments?: string | null
  startTime?: string | null
  endTime?: string | null
  dataPolicyAccepted?: boolean
  informedConsentAccepted?: boolean
  affiliationType?: AffiliationType
  isOncologicalPatient?: boolean
  programEntryPoint?: string | null
  programEntrySubSource?: string | null
  currentlyAttendingConsultations?: boolean | null
  currentlyReceivingTreatment?: boolean | null
  notAttendingConsultationsNote?: string | null
  notReceivingTreatmentReason?: string | null
  /** "¿Cuándo fue su primer tratamiento?". Solo YES lleva fecha. */
  firstTreatmentStatus?: FirstTreatmentStatus | null
  firstTreatmentDate?: string | null
  surveyAccepted?: boolean
  agentId?: string | null
}

export interface SymptomReportRequest {
  hasDiscomfort?: boolean | null
  checkupMotivation?: string | null
  signsAndSymptoms?: string | null
  symptomDuration?: DurationDraft
  symptomFrequency?: DurationDraft
  hasMedicalConsultation?: boolean | null
  noMedicalConsultationReason?: string | null
  firstConsultationDate?: string | null
  appointmentGranted?: boolean | null
  grantedAppointmentDate?: string | null
  appointmentNotGrantedReason?: string | null
  isAwaitingDiagnosis?: boolean | null
  hasReferral?: boolean | null
  referredHealthCenterId?: string | null
  referralNotProvidedReason?: string | null
  nextConsultationDate?: string | null
  nextConsultationSpecialty?: string | null
  nextConsultationNote?: string | null
  hasSoughtMedicalConsultation?: boolean
  /** Legacy fields kept so persisted historical drafts can be read safely. */
  hasRequestedMedicalConsultation?: boolean | null
  consultationStatus?: MedicalConsultationStatus | null
  consultationNotObtainedReason?: string | null
  healthCenterId?: string | null
  specialty?: string | null
  indicationsReceived?: string | null
  diagnosisSearchDuration?: DurationDraft
  hasReceivedDiagnosis?: boolean | null
  reportedDiagnosis?: string | null
  nonOncologicalDiagnosis?: string | null
  suspectedDiagnosis?: string | null
  /** Fecha del hecho del diagnóstico no oncológico. */
  nonOncologicalDiagnosisDate?: string
  /** Fecha del hecho del posible diagnóstico. */
  suspectedDiagnosisDate?: string
  isReceivingReportedTreatment?: boolean | null
  reportedTreatment?: string | null
  reportedTreatmentFrequency?: DurationDraft
  notReceivingTreatmentReason?: string | null
}

export interface EnrollmentAddressRequest {
  type: AddressType
  department?: PeruDepartment
  isPrimary?: boolean
  address?: string
  district?: string
  province?: string
  reference?: string
  locationUrl?: string
  /** Catalog `location_share_status`. */
  locationShareStatus?: string
  locationShareStatusOther?: string
  /** Catalog `temporary_housing_type`; TEMPORARY addresses only. */
  housingType?: string
  housingTypeOther?: string
  shelterName?: string
  travelTimeToHospital?: DurationDraft
  /** Average spend in soles when renting lodging. */
  averageLodgingCost?: number
  averageLodgingCostPeriod?: LodgingCostPeriod
  dniMatchesAddress?: boolean
  validFrom?: string
  validTo?: string
}

export interface FamilyPreventionTalkInterestRequest {
  /** Código del catálogo `educational_talk`. */
  talk: string
  familyMemberName: string
  familyMemberPhone: string
  familyMemberEmail: string
}

// ============================================================
// Volunteers
// ============================================================

export interface Volunteer {
  id: string
  userId: string
  firstName: string
  lastName: string
  specialty: string
  email: string
  phone: string
  birthDate: string | null
  commitmentStartAt: string | null
  commitmentEndAt: string | null
  hasVolunteerCertificate: boolean
  additionalComments: string | null
  completedSustainabilityModule: boolean
  completedDesignThinkingModule: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// ============================================================
// Volunteer Availability
// ============================================================

export interface AvailabilitySlot {
  id: string
  volunteerId: string
  date: string
  startTime: string
  endTime: string
  status: AvailabilityStatus
  recurrenceId?: string | null
}

export const REFERRAL_NOT_REQUIRED_REASON = "No requiere"
