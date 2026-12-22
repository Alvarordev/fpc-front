import type { PatientHealthBackgroundAssessment } from "@/api/patients"
import { compareDateValues } from "@/lib/local-date"

export type ActiveComorbidity =
  PatientHealthBackgroundAssessment["activeComorbidities"][number]

export function collectActiveComorbidities(
  assessments: PatientHealthBackgroundAssessment[],
): ActiveComorbidity[] {
  const latestFirst = [...assessments].sort((a, b) =>
    compareDateValues(b.createdAt, a.createdAt),
  )
  const byCondition = new Map<string, ActiveComorbidity>()
  for (const assessment of latestFirst) {
    for (const comorbidity of assessment.activeComorbidities) {
      const key = comorbidity.conditionName.trim().toLocaleLowerCase("es")
      if (key && !byCondition.has(key)) byCondition.set(key, comorbidity)
    }
  }
  return [...byCondition.values()]
}
