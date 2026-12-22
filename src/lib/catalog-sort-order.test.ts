import { describe, expect, it } from "vitest"
import { resolveCatalogSortOrder } from "./catalog-sort-order"

describe("resolveCatalogSortOrder", () => {
  it("usa 900 cuando el orden está vacío o no es válido", () => {
    expect(resolveCatalogSortOrder("")).toBe(900)
    expect(resolveCatalogSortOrder(undefined)).toBe(900)
    expect(resolveCatalogSortOrder("abc")).toBe(900)
    expect(resolveCatalogSortOrder("0")).toBe(900)
  })

  it("respeta un orden indicado", () => {
    expect(resolveCatalogSortOrder("15")).toBe(15)
  })
})
