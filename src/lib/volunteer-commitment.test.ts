import { describe, expect, it } from "vitest"
import {
  commitmentDaysRemaining,
  isCommitmentExpired,
  isCommitmentExpiring,
} from "./volunteer-commitment"

const today = new Date(2026, 5, 15, 10, 30)

describe("volunteer-commitment", () => {
  it("cuenta los días hasta el fin del acta", () => {
    expect(commitmentDaysRemaining("2026-06-20", today)).toBe(5)
    expect(commitmentDaysRemaining(null, today)).toBeNull()
  })

  it("marca por vencer solo dentro de la ventana futura", () => {
    expect(isCommitmentExpiring({ commitmentEndAt: "2026-06-15" }, today)).toBe(true)
    expect(isCommitmentExpiring({ commitmentEndAt: "2026-07-15" }, today)).toBe(true)
    expect(isCommitmentExpiring({ commitmentEndAt: "2026-07-16" }, today)).toBe(false)
    expect(isCommitmentExpiring({ commitmentEndAt: "2024-01-01" }, today)).toBe(false)
    expect(isCommitmentExpiring({ commitmentEndAt: null }, today)).toBe(false)
  })

  it("separa las actas vencidas", () => {
    expect(isCommitmentExpired({ commitmentEndAt: "2026-06-14" }, today)).toBe(true)
    expect(isCommitmentExpired({ commitmentEndAt: "2026-06-15" }, today)).toBe(false)
    expect(isCommitmentExpired({ commitmentEndAt: null }, today)).toBe(false)
  })
})
