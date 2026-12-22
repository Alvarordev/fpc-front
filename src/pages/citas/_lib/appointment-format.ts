import type { CatalogItem } from "@/api/catalogs"
import { catalogLabel } from "@/hooks/use-catalog"

export function specialtyLabel(items: CatalogItem[], code: string | null | undefined) {
  if (!code) return "General"
  return catalogLabel(items, code)
}

export type SepaAnswer = "YES" | "NO" | "UNKNOWN"

export const SEPA_OPTIONS: { value: SepaAnswer; label: string }[] = [
  { value: "YES", label: "Sí" },
  { value: "NO", label: "No" },
  { value: "UNKNOWN", label: "Sin dato" },
]

export function sepaAnswerOf(value: boolean | null | undefined): SepaAnswer {
  if (value === true) return "YES"
  if (value === false) return "NO"
  return "UNKNOWN"
}

export function sepaValueOf(answer: SepaAnswer): boolean | undefined {
  if (answer === "YES") return true
  if (answer === "NO") return false
  return undefined
}
