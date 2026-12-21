import type { PatientDocument } from "@/api/patient-documents"

export function patientDocumentTitle(document: PatientDocument): string {
  return (document.documentType === "OTHER" && document.description?.trim()) || document.originalFileName
}
