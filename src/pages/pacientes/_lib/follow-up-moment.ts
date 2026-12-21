import type { PatientListItem } from "@/api/patients"

type FollowUp = NonNullable<PatientListItem["latestFollowUp"]>

export function followUpInstant(followUp: FollowUp): string | null {
  if (followUp.status === "OVERDUE" || followUp.status === "SCHEDULED") {
    return followUp.scheduledAt ?? followUp.occurredAt
  }
  return followUp.completedAt ?? followUp.occurredAt ?? followUp.scheduledAt
}

export function followUpSortTime(patient: PatientListItem): number | undefined {
  const followUp = patient.latestFollowUp
  if (!followUp) return undefined
  const instant = followUpInstant(followUp)
  if (!instant) return undefined
  const time = new Date(instant).getTime()
  return Number.isNaN(time) ? undefined : time
}
