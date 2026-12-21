import type { CatalogItem } from "@/api/catalogs"
import { catalogLabel } from "@/hooks/use-catalog"
import type { MedicalAppointmentFieldsValue } from "@/components/medical-appointment-fields"

export function resolveSpecialty(value: MedicalAppointmentFieldsValue): string {
  return value.specialty.trim()
}

export function resolveSpecialtyLabel(
  items: CatalogItem[],
  value: MedicalAppointmentFieldsValue,
): string {
  const code = value.specialty.trim()
  if (!code) return ""
  return catalogLabel(items, code)
}
