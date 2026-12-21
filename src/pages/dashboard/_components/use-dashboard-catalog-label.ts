import { createContext, useContext } from "react"
import type { CatalogKind } from "@/api/catalogs"
import { displayLabel } from "./dashboard-labels"

export type LabelFn = (kind: CatalogKind | undefined, code: string) => string

export const DashboardCatalogContext = createContext<LabelFn>((_kind, code) =>
  displayLabel(code),
)

export function useDashboardCatalogLabel() {
  return useContext(DashboardCatalogContext)
}
