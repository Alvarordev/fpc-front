import { useState } from "react"
import type { PatientDetailsInput, PatientDetailsResponse } from "@/api/patients"
import { AddButton } from "@/components/ds/button"
import { Item } from "@/components/ds/card"
import { ChoiceGroup, Field, TextInput } from "@/components/ds/form"
import { RemoveButton } from "@/components/ds/record-section"
import { compareDateValues } from "@/lib/local-date"
import { formatDate } from "../../../_lib/ficha-format"

type Response = NonNullable<PatientDetailsInput["sepaWorkshopResponse"]>
type Workshop = Response["workshops"][number]
type SavedResponse = PatientDetailsResponse["sepaWorkshopResponses"][number]

const attendanceOptions = [{ value: "yes", label: "Sí" }, { value: "no", label: "No" }]
const maxWorkshops = 20

function newRow(workshop: Workshop = { name: "", occurredOn: "" }) {
  return { ...workshop, key: crypto.randomUUID() }
}

export function SepaWorkshopFields({ saved, draft, previous, legacy, onChange }: {
  saved: SavedResponse | undefined
  draft: Response | undefined
  previous: SavedResponse[]
  legacy: { attended: boolean | null | undefined; date: string | null | undefined }
  onChange: (response: Response) => void
}) {
  const initial = draft ?? saved
  const [answer, setAnswer] = useState(initial ? initial.attended ? "yes" : "no" : null)
  const [rows, setRows] = useState(() => initial?.workshops.map(newRow) ?? [])
  const history = previous
    .flatMap(({ followUpId, workshops }) => workshops.map((workshop, index) => ({ ...workshop, key: `${followUpId}-${index}` })))
    .sort((a, b) => compareDateValues(b.occurredOn, a.occurredOn))
  const showLegacy = legacy.attended && (!legacy.date || !history.some(({ occurredOn }) => occurredOn === legacy.date))

  function updateRows(next: typeof rows) {
    setRows(next)
    onChange({ attended: true, workshops: next.map(({ name, occurredOn }) => ({ name, occurredOn })) })
  }

  return (
    <section className="space-y-4 border-t border-zinc-100 pt-5">
      <h4 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Charlas y talleres FPC-SEPA</h4>
      <Field label="¿Asistió a alguna charla o taller brindado por SEPA?">
        {() => (
          <ChoiceGroup label="¿Asistió a alguna charla o taller brindado por SEPA?" value={answer} options={attendanceOptions} onChange={(next) => {
            setAnswer(next)
            if (next === "yes") updateRows(rows.length ? rows : [newRow()])
            else onChange({ attended: false, workshops: [] })
          }} />
        )}
      </Field>
      {answer === "yes" && (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div key={row.key} className="grid items-end gap-2 rounded-xl bg-zinc-50 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_auto]">
              <Field label="Nombre de la charla o taller">
                {(id) => <TextInput id={id} value={row.name} maxLength={160} onChange={(event) => updateRows(rows.map((entry, i) => i === index ? { ...entry, name: event.target.value } : entry))} />}
              </Field>
              <Field label="Fecha de la charla o taller">
                {(id) => <TextInput id={id} type="date" value={row.occurredOn} onChange={(event) => updateRows(rows.map((entry, i) => i === index ? { ...entry, occurredOn: event.target.value } : entry))} />}
              </Field>
              {rows.length > 1 && <RemoveButton label={`Quitar charla o taller ${index + 1}`} onClick={() => updateRows(rows.filter((_, i) => i !== index))} />}
            </div>
          ))}
          <AddButton disabled={rows.length >= maxWorkshops} onClick={() => updateRows([...rows, newRow()])}>Agregar charla o taller</AddButton>
        </div>
      )}
      {(history.length > 0 || showLegacy) && (
        <div className="space-y-2">
          <h5 className="text-[13px] font-medium text-zinc-600">Charlas y talleres registrados</h5>
          {history.map((workshop) => <Item key={workshop.key} title={workshop.name} meta={formatDate(workshop.occurredOn)} />)}
          {showLegacy && <Item title="Asistencia registrada anteriormente" meta={formatDate(legacy.date)} />}
        </div>
      )}
    </section>
  )
}
