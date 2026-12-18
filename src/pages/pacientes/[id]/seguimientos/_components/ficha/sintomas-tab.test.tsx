// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { afterEach, expect, it } from "vitest"
import type { PatientSymptomReport } from "@/api/patients"
import { CatalogSourceContext } from "@/components/ds/catalog-source"
import { catalogQueryKey } from "@/hooks/use-catalog"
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

// Como la ficha: los borradores viven arriba y la pestaña se vuelve a dibujar.
function Stateful({ drafts }: { drafts: { current: ClinicalDrafts } }) {
  const [value, setValue] = useState(drafts.current)
  return (
    <SintomasTab
      {...props}
      locked={false}
      drafts={value}
      onDraftsChange={(update) =>
        setValue((prev) => {
          drafts.current = update(prev)
          return drafts.current
        })
      }
      enrollmentReport={{ hasMedicalConsultation: true } as PatientSymptomReport}
      historical={false}
    />
  )
}

function renderConsulted(drafts: { current: ClinicalDrafts }) {
  const queryClient = new QueryClient()
  queryClient.setQueryData([...catalogQueryKey("non_oncological_diagnosis"), false], [])
  render(
    <QueryClientProvider client={queryClient}>
      <CatalogSourceContext.Provider
        value={{
          useOptions: () => ({ options: [{ value: "MELASMA", label: "Melasma" }] }),
          singular: (key) => key,
          searchable: () => false,
          canAdd: () => false,
          requestAdd: () => {},
        }}
      >
        <Stateful drafts={drafts} />
      </CatalogSourceContext.Provider>
    </QueryClientProvider>,
  )
}

const question = "¿Le han brindado un diagnóstico no oncológico o posible diagnóstico?"

it("una sospecha conserva al paciente en signos y síntomas", async () => {
  const drafts = { current: {} as ClinicalDrafts }
  renderConsulted(drafts)
  const user = userEvent.setup()

  await user.click(within(screen.getByRole("radiogroup", { name: question })).getByRole("radio", { name: "Sí" }))
  await user.click(screen.getByRole("checkbox", { name: "Posible diagnóstico" }))
  await user.type(screen.getByRole("textbox", { name: /Posible diagnóstico oncológico/ }), "Posible melanoma")
  await user.type(screen.getByRole("textbox", { name: /Notas de la sospecha/ }), "Biopsia pendiente")

  expect(drafts.current.diagnosticStatus).toMatchObject({
    status: "SUSPECTED",
    fromSymptoms: true,
    suspectedDiagnosis: "Posible melanoma",
    notes: "Biopsia pendiente",
  })
  expect(drafts.current.nonOncologicalFollowUp).toBeUndefined()
  expect(screen.getByText("Signos y síntomas")).toBeTruthy()

  await user.click(screen.getByRole("checkbox", { name: "Posible diagnóstico" }))
  expect(drafts.current.diagnosticStatus).toBeUndefined()
})

it("un diagnóstico no oncológico se registra como descarte con su seguimiento", async () => {
  const drafts = { current: {} as ClinicalDrafts }
  renderConsulted(drafts)
  const user = userEvent.setup()

  await user.click(within(screen.getByRole("radiogroup", { name: question })).getByRole("radio", { name: "Sí" }))
  await user.click(screen.getByRole("checkbox", { name: "No oncológico" }))
  expect(drafts.current.diagnosticStatus).toBeUndefined()

  await user.click(screen.getByRole("combobox", { name: /Diagnóstico no oncológico/ }))
  await user.click(await screen.findByRole("option", { name: "Melasma" }))

  expect(drafts.current.diagnosticStatus).toMatchObject({ status: "RULED_OUT", fromSymptoms: true })
  expect(drafts.current.nonOncologicalFollowUp).toMatchObject({ diagnosis: "MELASMA", status: "ACTIVE" })

  await user.click(screen.getByRole("checkbox", { name: "Posible diagnóstico" }))
  await user.type(screen.getByRole("textbox", { name: /Posible diagnóstico oncológico/ }), "Posible melanoma")
  expect(drafts.current.diagnosticStatus?.status).toBe("SUSPECTED")
  expect(drafts.current.nonOncologicalFollowUp?.diagnosis).toBe("MELASMA")
})
