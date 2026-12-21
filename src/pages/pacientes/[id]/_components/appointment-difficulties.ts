import type { CatalogItem } from "@/api/catalogs"
import { multiValues, type Values } from "@/components/ds/questions"
import { catalogLabel } from "@/hooks/use-catalog"
import { text } from "../seguimientos/_components/ficha/answers"

const OTHER_BARRIER = "OTHER"

export const otherBarrierMarked = (v: Values) => multiValues(v.difficulties).includes(OTHER_BARRIER)

export function difficultiesText(values: Values, barriers: CatalogItem[]): string | undefined {
  const parts = multiValues(values.difficulties).map((code) =>
    code === OTHER_BARRIER ? text(values.otherDifficulty) ?? catalogLabel(barriers, code) : catalogLabel(barriers, code),
  )
  return parts.length ? parts.join("; ") : undefined
}
