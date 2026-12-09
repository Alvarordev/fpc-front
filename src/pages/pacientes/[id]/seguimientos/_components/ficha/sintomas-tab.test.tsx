// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it } from "vitest"
import type { PatientSymptomReport } from "@/api/patients"
import type { ClinicalDrafts } from "../clinical-drafts"
import { SintomasTab } from "./sintomas-tab"

const props = {
  primaryCareQuestions: false,
  current: null,
  locked: true,
  ruledOutEventId: null,
}

afterEach(cleanup)

it("quita las dos secciones del seguimiento y permite guardar las respuestas visibles", async () => {
  let drafts: ClinicalDrafts = { symptomReport: { isPainPresent: true, painIntensity: 3 } }
  const enrollmentReport = { isReceivingReportedTreatment: true } as PatientSymptomReport
  render(
    <SintomasTab
      {...props}
      drafts={drafts}
      onDraftsChange={(update) => { drafts = update(drafts) }}
      enrollmentReport={enrollmentReport}
      historical={false}
    />,
  )

  expect(screen.queryByRole("heading", { name: "Tratamiento informado" })).toBeNull()
  expect(screen.queryByRole("heading", { name: "Dolor" })).toBeNull()
  expect(screen.getByRole("radiogroup", { name: "¿Presenta malestar o dolor?" })).toBeTruthy()
  const support = screen.getByRole("radiogroup", { name: /¿Logró ser referido/ })
  await userEvent.setup().click(within(support).getByRole("radio", { name: "Sí" }))

  expect(drafts.symptomReport).toMatchObject({
    referredViaSepa: true,
    isPainPresent: true,
    painIntensity: 3,
  })
  expect(drafts.symptomReport?.isReceivingReportedTreatment).toBeUndefined()
})

it("conserva las dos secciones al registrar un seguimiento histórico", () => {
  render(
    <SintomasTab
      {...props}
      drafts={{}}
      onDraftsChange={() => {}}
      enrollmentReport={undefined}
      historical
    />,
  )

  expect(screen.getByRole("heading", { name: "Tratamiento informado" })).toBeTruthy()
  expect(screen.getByRole("heading", { name: "Dolor" })).toBeTruthy()
})
