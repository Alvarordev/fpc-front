import { describe, expect, it } from "vitest"
import { toLocalDateKey } from "./local-date"

describe("toLocalDateKey", () => {
  it("usa la fecha local aunque sea casi medianoche", () => {
    expect(toLocalDateKey(new Date(2026, 0, 31, 23, 30))).toBe("2026-01-31")
  })

  it("rellena mes y dia con ceros", () => {
    expect(toLocalDateKey(new Date(2026, 11, 5))).toBe("2026-12-05")
  })
})
