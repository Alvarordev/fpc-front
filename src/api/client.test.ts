import { describe, expect, it } from "vitest"
import { isAuthPath } from "./client"

describe("isAuthPath", () => {
  it("reconoce los endpoints de autenticación", () => {
    expect(isAuthPath("http://localhost:3000/auth/refresh", "")).toBe(true)
  })

  it("no confunde un endpoint que contiene /auth/ en medio", () => {
    expect(isAuthPath("http://localhost:3000/patients/auth/123", "")).toBe(false)
  })

  it("descuenta el prefijo de la API", () => {
    expect(isAuthPath("https://fpc.example/api/auth/login", "/api")).toBe(true)
    expect(isAuthPath("https://fpc.example/api/users/me", "/api")).toBe(false)
  })
})
