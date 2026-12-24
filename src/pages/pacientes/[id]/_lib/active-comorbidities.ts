import type { PatientHealthBackgroundAssessment } from "@/api/patients"
import { compareDateValues } from "@/lib/local-date"

export type ActiveComorbidity =
  PatientHealthBackgroundAssessment["activeComorbidities"][number]

export function currentBackground(assessments: PatientHealthBackgroundAssessment[]) {
  const versions = [...assessments].sort((a, b) =>
    compareDateValues(b.createdAt, a.createdAt) || b.id.localeCompare(a.id),
  )
  const snapshotIndex = versions.findIndex((entry) => entry.isSnapshot)
  return snapshotIndex < 0 ? versions : versions.slice(0, snapshotIndex + 1)
}

export function collectActiveComorbidities(
  assessments: PatientHealthBackgroundAssessment[],
): ActiveComorbidity[] {
  const byCondition = new Map<string, ActiveComorbidity>()
  for (const assessment of currentBackground(assessments)) {
    for (const comorbidity of assessment.activeComorbidities) {
      const key = comorbidity.conditionName.trim().toLocaleLowerCase("es")
      if (key && !byCondition.has(key)) byCondition.set(key, comorbidity)
    }
  }
  return [...byCondition.values()]
}
