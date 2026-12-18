import { describe, expect, it } from "vitest"
import { visibleQuestions } from "@/components/ds/questions"
import { treatmentCreateInput } from "../../_lib/commit-follow-up-drafts"
import { toTreatment, treatmentGroups } from "./treatment-config"

const values = {
  diagnosisId: "diagnosis",
  operation: "procedure",
  program: "program",
  frequency: "2 WEEK",
  scheduled: "8",
  completed: "3",
  startDate: "2026-12-01",
  endDate: "2026-12-02",
}

describe("campos de cirugía en el seguimiento", () => {
  it("muestra el procedimiento y las fechas, y omite programación y avance", () => {
    const fields = visibleQuestions(treatmentGroups([], true), { ...values, type: "CIRUGIA" }).map(({ id }) => id)
    expect(fields).toEqual(expect.arrayContaining(["operation", "startDate", "endDate"]))
    for (const field of ["program", "frequency", "scheduled", "completed"]) {
      expect(fields).not.toContain(field)
    }

    const draft = toTreatment({ ...values, type: "CIRUGIA", frequency: "incompleta" }, { mode: "PARALLEL" }, [])
    expect(draft).toMatchObject({ operationName: "procedure", startDate: values.startDate, endDate: values.endDate })
    expect(draft).not.toHaveProperty("treatmentFrequency")
    expect(draft).not.toHaveProperty("careProgram")
    expect(draft).not.toHaveProperty("scheduledSessions")
    expect(draft).not.toHaveProperty("completedSessions")
  })

  it("omite los campos ocultos de un borrador anterior al enviar una actualización", () => {
    const input = treatmentCreateInput({
      diagnosisId: "diagnosis",
      treatmentType: "CIRUGIA",
      mode: "REPLACE",
      seriesId: "series",
      operationName: "procedure",
      careProgram: "program",
      treatmentFrequency: { valueMin: 2 },
      scheduledSessions: 8,
      completedSessions: 3,
      startDate: values.startDate,
      endDate: values.endDate,
    }, "diagnosis", "follow-up")

    expect(input).toMatchObject({ seriesId: "series", operationName: "procedure", startDate: values.startDate, endDate: values.endDate })
    expect(input).not.toHaveProperty("treatmentFrequency")
    expect(input).not.toHaveProperty("careProgram")
    expect(input).not.toHaveProperty("scheduledSessions")
    expect(input).not.toHaveProperty("completedSessions")
  })

  it("mantiene los campos y los datos del tratamiento periódico", () => {
    const periodic = { ...values, type: "QUIMIOTERAPIA" }
    const fields = visibleQuestions(treatmentGroups([], false), periodic).map(({ id }) => id)
    expect(fields).toEqual(expect.arrayContaining(["program", "frequency", "scheduled", "completed"]))
    expect(toTreatment(periodic, { mode: "PARALLEL" }, [])).toMatchObject({
      careProgram: "program",
      treatmentFrequency: { valueMin: 2, unit: "WEEK" },
      scheduledSessions: 8,
      completedSessions: 3,
    })
  })
})
