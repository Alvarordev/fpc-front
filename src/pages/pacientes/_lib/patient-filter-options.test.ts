import { describe, expect, it } from "vitest"
import { withSelectedOption } from "./patient-filter-options"

describe("withSelectedOption", () => {
  const options = [{ value: "a", label: "Alfa" }]

  it("no cambia las opciones si el valor ya está", () => {
    expect(withSelectedOption(options, "a", "X")).toBe(options)
  })

  it("no agrega nada sin valor seleccionado", () => {
    expect(withSelectedOption(options, null, "X")).toBe(options)
  })

  it("agrega el valor ausente con su etiqueta", () => {
    expect(withSelectedOption(options, "b", "Beta")).toEqual([{ value: "b", label: "Beta" }, ...options])
  })
})
