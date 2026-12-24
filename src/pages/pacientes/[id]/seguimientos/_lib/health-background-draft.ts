import type { PatientHealthBackgroundAssessment } from "@/api/patients"
import { currentBackground } from "../../_lib/active-comorbidities"
import type { HealthBackgroundAssessmentDraft } from "../_components/clinical-drafts"

function previousEntries<T extends { id: string }>(lists: T[][], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return lists.flatMap((items) => {
    const result = items.filter((item) => !seen.has(key(item))).sort((a, b) => a.id.localeCompare(b.id))
    for (const item of result) seen.add(key(item))
    return result
  })
}

export function assessmentDraft(assessments: PatientHealthBackgroundAssessment[], historical: boolean): HealthBackgroundAssessmentDraft {
  const records = historical ? assessments : currentBackground(assessments)
  const latest = records[0]
  return {
    baseAssessmentId: historical ? undefined : latest?.id,
    hasPsychiatry: records.find((record) => record.hasPsychiatry != null)?.hasPsychiatry ?? undefined,
    activeComorbidities: previousEntries(records.map((r) => r.activeComorbidities), (item) => item.conditionName.trim().toLocaleLowerCase("es")).map((item) => ({
      conditionName: item.conditionName,
      treatmentDescription: item.treatmentDescription ?? undefined,
      followUpSpecialty: item.followUpSpecialty ?? undefined,
    })),
    limitations: previousEntries(records.map((r) => r.limitations), (item) => JSON.stringify([item.description, item.cause]))
      .map(({ description, cause }) => ({ description, cause })),
    familyCancerHistory: previousEntries(records.map((r) => r.familyCancerHistory), (item) => JSON.stringify([item.relationship, item.cancerType]))
      .map(({ relationship, cancerType }) => ({ relationship, cancerType: cancerType ?? undefined })),
  }
}
