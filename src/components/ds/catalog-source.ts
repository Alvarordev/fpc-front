import { createContext, useContext } from "react"
import type { SearchOption } from "./search-select"

export type CatalogSource = {
  useOptions: (key: string, query: string, selected: string | null) => { options: SearchOption[]; loading?: boolean }
  singular: (key: string) => string
  searchable: (key: string) => boolean
  canAdd: (key: string) => boolean
  requestAdd: (key: string, onCreated: (value: string) => void) => void
}

export const CatalogSourceContext = createContext<CatalogSource | null>(null)

export function useCatalogSource() {
  const source = useContext(CatalogSourceContext)
  if (!source) throw new Error("Las preguntas con catálogo necesitan un CatalogSourceContext")
  return source
}
