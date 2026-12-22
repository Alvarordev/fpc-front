import { describe, it, expect } from "vitest"
import { localDateTimeToIso } from "@/lib/local-date"
import { display } from "./labels"
describe("agenda de prospectos", () => {
  it("conserva el día de ingreso sin convertirlo a UTC", () =>
    expect(display("2026-12-14")).toBe("14/12/2026"))
  it("programa en la hora local del navegador", () =>
    expect(localDateTimeToIso("2026-12-14T23:15")).toBe(
      new Date(2026, 11, 14, 23, 15).toISOString(),
    ))
  it("permite un ingreso sin llamada programada", () =>
    expect(localDateTimeToIso("")).toBeUndefined())
})
