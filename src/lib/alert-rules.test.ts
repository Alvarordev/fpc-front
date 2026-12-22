import { describe, expect, it } from "vitest"
import { alertTextError } from "./alert-rules"

describe("alertTextError", () => {
  it("pide un título de al menos 3 caracteres", () => {
    expect(alertTextError("ab", "descripción larga")).toBe("Escribe un título más claro")
    expect(alertTextError("  a ", "descripción larga")).toBe("Escribe un título más claro")
    expect(alertTextError(undefined, "descripción larga")).toBe("Escribe un título más claro")
  })

  it("pide una descripción de al menos 5 caracteres", () => {
    expect(alertTextError("abc", "1234")).toBe("Detalla un poco más el problema")
    expect(alertTextError("abc", null)).toBe("Detalla un poco más el problema")
  })

  it("acepta los límites", () => {
    expect(alertTextError("abc", "12345")).toBeNull()
  })
})
