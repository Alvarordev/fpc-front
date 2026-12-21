import type {
  CreatePatientDiagnosisInput,
  CreatePatientInsuranceInput,
  PatientDetailsInput,
} from "@/api/patients"
import type {
  MedicationDoseUnit,
  MedicationRoute,
} from "@/types"

export type CancerStage = NonNullable<
  CreatePatientDiagnosisInput["cancerStage"]
>
export type InsuranceType = CreatePatientInsuranceInput["insuranceType"]
export type EpsProvider = NonNullable<
  CreatePatientInsuranceInput["epsProvider"]
>
export type EducationLevel = NonNullable<PatientDetailsInput["educationLevel"]>

export const genderLabels: Record<string, string> = {
  M: "Masculino",
  F: "Femenino",
  OTHER: "Otro",
}

export const medicationDoseUnitLabels: Record<MedicationDoseUnit, string> = {
  MG: "mg",
  G: "g",
  ML: "ml",
  UI: "UI",
  TABLET: "Tableta",
  DROP: "Gota",
  OTHER: "Otra unidad",
}

export const medicationRouteLabels: Record<MedicationRoute, string> = {
  ORAL: "Oral",
  IV: "Intravenosa",
  IM: "Intramuscular",
  SUBCUTANEOUS: "Subcutánea",
  TOPICAL: "Tópica",
  OTHER: "Otra vía",
}

export const interruptionReasonLabels = {
  ADVERSE_REACTION:
    "Por reacción / efectos adversos / toxicidad del tratamiento",
  THERAPEUTIC_OPTION_EVAL: "Evaluación de opción terapéutica",
  OTHER: "Otros",
} as const

export const diagnosticStatusLabels = {
  SEARCHING: "En búsqueda",
  CONFIRMED: "En búsqueda - Encontrado",
  RULED_OUT: "En búsqueda - Descartado",
  SUSPECTED: "En búsqueda con sospecha oncológica",
} as const

export function labelMapToSelectItems<T extends Record<string, string>>(
  labels: T,
): Array<{ value: keyof T & string; label: string }> {
  return (Object.keys(labels) as Array<keyof T & string>).map((value) => ({
    value,
    label: labels[value],
  }))
}
