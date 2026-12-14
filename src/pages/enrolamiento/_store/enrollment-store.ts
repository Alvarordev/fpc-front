import { create } from "zustand"
import { persist } from "zustand/middleware"
import type {
  CreatePatientRequest,
  EnrollPatientDetailsRequest,
  AddInsuranceRequest,
  SymptomReportRequest,
  AddDiagnosisRequest,
  AddTreatmentRequest,
  AddMedicalAppointmentRequest,
  AddSisAffiliationRequest,
  EnrollmentAddressRequest,
  FamilyPreventionTalkInterestRequest,
  EnrollmentMetadataRequest,
  PatientHealthPhase,
  EnrollmentContactSource,
  PsychooncologySupportAssessmentRequest,
} from "@/types"
import { normalizeDuration } from "@/types/duration"
import type { FixedWaitTimeRecall } from "@/types/wait-time-recall"

export const TOTAL_STEPS = 8

export const STEP_LABELS: Record<number, string> = {
  1: "Inicio",
  2: "Datos",
  3: "Identificación",
  4: "Consentimiento",
  5: "Paciente",
  6: "Categorización",
  7: "Atención",
  8: "Cierre",
}

export type CategoriaClinica = Exclude<
  PatientHealthPhase,
  "ANNUAL_CHECKUP"
> | null

export type RejectionReason = "q3_no" | "q8_no"
export type EnrollmentMode = "OPERATIONAL" | "HISTORICAL"

export interface CompanionDraft {
  fullName: string
  primaryPhone: string
  secondaryPhone?: string
  dni?: string
  birthDate?: string
  gender?: string
  email?: string
  hasWhatsapp?: boolean
  relationship?: string
  isCaregiver?: boolean
  isPrimaryContact?: boolean
  /** Marcado como contacto secundario en el paso Paciente. */
  isSecondaryContact?: boolean
}

export type EnrollmentContactDraft = CompanionDraft

export interface EnrollmentNoteDraft {
  text: string
}

export type EnrollmentMetadataDraft = EnrollmentMetadataRequest & {
  startTime?: string
  endTime?: string
  comments?: string
  enrollmentNotes?: EnrollmentNoteDraft[]
  surveyAccepted?: boolean
  affiliationType?: string
  isOncologicalPatient?: boolean
  assignedAgentId?: string
  hasCaregiver?: boolean
}

export type EnrollmentSymptomReportDraft = SymptomReportRequest & {
  isNonOncologicalDiagnosis?: boolean
}

export interface EnrollmentDraft {
  patientId: string | null
  prospectReferralId?: string
  historicalEnrollmentDate: string
  patientData: CreatePatientRequest
  details: EnrollPatientDetailsRequest
  insurance: AddInsuranceRequest
  symptomReport: EnrollmentSymptomReportDraft
  diagnoses: EnrollmentDiagnosisDraft[]
  treatments: EnrollmentTreatmentDraft[]
  addresses: EnrollmentAddressRequest[]
  /** Una consulta por cada diagnóstico al que el paciente asiste (`diagnosisRef`). */
  medicalAppointments: EnrollmentAppointmentDraft[]
  familyPreventionTalkInterests: FamilyPreventionTalkInterestRequest[]
  psychooncologySupportAssessment: PsychooncologySupportAssessmentRequest
  sisAffiliation: AddSisAffiliationRequest
  companion: CompanionDraft
  /**
   * Contacto principal: el paciente, quien llama (`companion`) o uno de los
   * acompañantes de `contactPeople` (el que lleva `isPrimaryContact`).
   */
  primaryContactSource?: EnrollmentContactSource
  /** Acompañantes agregados en el paso Paciente. Cada uno puede ser contacto secundario. */
  contactPeople: EnrollmentContactDraft[]
  /** "¿Tiene contactos secundarios?". Los secundarios se marcan en quien llama o en `contactPeople`. */
  secondaryContactEnabled?: boolean
  enrollmentMetadata: EnrollmentMetadataDraft
}

export function serializeEnrollmentNotes(notes: EnrollmentNoteDraft[]) {
  return notes
    .map((note) => note.text.trim())
    .filter(Boolean)
    .join("\n\n")
}

export function getEnrollmentNotes(metadata: EnrollmentMetadataDraft) {
  if (metadata.enrollmentNotes?.length) return metadata.enrollmentNotes

  const legacyComment = metadata.comments?.trim()
  return legacyComment ? [{ text: legacyComment }] : []
}

export function getEnrollmentComments(metadata: EnrollmentMetadataDraft) {
  const serializedNotes = metadata.enrollmentNotes?.length
    ? serializeEnrollmentNotes(metadata.enrollmentNotes)
    : ""
  return serializedNotes || metadata.comments?.trim() || undefined
}

export type EnrollmentDiagnosisDraft = AddDiagnosisRequest & {
  draftId: string
  /** UI-only; when false the API receives no firstSymptomsDate. */
  remembersFirstSymptomsDate?: boolean
  waitTimeForDiagnosisManuallyEdited?: boolean
  /** UI-only; when false the API receives the `waitTimeRecall` answer. */
  remembersWaitTimeForDiagnosis?: boolean
  /** UI-only; answer when the wait time isn't remembered as an amount. */
  waitTimeRecall?: FixedWaitTimeRecall
  /** Si el paciente asiste a sus consultas médicas por este diagnóstico. */
  attendingConsultations?: boolean
  notAttendingConsultationsNote?: string | null
}

/** Consulta médica del enrolamiento, ligada al diagnóstico por el que se atiende. */
export type EnrollmentAppointmentDraft = AddMedicalAppointmentRequest & {
  diagnosisRef?: string
}

export type EnrollmentTreatmentDraft = Omit<
  AddTreatmentRequest,
  "diagnosisId"
> & {
  draftId: string
  diagnosisRef: string
}

function newDraftId(prefix: string) {
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2)
  return `${prefix}-${id}`
}

export function createEnrollmentDiagnosisDraft(): EnrollmentDiagnosisDraft {
  return {
    draftId: newDraftId("diagnosis"),
    diagnosis: "",
    isCurrent: true,
    remembersFirstSymptomsDate: true,
    remembersWaitTimeForDiagnosis: true,
  }
}

export function createEnrollmentTreatmentDraft(
  diagnosisRef: string,
): EnrollmentTreatmentDraft {
  return {
    draftId: newDraftId("treatment"),
    diagnosisRef,
    treatmentType: "",
    isCurrent: true,
    isReferred: false,
  }
}

export const DEFAULT_DRAFT: EnrollmentDraft = {
  patientId: null,
  historicalEnrollmentDate: "",
  patientData: { fullName: "", primaryPhone: "" },
  details: {},
  insurance: { insuranceType: "SIS", isCurrent: true },
  symptomReport: {},
  diagnoses: [createEnrollmentDiagnosisDraft()],
  treatments: [],
  addresses: [],
  medicalAppointments: [],
  familyPreventionTalkInterests: [],
  psychooncologySupportAssessment: {},
  sisAffiliation: { canAffiliate: true },
  companion: { fullName: "", primaryPhone: "" },
  primaryContactSource: undefined,
  contactPeople: [],
  secondaryContactEnabled: false,
  enrollmentMetadata: {},
}

type RawSymptomReport = Partial<EnrollmentDraft["symptomReport"]> &
  Record<string, unknown>

const LEGACY_DURATION_FIELDS = [
  "symptomDuration",
  "symptomFrequency",
  "diagnosisSearchDuration",
  "reportedTreatmentFrequency",
] as const

function normalizeSymptomReport(
  raw: RawSymptomReport | undefined,
): EnrollmentDraft["symptomReport"] {
  const normalized = {
    ...DEFAULT_DRAFT.symptomReport,
    ...(raw ?? {}),
  } as EnrollmentDraft["symptomReport"] & Record<string, unknown>

  // Keep legacy values when a hidden field is absent or cannot be normalized.
  // Historical drafts must not lose information just because the new form no
  // longer renders that field.
  for (const field of LEGACY_DURATION_FIELDS) {
    if (!raw || !Object.prototype.hasOwnProperty.call(raw, field)) continue
    const normalizedValue = normalizeDuration(raw[field])
    if (normalizedValue) normalized[field] = normalizedValue
  }

  return normalized
}

function normalizeDraft(
  draft: Partial<EnrollmentDraft> | undefined,
): EnrollmentDraft {
  type LegacyDiagnosisDraft = Partial<EnrollmentDiagnosisDraft> & {
    waitTimeForDiagnosis?: unknown
  }
  type LegacyTreatmentDraft = Partial<EnrollmentTreatmentDraft> & {
    diagnosisId?: string
    healthCenterId?: unknown
    treatmentFrequency?: unknown
    treatmentSituation?: unknown
    medications?: unknown
  }
  type RawEnrollmentDraft = Partial<EnrollmentDraft> & {
    diagnosis?: LegacyDiagnosisDraft
    treatment?: LegacyTreatmentDraft
    // Forma anterior de los contactos (un principal y un secundario sueltos).
    primaryContact?: EnrollmentContactDraft
    secondaryContactSource?: EnrollmentContactSource
    secondaryContact?: EnrollmentContactDraft
    additionalSecondaryContacts?: EnrollmentContactDraft[]
  }
  const raw = draft as RawEnrollmentDraft | undefined
  // Legacy drafts (persisted before the companion step was expanded) stored the
  // companion's name/phone as loose strings on enrollmentMetadata — migrate them
  // into `companion` so in-progress work isn't lost.
  const legacyMeta = raw?.enrollmentMetadata as
    | (EnrollmentDraft["enrollmentMetadata"] & {
        nombreTercero?: string
        telefonoTercero?: string
        surveyRating?: number
      })
    | undefined
  const migratedCompanion: Partial<CompanionDraft> = {}
  if (!raw?.companion && legacyMeta?.nombreTercero)
    migratedCompanion.fullName = legacyMeta.nombreTercero
  if (!raw?.companion && legacyMeta?.telefonoTercero)
    migratedCompanion.primaryPhone = legacyMeta.telefonoTercero
  const restMeta = { ...legacyMeta }
  delete restMeta.nombreTercero
  delete restMeta.telefonoTercero
  delete restMeta.surveyRating
  const enrollmentNotes = normalizeEnrollmentNotes(
    legacyMeta?.enrollmentNotes,
    legacyMeta?.comments,
  )

  const legacyCompanion = {
    ...DEFAULT_DRAFT.companion,
    ...migratedCompanion,
    ...raw?.companion,
  }
  const rawPrimarySource = raw?.primaryContactSource
  const inferredPrimarySource =
    rawPrimarySource ??
    (legacyCompanion.fullName.trim()
      ? legacyMeta?.affiliationType === "FAMILY"
        ? "CALLER"
        : legacyMeta?.hasCaregiver === true
          ? "NEW"
          : undefined
      : undefined)
  const inferredPrimaryContact =
    raw?.primaryContact ??
    (inferredPrimarySource === "NEW" && !raw?.contactPeople ? legacyCompanion : undefined)
  const contactPeople: EnrollmentContactDraft[] =
    raw?.contactPeople ?? [
      ...(inferredPrimarySource === "NEW" && inferredPrimaryContact?.fullName.trim()
        ? [{ ...inferredPrimaryContact, isPrimaryContact: true }]
        : []),
      ...(raw?.secondaryContactEnabled && raw?.secondaryContactSource === "NEW" && raw?.secondaryContact?.fullName.trim()
        ? [{ ...raw.secondaryContact, isSecondaryContact: true }]
        : []),
      ...(raw?.secondaryContactEnabled ? (raw?.additionalSecondaryContacts ?? []) : [])
        .filter((person) => person.fullName.trim())
        .map((person) => ({ ...person, isSecondaryContact: true })),
    ]

  const legacyDetails = raw?.details as
    | (EnrollmentDraft["details"] & {
        currentAddress?: string | null
        currentDistrict?: string | null
        currentDepartment?: string | null
        dniMatchesAddress?: boolean | null
        travelTimeToHospital?: unknown
      })
    | undefined
  const migratedAddresses =
    raw?.addresses ??
    (legacyDetails?.currentAddress ||
    legacyDetails?.currentDistrict ||
    legacyDetails?.currentDepartment
      ? [
          {
            type: "PERMANENT" as const,
            isPrimary: true,
            address: legacyDetails.currentAddress ?? undefined,
            district: legacyDetails.currentDistrict ?? undefined,
            department: undefined,
            dniMatchesAddress: legacyDetails.dniMatchesAddress ?? undefined,
          },
        ]
      : [])
  const legacyDiagnosis = raw?.diagnosis
  const legacyTreatment = raw?.treatment
  const legacySymptoms = draft?.symptomReport as RawSymptomReport | undefined
  const oldTreatmentSituation: Record<
    string,
    EnrollmentTreatmentDraft["treatmentSituation"]
  > = {
    "En curso": "EN_PROCESO",
    "Por iniciar": "EN_ESPERA",
    "Suspendido temporalmente": "SUSPENDIDO",
    Finalizado: "CULMINADO",
    "En evaluación": "EN_ESPERA",
  }
  const normalizeMedications = (
    medications: unknown,
  ): EnrollmentTreatmentDraft["medications"] =>
    Array.isArray(medications)
      ? medications.map((medication) => {
          const item = medication as Record<string, unknown>
          return {
            name: typeof item.name === "string" ? item.name : "",
            doseAmount:
              typeof item.doseAmount === "number" ? item.doseAmount : undefined,
            doseUnit: item.doseUnit as NonNullable<
              EnrollmentTreatmentDraft["medications"]
            >[number]["doseUnit"],
            doseDescription:
              typeof item.doseDescription === "string"
                ? item.doseDescription
                : undefined,
            route: item.route as NonNullable<
              EnrollmentTreatmentDraft["medications"]
            >[number]["route"],
            frequency: normalizeDuration(item.frequency),
            startDate:
              typeof item.startDate === "string" ? item.startDate : undefined,
            endDate:
              typeof item.endDate === "string" ? item.endDate : undefined,
            isActive:
              typeof item.isActive === "boolean" ? item.isActive : undefined,
            notes: typeof item.notes === "string" ? item.notes : undefined,
          }
        })
      : undefined

  const diagnosisInputs = Array.isArray(raw?.diagnoses)
    ? raw.diagnoses.length
      ? raw.diagnoses
      : DEFAULT_DRAFT.diagnoses
    : legacyDiagnosis
      ? [legacyDiagnosis]
      : DEFAULT_DRAFT.diagnoses
  const diagnoses = diagnosisInputs.map((diagnosis, index) => {
    const legacy = diagnosis as LegacyDiagnosisDraft & {
      firstSymptomsDateUnknown?: boolean
      waitTimeForDiagnosisUnknown?: boolean
    }
    const remembersFirstSymptomsDate =
      diagnosis.remembersFirstSymptomsDate ??
      (legacy.firstSymptomsDateUnknown === undefined
        ? true
        : !legacy.firstSymptomsDateUnknown)
    const remembersWaitTimeForDiagnosis =
      diagnosis.remembersWaitTimeForDiagnosis ??
      (legacy.waitTimeForDiagnosisUnknown === undefined
        ? true
        : !legacy.waitTimeForDiagnosisUnknown)

    return {
      ...createEnrollmentDiagnosisDraft(),
      ...diagnosis,
      draftId: diagnosis.draftId ?? `diagnosis-${index + 1}`,
      remembersFirstSymptomsDate,
      remembersWaitTimeForDiagnosis,
      waitTimeForDiagnosis: normalizeDuration(diagnosis.waitTimeForDiagnosis),
    }
  })

  const hasLegacyTreatmentData = Boolean(
    legacyTreatment &&
    Object.entries(legacyTreatment).some(([key, value]) => {
      if (key === "diagnosisId" || key === "isCurrent") return false
      if (value == null) return false
      if (typeof value === "string") return value.trim().length > 0
      if (Array.isArray(value)) return value.length > 0
      return true
    }),
  )
  const treatmentInputs = Array.isArray(raw?.treatments)
    ? raw.treatments
    : hasLegacyTreatmentData
      ? [legacyTreatment!]
      : []
  const treatments = treatmentInputs.map((treatment, index) => {
    const legacy = treatment as LegacyTreatmentDraft
    const healthCenterId = legacy.healthCenterId
    const treatmentValues = { ...legacy }
    delete treatmentValues.diagnosisId
    delete treatmentValues.healthCenterId
    return {
      ...treatmentValues,
      draftId: legacy.draftId ?? `treatment-${index + 1}`,
      diagnosisRef: legacy.diagnosisRef ?? diagnoses[0]?.draftId ?? "",
      ...(typeof healthCenterId === "string" &&
      legacy.receivingHealthCenterId === undefined
        ? { receivingHealthCenterId: healthCenterId }
        : {}),
      treatmentFrequency: normalizeDuration(legacy.treatmentFrequency),
      treatmentSituation:
        oldTreatmentSituation[String(legacy.treatmentSituation)] ??
        (legacy.treatmentSituation as EnrollmentTreatmentDraft["treatmentSituation"]),
      medications: normalizeMedications(legacy.medications),
    }
  }) as EnrollmentTreatmentDraft[]

  const draftWithoutLegacyClinicalRecords = { ...(raw ?? {}) }
  delete (draftWithoutLegacyClinicalRecords as Record<string, unknown>)
    .diagnosis
  delete (draftWithoutLegacyClinicalRecords as Record<string, unknown>)
    .treatment

  return {
    ...DEFAULT_DRAFT,
    ...draftWithoutLegacyClinicalRecords,
    patientData: { ...DEFAULT_DRAFT.patientData, ...raw?.patientData },
    details: {
      ...DEFAULT_DRAFT.details,
      ...raw?.details,
      travelTimeToHospital: normalizeDuration(
        legacyDetails?.travelTimeToHospital,
      ),
    },
    insurance: { ...DEFAULT_DRAFT.insurance, ...draft?.insurance },
    symptomReport: normalizeSymptomReport(legacySymptoms),
    treatments,
    addresses: migratedAddresses,
    ...consultationsByDiagnosis(
      diagnoses,
      raw?.medicalAppointments ?? [],
      raw?.enrollmentMetadata?.currentlyAttendingConsultations,
      raw?.enrollmentMetadata?.notAttendingConsultationsNote,
    ),
    familyPreventionTalkInterests: (raw?.familyPreventionTalkInterests ?? []).map((item) => {
      const legacy = item as { talk?: string; talkName?: string }
      return { ...item, talk: legacy.talk || legacy.talkName || "" }
    }),
    psychooncologySupportAssessment: raw?.psychooncologySupportAssessment ?? {},
    sisAffiliation: {
      ...DEFAULT_DRAFT.sisAffiliation,
      ...raw?.sisAffiliation,
    },
    companion: {
      ...legacyCompanion,
      ...(raw?.secondaryContactEnabled && raw?.secondaryContactSource === "CALLER" ? { isSecondaryContact: true } : {}),
    },
    primaryContactSource: inferredPrimarySource,
    contactPeople,
    secondaryContactEnabled: raw?.secondaryContactEnabled ?? false,
    enrollmentMetadata: {
      ...DEFAULT_DRAFT.enrollmentMetadata,
      ...restMeta,
      comments: enrollmentNotes.length
        ? serializeEnrollmentNotes(enrollmentNotes)
        : restMeta.comments,
      enrollmentNotes,
    },
  }
}

function normalizeEnrollmentNotes(
  notes: unknown,
  legacyComments: unknown,
): EnrollmentNoteDraft[] {
  const normalizedNotes = Array.isArray(notes)
    ? notes.flatMap((note) => {
        if (!note || typeof note !== "object") return []
        const record = note as Record<string, unknown>
        if (typeof record.text !== "string" || !record.text.trim()) return []
        return [{ text: record.text.trim() }]
      })
    : []

  if (normalizedNotes.length) return normalizedNotes
  if (typeof legacyComments === "string" && legacyComments.trim()) {
    return legacyComments
      .trim()
      .split(/\n\n+/)
      .map((comment) => comment.replace(/^\[[^\]\n]+\]\n/, "").trim())
      .filter(Boolean)
      .map((text) => ({ text }))
  }
  return []
}

function normalizeCategoriaClinica(value: unknown): CategoriaClinica {
  if (value === "signos") return "SIGNS_AND_SYMPTOMS"
  if (value === "diagnostico") return "CANCER_DIAGNOSIS"
  if (value === "SIGNS_AND_SYMPTOMS" || value === "CANCER_DIAGNOSIS") {
    return value
  }
  return null
}

interface EnrollmentState {
  enrollmentMode: EnrollmentMode
  currentStep: number
  draft: EnrollmentDraft
  rejectionReason: RejectionReason | null
  categoriaClinica: CategoriaClinica
  isComplete: boolean
  isSubmitting: boolean
  historicalPatientId: string | null
  historicalFollowUpId: string | null

  goToStep: (step: number) => void
  nextStep: () => void
  prevStep: () => void
  updateDraft: (partial: Partial<EnrollmentDraft>) => void
  setRejection: (reason: RejectionReason) => void
  clearRejection: () => void
  setCategoria: (cat: CategoriaClinica) => void
  completeEnrollment: () => void
  resetEnrollment: () => void
  setSubmitting: (v: boolean) => void
  setHistoricalResult: (patientId: string, followUpId: string) => void
  setEnrollmentMode: (mode: EnrollmentMode) => void
}

export const useEnrollmentStore = create<EnrollmentState>()(
  persist(
    (set) => ({
      enrollmentMode: "OPERATIONAL",
      currentStep: 1,
      draft: { ...DEFAULT_DRAFT },
      rejectionReason: null,
      categoriaClinica: null,
      isComplete: false,
      isSubmitting: false,
      historicalPatientId: null,
      historicalFollowUpId: null,

      goToStep: (step) =>
        set({ currentStep: Math.max(1, Math.min(step, TOTAL_STEPS)) }),
      nextStep: () =>
        set((s) => ({ currentStep: Math.min(s.currentStep + 1, TOTAL_STEPS) })),
      prevStep: () =>
        set((s) => ({ currentStep: Math.max(s.currentStep - 1, 1) })),

      updateDraft: (partial) =>
        set((s) => ({
          draft: normalizeDraft({
            ...s.draft,
            ...partial,
            ...(partial.symptomReport
              ? {
                  symptomReport: {
                    ...s.draft.symptomReport,
                    ...partial.symptomReport,
                  },
                }
              : {}),
          }),
        })),

      setRejection: (reason) => set({ rejectionReason: reason }),
      clearRejection: () => set({ rejectionReason: null }),
      setCategoria: (cat) => set({ categoriaClinica: cat }),

      completeEnrollment: () => set({ isComplete: true }),
      resetEnrollment: () =>
        set({
          currentStep: 1,
          draft: normalizeDraft(DEFAULT_DRAFT),
          rejectionReason: null,
          categoriaClinica: null,
          isComplete: false,
          isSubmitting: false,
          historicalPatientId: null,
          historicalFollowUpId: null,
        }),
      setSubmitting: (v) => set({ isSubmitting: v }),
      setHistoricalResult: (patientId, followUpId) =>
        set({
          historicalPatientId: patientId,
          historicalFollowUpId: followUpId,
        }),
      setEnrollmentMode: (mode) =>
        set((state) =>
          state.enrollmentMode === mode
            ? state
            : {
                enrollmentMode: mode,
                currentStep: 1,
                draft: normalizeDraft(DEFAULT_DRAFT),
                rejectionReason: null,
                categoriaClinica: null,
                isComplete: false,
                isSubmitting: false,
                historicalPatientId: null,
                historicalFollowUpId: null,
              },
        ),
    }),
    {
      name: "fpc-enrollment-draft",
      version: 6,
      migrate: (persistedState) => {
        const persisted = persistedState as Partial<EnrollmentState> | undefined
        return {
          ...persisted,
          enrollmentMode: persisted?.enrollmentMode ?? "OPERATIONAL",
          draft: normalizeDraft(persisted?.draft),
          categoriaClinica: normalizeCategoriaClinica(
            persisted?.categoriaClinica,
          ),
        }
      },
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<EnrollmentState> | undefined
        return {
          ...currentState,
          ...persisted,
          enrollmentMode: persisted?.enrollmentMode ?? "OPERATIONAL",
          draft: normalizeDraft(persisted?.draft),
          categoriaClinica: normalizeCategoriaClinica(
            persisted?.categoriaClinica,
          ),
        }
      },
    },
  ),
)

/**
 * Borradores guardados antes de registrar las consultas por diagnóstico: con un
 * solo diagnóstico, la respuesta general y la consulta pasan a ser de él.
 */
function consultationsByDiagnosis(
  diagnoses: EnrollmentDiagnosisDraft[],
  appointments: EnrollmentAppointmentDraft[],
  attending: boolean | null | undefined,
  note: string | null | undefined,
): Pick<EnrollmentDraft, "diagnoses" | "medicalAppointments"> {
  const only = diagnoses.length === 1 ? diagnoses[0] : undefined
  if (!only || only.attendingConsultations !== undefined || typeof attending !== "boolean")
    return { diagnoses, medicalAppointments: appointments }
  return {
    diagnoses: [{ ...only, attendingConsultations: attending, notAttendingConsultationsNote: attending ? null : (note ?? null) }],
    medicalAppointments: appointments.slice(0, 1).map((item) => ({ ...item, diagnosisRef: item.diagnosisRef ?? only.draftId })),
  }
}
