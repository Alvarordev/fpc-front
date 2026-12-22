export const DEFAULT_CATALOG_SORT_ORDER = 900

export function resolveCatalogSortOrder(value: string | null | undefined): number {
  return Number(value) || DEFAULT_CATALOG_SORT_ORDER
}
