import type { PatientTreatment } from "@/api/patients"
import { compareDateValues } from "@/lib/local-date"

const CLOSED_TREATMENT_SITUATIONS = new Set([
  "CULMINADO",
  "ABANDONADO",
  "FALLECIDO",
  "NO_APLICA",
  "REMISION",
])

export type TreatmentSeries = {
  seriesId: string
  current: PatientTreatment
  previousVersions: PatientTreatment[]
}

function byNewest(a: PatientTreatment, b: PatientTreatment) {
  return compareDateValues(b.createdAt, a.createdAt)
}

export function groupTreatmentSeries(
  treatments: PatientTreatment[],
): TreatmentSeries[] {
  const bySeries = new Map<string, PatientTreatment[]>()
  for (const treatment of treatments) {
    const versions = bySeries.get(treatment.seriesId)
    if (versions) versions.push(treatment)
    else bySeries.set(treatment.seriesId, [treatment])
  }

  return [...bySeries.entries()]
    .map(([seriesId, versions]) => {
      const sorted = [...versions].sort(byNewest)
      const current = sorted.find((item) => item.isCurrent) ?? sorted[0]
      return {
        seriesId,
        current,
        previousVersions: sorted.filter((item) => item !== current),
      }
    })
    .sort((a, b) => byNewest(a.current, b.current))
}

export function isClosedTreatment(treatment: PatientTreatment) {
  return (
    !treatment.isCurrent ||
    CLOSED_TREATMENT_SITUATIONS.has(treatment.treatmentSituation ?? "")
  )
}

export function treatmentStatus(treatment: PatientTreatment) {
  if (treatment.treatmentSituation) {
    return treatment.treatmentSituation
  }
  return treatment.isCurrent ? "EN_PROCESO" : "CULMINADO"
}
