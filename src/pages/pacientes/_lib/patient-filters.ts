import type {
  PatientActivityStatus,
  PatientFacetsFilters,
  PatientListFilters,
  PatientHealthPhase,
} from "@/api/patients"
import { patientHealthSubcategoryPhase } from "@/lib/patient-health-subcategory"

type FollowUpFilter = "overdue" | "stale" | "none" | "scheduled"
type AgeFilter = "under18" | "18-39" | "40-59" | "60plus"
export type CompanionFilter = "with" | "without"

export type PatientFilterState = {
  search: string
  activityStatus: PatientActivityStatus | null
  healthPhase: PatientHealthPhase | null
  healthSubcategory: string | null
  diagnosis: string | null
  hospital: string | null
  department: string | null
  followUp: FollowUpFilter | null
  age: AgeFilter | null
  companion: CompanionFilter | null
}

export const EMPTY_PATIENT_FILTERS: PatientFilterState = {
  search: "",
  activityStatus: null,
  healthPhase: null,
  healthSubcategory: null,
  diagnosis: null,
  hospital: null,
  department: null,
  followUp: null,
  age: null,
  companion: null,
}

const ACTIVITY = ["ACTIVE", "INACTIVE", "REACTIVE"] as const
const PHASES = ["CANCER_DIAGNOSIS", "ANNUAL_CHECKUP", "SIGNS_AND_SYMPTOMS"] as const
const FOLLOW_UPS = ["overdue", "stale", "none", "scheduled"] as const
const AGES = ["under18", "18-39", "40-59", "60plus"] as const
const COMPANIONS = ["with", "without"] as const

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : null
}

export function readPatientFilters(params: URLSearchParams): PatientFilterState {
  return {
    search: params.get("q")?.trim() ?? "",
    activityStatus: oneOf(params.get("estado"), ACTIVITY),
    healthPhase: oneOf(params.get("fase"), PHASES),
    healthSubcategory: params.get("subcategoria"),
    diagnosis: params.get("diagnostico"),
    hospital: params.get("hospital"),
    department: params.get("departamento"),
    followUp: oneOf(params.get("seguimiento"), FOLLOW_UPS),
    age: oneOf(params.get("edad"), AGES),
    companion: oneOf(params.get("acompanante"), COMPANIONS),
  }
}

function put(params: URLSearchParams, key: string, value: string | null) {
  const trimmed = value?.trim() ?? ""
  if (trimmed) params.set(key, trimmed)
  else params.delete(key)
}

export function writePatientFilters(current: URLSearchParams, filters: PatientFilterState) {
  const next = new URLSearchParams(current)
  put(next, "q", filters.search)
  put(next, "estado", filters.activityStatus)
  put(next, "fase", filters.healthPhase)
  put(next, "subcategoria", filters.healthSubcategory)
  put(next, "diagnostico", filters.diagnosis)
  put(next, "hospital", filters.hospital)
  put(next, "departamento", filters.department)
  put(next, "seguimiento", filters.followUp)
  put(next, "edad", filters.age)
  put(next, "acompanante", filters.companion)
  next.delete("page")
  return next
}

export function subcategoryFitsPhase(subcategory: string | null, phase: string | null) {
  if (!subcategory || !phase || subcategory === "UNASSIGNED") return true
  const mapped = patientHealthSubcategoryPhase[subcategory as keyof typeof patientHealthSubcategoryPhase]
  return !mapped || mapped === phase
}

export function panelFilterCount(filters: PatientFilterState) {
  return [
    filters.healthPhase,
    filters.healthSubcategory,
    filters.diagnosis,
    filters.hospital,
    filters.department,
    filters.followUp,
    filters.age,
    filters.companion,
  ].filter(Boolean).length
}

export function hasPatientFilters(filters: PatientFilterState) {
  return Boolean(filters.search) || Boolean(filters.activityStatus) || panelFilterCount(filters) > 0
}

const AGE_RANGES: Record<AgeFilter, { minAge?: number; maxAge?: number }> = {
  under18: { maxAge: 17 },
  "18-39": { minAge: 18, maxAge: 39 },
  "40-59": { minAge: 40, maxAge: 59 },
  "60plus": { minAge: 60 },
}

export function toFacetFilters(filters: PatientFilterState): PatientFacetsFilters {
  return {
    segment: "CARE",
    role: "PATIENT",
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.healthPhase ? { healthPhase: filters.healthPhase } : {}),
    ...(filters.healthSubcategory ? { healthSubcategory: filters.healthSubcategory } : {}),
    ...(filters.diagnosis ? { diagnosis: filters.diagnosis } : {}),
    ...(filters.hospital ? { healthCenterId: filters.hospital } : {}),
    ...(filters.department ? { department: filters.department } : {}),
    ...(filters.followUp ? { followUp: filters.followUp } : {}),
    ...(filters.age ? AGE_RANGES[filters.age] : {}),
    ...(filters.companion ? { hasCompanion: filters.companion === "with" } : {}),
  }
}

export function toListFilters(filters: PatientFilterState): Omit<PatientListFilters, "limit" | "offset"> {
  return {
    ...toFacetFilters(filters),
    ...(filters.activityStatus ? { activityStatus: filters.activityStatus } : {}),
  }
}

export function readPage(params: URLSearchParams) {
  const page = Number(params.get("page"))
  return Number.isInteger(page) && page > 1 ? page : 1
}

export function writePage(current: URLSearchParams, page: number) {
  const next = new URLSearchParams(current)
  if (page > 1) next.set("page", String(page))
  else next.delete("page")
  return next
}
