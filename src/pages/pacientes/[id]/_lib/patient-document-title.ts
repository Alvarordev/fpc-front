import type { PatientDocument } from "@/api/patient-documents"

export function patientDocumentTitle(document: PatientDocument): string {
  // Los documentos de tipo «Otro» guardan su nombre en el campo description de la API.
  return (document.documentType === "OTHER" && document.description?.trim()) || document.originalFileName
}
