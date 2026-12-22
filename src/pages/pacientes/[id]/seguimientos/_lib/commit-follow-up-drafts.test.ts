import { describe, expect, it } from "vitest"
import type { CreateFollowUpAttemptInput, FollowUp } from "@/api/follow-ups"
import type { useFollowUpDraftStore } from "../_store/follow-up-draft-store"
import { buildCompletionPayload } from "./commit-follow-up-drafts"

const followUp = { id: "fu-1", subjectPatientId: "p-1", interlocutorId: "inter-original" } as FollowUp
const attempt = { channel: "CALL" } as CreateFollowUpAttemptInput

function drafts(overrides: Partial<ReturnType<typeof useFollowUpDraftStore.getState>>) {
  return { clinical: {}, reminders: [], ...overrides } as ReturnType<typeof useFollowUpDraftStore.getState>
}

const alert = { healthCenterId: "hc", title: "Titulo", description: "Descripcion", severity: "LOW" as const, category: "OTHER" }
const nextFollowUp = { date: "2030-01-01", time: "10:00", type: "CALL" as const, purpose: "FOLLOW_UP" as const }

describe("buildCompletionPayload", () => {
  it("usa el interlocutor elegido en la alerta y el siguiente seguimiento", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ alert, nextFollowUp }), nextFollowUpAgentId: "a-1", attempt, notes: "", interlocutorId: "inter-elegido" })
    expect(payload.interlocutorId).toBe("inter-elegido")
    expect(payload.alert?.interlocutorId).toBe("inter-elegido")
    expect(payload.nextFollowUp?.interlocutorId).toBe("inter-elegido")
  })

  it("cae al interlocutor del seguimiento si no se eligió otro", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ alert, nextFollowUp }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.alert?.interlocutorId).toBe("inter-original")
    expect(payload.nextFollowUp?.interlocutorId).toBe("inter-original")
  })

  it("manda la hora del siguiente seguimiento como instante con zona", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ nextFollowUp }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.nextFollowUp?.scheduledAt).toBe(new Date(2030, 0, 1, 10, 0).toISOString())
  })
})
