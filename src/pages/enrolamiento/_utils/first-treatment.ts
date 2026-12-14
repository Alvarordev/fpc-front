import type { EnrollmentMetadataRequest } from "@/types"

// "¿Cuándo fue su primer tratamiento?" (Sí con fecha / No / No recuerda).
// La comparten el enrolamiento y la carga histórica, en la UI nueva y la legacy.

type FirstTreatmentMeta = Pick<
  EnrollmentMetadataRequest,
  "firstTreatmentStatus" | "firstTreatmentDate"
>

function localToday() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function assertFirstTreatment(meta: FirstTreatmentMeta) {
  if (!meta.firstTreatmentStatus)
    throw new Error("Indica cuándo fue su primer tratamiento")
  if (meta.firstTreatmentStatus !== "YES") return
  if (!meta.firstTreatmentDate)
    throw new Error("Indica la fecha del primer tratamiento")
  if (meta.firstTreatmentDate > localToday())
    throw new Error("La fecha del primer tratamiento no puede ser futura")
}

export function firstTreatmentPayload(meta: FirstTreatmentMeta) {
  if (!meta.firstTreatmentStatus) return {}
  return {
    firstTreatmentStatus: meta.firstTreatmentStatus,
    ...(meta.firstTreatmentStatus === "YES" && meta.firstTreatmentDate
      ? { firstTreatmentDate: meta.firstTreatmentDate }
      : {}),
  }
}

export const FIRST_TREATMENT_LABELS = {
  YES: "Sí",
  NO: "No",
  DOES_NOT_REMEMBER: "No recuerda",
} as const
