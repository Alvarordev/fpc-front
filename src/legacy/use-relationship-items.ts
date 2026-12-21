import { catalogLabel, useCatalog } from "@/hooks/use-catalog"

export function useRelationshipItems() {
  const { data = [] } = useCatalog("companion_relationship", true)
  return {
    labelOf: (code: string | null | undefined) => catalogLabel(data, code),
  }
}
