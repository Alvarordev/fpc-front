import { describe, expect, it } from "vitest"
import { emailError, isValidPhone, phoneError } from "./contact-validation"

describe("isValidPhone", () => {
  it("acepta celulares de 9 dígitos y formatos con separadores", () => {
    expect(isValidPhone("987654321")).toBe(true)
    expect(isValidPhone("+51 987 654 321")).toBe(true)
    expect(isValidPhone("(01) 234-5678")).toBe(true)
  })

  it("acepta entre 6 y 15 dígitos", () => {
    expect(isValidPhone("123456")).toBe(true)
    expect(isValidPhone("123456789012345")).toBe(true)
  })

  it("rechaza menos de 6 o más de 15 dígitos", () => {
    expect(isValidPhone("12345")).toBe(false)
    expect(isValidPhone("1234567890123456")).toBe(false)
  })

  it("rechaza letras y vacíos", () => {
    expect(isValidPhone("98765432a")).toBe(false)
    expect(isValidPhone("")).toBe(false)
    expect(isValidPhone(null)).toBe(false)
  })
})

describe("phoneError", () => {
  it("no marca error si está vacío", () => {
    expect(phoneError("  ", "El celular")).toBeNull()
  })

  it("explica el error", () => {
    expect(phoneError("123", "El celular")).toContain("El celular no es válido")
  })
})

describe("emailError", () => {
  it("el correo es opcional", () => {
    expect(emailError("")).toBeNull()
    expect(emailError(null)).toBeNull()
  })

  it("valida el formato", () => {
    expect(emailError("ana@correo.com")).toBeNull()
    expect(emailError("ana@correo")).not.toBeNull()
    expect(emailError("ana correo.com")).not.toBeNull()
  })
})
