// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { afterEach, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { CatalogSourceContext } from "@/components/ds/catalog-source"
import { catalogQueryKey } from "@/hooks/use-catalog"
import { useEnrollmentStore } from "../../../_store/enrollment-store"
import { SymptomsSection } from "./symptoms"

function renderSymptoms() {
  const queryClient = new QueryClient()
  queryClient.setQueryData([...catalogQueryKey("cancer_diagnosis"), false], [])
  return render(
    <QueryClientProvider client={queryClient}>
      <CatalogSourceContext.Provider value={{
        useOptions: () => ({ options: [] }),
        singular: (key) => key,
        searchable: () => false,
        canAdd: () => false,
        requestAdd: () => {},
      }}>
        <SymptomsSection />
      </CatalogSourceContext.Provider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  useEnrollmentStore.getState().resetEnrollment()
})

it("guarda ambas respuestas y recupera la selección del borrador", async () => {
  useEnrollmentStore.getState().updateDraft({
    symptomReport: { hasMedicalConsultation: true, hasReceivedDiagnosis: true },
  })
  const user = userEvent.setup()
  const view = renderSymptoms()
  await user.click(screen.getByRole("checkbox", { name: "No oncológico" }))

  expect(screen.getByRole("checkbox", { name: "No oncológico", checked: true })).toBeTruthy()
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: /Diagnóstico no oncológico/ }).value).toBe("")

  view.unmount()
  await useEnrollmentStore.persist.rehydrate()
  renderSymptoms()
  expect(screen.getByRole("checkbox", { name: "No oncológico", checked: true })).toBeTruthy()
  await user.type(screen.getByRole("textbox", { name: /Diagnóstico no oncológico/ }), "Mioma")
  await user.click(screen.getByRole("checkbox", { name: "Posible diagnóstico" }))
  await user.type(screen.getByRole("textbox", { name: /Posible diagnóstico oncológico/ }), "Posible melanoma")
  expect(useEnrollmentStore.getState().draft.symptomReport).toMatchObject({
    nonOncologicalDiagnosis: "Mioma",
    suspectedDiagnosis: "Posible melanoma",
  })

  await user.click(screen.getByRole("checkbox", { name: "No oncológico" }))
  expect(screen.queryByRole("textbox", { name: /Diagnóstico no oncológico/ })).toBeNull()
  expect(useEnrollmentStore.getState().draft.symptomReport.nonOncologicalDiagnosis).toBeNull()
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: /Posible diagnóstico oncológico/ }).value).toBe("Posible melanoma")
})

it("recupera el texto de un diagnóstico no oncológico guardado sin la nueva elección", () => {
  useEnrollmentStore.getState().updateDraft({
    symptomReport: {
      hasMedicalConsultation: true,
      hasReceivedDiagnosis: true,
      reportedDiagnosis: "Mioma",
    },
  })
  renderSymptoms()

  expect(screen.getByRole("checkbox", { name: "No oncológico", checked: true })).toBeTruthy()
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: /Diagnóstico no oncológico/ }).value).toBe("Mioma")
})
