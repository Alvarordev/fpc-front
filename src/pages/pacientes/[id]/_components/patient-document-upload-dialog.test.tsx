// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"
import { catalogQueryKey } from "@/hooks/use-catalog"
import { PatientDocumentUploadDialog } from "./patient-document-upload-dialog"

function renderUpload() {
  const onSubmit = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  client.setQueryData([...catalogQueryKey("cancer_diagnosis"), false], [])
  client.setQueryData([...catalogQueryKey("treatment_type"), true], [])
  render(
    <QueryClientProvider client={client}>
      <PatientDocumentUploadDialog
        open
        onOpenChange={() => {}}
        diagnoses={[]}
        treatments={[]}
        isPending={false}
        onSubmit={onSubmit}
      />
    </QueryClientProvider>,
  )
  return onSubmit
}

afterEach(cleanup)

it("exige el nombre para Otro, lo recorta y lo envía con el archivo", async () => {
  const onSubmit = renderUpload()
  const user = userEvent.setup()
  const file = new File(["contenido"], "documento.pdf", { type: "application/pdf" })
  await user.upload(screen.getByLabelText("Archivo *"), file)
  const save = screen.getByRole<HTMLButtonElement>("button", { name: "Guardar documento" })
  const name = screen.getByRole("textbox", { name: /Nombre del documento/ })

  await user.type(name, "   ")
  expect(save.disabled).toBe(true)
  await user.type(name, "Cronograma de radiocirugía  ")
  await user.click(save)

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    documentType: "OTHER",
    description: "Cronograma de radiocirugía",
    file,
  }))
})

it("mantiene separados el nombre de Otro y la descripción de los demás tipos", async () => {
  const onSubmit = renderUpload()
  const user = userEvent.setup()
  const file = new File(["contenido"], "documento.pdf", { type: "application/pdf" })
  await user.upload(screen.getByLabelText("Archivo *"), file)
  const type = screen.getByRole("combobox", { name: /Tipo de documento/ })
  await user.type(screen.getByRole("textbox", { name: /Nombre del documento/ }), "Cronograma de radiocirugía")

  await user.click(type)
  await user.click(await screen.findByRole("option", { name: "Historia clínica" }))
  expect(screen.queryByRole("textbox", { name: /Nombre del documento/ })).toBeNull()
  await user.type(screen.getByRole("textbox", { name: "Descripción" }), "Entregada por el hospital")

  await user.click(type)
  await user.click(await screen.findByRole("option", { name: "Otro" }))
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: /Nombre del documento/ }).value).toBe("Cronograma de radiocirugía")
  await user.click(type)
  await user.click(await screen.findByRole("option", { name: "Historia clínica" }))
  await user.click(screen.getByRole("button", { name: "Guardar documento" }))

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    documentType: "CLINICAL_HISTORY",
    description: "Entregada por el hospital",
    file,
  }))
})
