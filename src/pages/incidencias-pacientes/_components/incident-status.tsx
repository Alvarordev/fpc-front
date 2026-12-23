import type { PatientIncidentStatus } from "@/api/patient-incidents"
import { Chip } from "@/components/ds/badge"
import type { Tone } from "@/components/ds/tone"

import { incidentStatusLabels } from "../_lib/incident-display"

const statusTone: Record<PatientIncidentStatus, Tone> = {
  REPORTED: "amber",
  IN_REVIEW: "blue",
  CLOSED: "green",
}

export function IncidentStatus({ status }: { status: PatientIncidentStatus }) {
  return <Chip tone={statusTone[status]}>{incidentStatusLabels[status]}</Chip>
}
