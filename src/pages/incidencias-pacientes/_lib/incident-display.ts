import type { PatientIncidentStatus } from "@/api/patient-incidents"

export const incidentStatusLabels: Record<PatientIncidentStatus, string> = {
  REPORTED: "Reportada",
  IN_REVIEW: "En revisión",
  CLOSED: "Cerrada",
}

export const incidentDateTime = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
})
