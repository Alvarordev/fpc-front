import { beforeEach, describe, expect, it } from "vitest"
import {
  DEFAULT_DRAFT,
  describeEnrollmentDraft,
  hasEnrollmentDraftData,
  useEnrollmentStore,
} from "./enrollment-store"

describe("hasEnrollmentDraftData", () => {
  beforeEach(() => {
    useEnrollmentStore.getState().resetEnrollment()
  })

  it("un borrador recién reiniciado no cuenta como borrador con datos", () => {
    expect(hasEnrollmentDraftData(useEnrollmentStore.getState())).toBe(false)
  })

  it("cuenta cuando se escribió un dato del paciente", () => {
    useEnrollmentStore.getState().updateDraft({
      patientData: { ...DEFAULT_DRAFT.patientData, fullName: "Ana Quispe" },
    })
    const state = useEnrollmentStore.getState()
    expect(hasEnrollmentDraftData(state)).toBe(true)
    expect(describeEnrollmentDraft(state.draft)).toBe("Ana Quispe")
  })

  it("cuenta cuando ya se eligió la categoría clínica", () => {
    useEnrollmentStore.getState().setCategoria("SIGNS_AND_SYMPTOMS")
    expect(hasEnrollmentDraftData(useEnrollmentStore.getState())).toBe(true)
  })

  it("un enrolamiento terminado ya no es un borrador pendiente", () => {
    useEnrollmentStore.getState().updateDraft({
      patientData: { ...DEFAULT_DRAFT.patientData, fullName: "Ana Quispe" },
    })
    useEnrollmentStore.getState().completeEnrollment()
    expect(hasEnrollmentDraftData(useEnrollmentStore.getState())).toBe(false)
  })

  it("describe el borrador con el documento si no hay nombre", () => {
    useEnrollmentStore.getState().updateDraft({
      patientData: { ...DEFAULT_DRAFT.patientData, dni: "12345678" },
    })
    expect(describeEnrollmentDraft(useEnrollmentStore.getState().draft)).toBe(
      "12345678",
    )
  })
})
