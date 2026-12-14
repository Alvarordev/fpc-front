import { describe, it, expect } from "vitest"
import { display, stamp } from "./labels"
describe("agenda de prospectos", () => {
  it("conserva el día de ingreso sin convertirlo a UTC", () =>
    expect(display("2026-12-14")).toBe("14/12/2026"))
  it("programa en hora peruana aunque cambie el día UTC", () =>
    expect(stamp("2026-12-14T23:15")).toBe("2026-12-15T04:15:00.000Z"))
  it("permite un ingreso sin llamada programada", () =>
    expect(stamp("")).toBeUndefined())
})
