import { useState } from "react"
import { ClipboardList } from "lucide-react"
import type { NewPatientIncident, PatientIncidentComment } from "@/api/patient-incidents"
import type { PatientDetailsResponse } from "@/api/patients"
import { Button } from "@/components/ds/button"
import { Item, Panel } from "@/components/ds/card"
import { Field, TextArea, TextInput } from "@/components/ds/form"
import { Modal } from "@/components/ds/modal"
import { SlidingTabs } from "@/components/ds/sliding-tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { IncidentDetailModal } from "@/pages/incidencias-pacientes/_components/incident-detail-modal"
import { IncidentPagination } from "@/pages/incidencias-pacientes/_components/incident-pagination"
import { IncidentPatientData } from "@/pages/incidencias-pacientes/_components/incident-patient-data"
import { IncidentStatus } from "@/pages/incidencias-pacientes/_components/incident-status"
import { incidentDateTime } from "@/pages/incidencias-pacientes/_lib/incident-display"
import { usePatientIncidents } from "@/pages/incidencias-pacientes/_hooks/use-patient-incidents"
import { useFollowUpDraftStore } from "../_store/follow-up-draft-store"

const initialValues: NewPatientIncident = {
  careCenter: "",
  medicalRecordNumber: "",
  patientCondition: "",
  lastMedicalAction: "",
  context: "",
  needs: "",
}

const fields = [
  { name: "careCenter", label: "Centro de atención", maxLength: 255 },
  { name: "medicalRecordNumber", label: "Historia clínica (HC)", maxLength: 100 },
  { name: "patientCondition", label: "Estado actual del paciente", maxLength: 500 },
  { name: "lastMedicalAction", label: "Último acto médico", maxLength: 500 },
  { name: "context", label: "Contexto del paciente", maxLength: 6000, multiline: true },
  { name: "needs", label: "Principales necesidades de apoyo", maxLength: 6000, multiline: true },
] as const

type Tab = "list" | "new"
const tabs: { id: Tab; label: string }[] = [
  { id: "list", label: "Incidencias registradas" },
  { id: "new", label: "Nueva incidencia" },
]

export function FollowUpIncidentsModal({ patient, onClose, initialSection = "list", initialIncidentId }: {
  patient: PatientDetailsResponse
  onClose: () => void
  initialSection?: Tab
  initialIncidentId?: string
}) {
  const { patientIncident, patientIncidentComment, setPatientIncident, setPatientIncidentComment } = useFollowUpDraftStore()
  const [tab, setTab] = useState<Tab>(initialSection)
  const [selected, setSelected] = useState<string | null>(initialIncidentId ?? null)
  const [values, setValues] = useState(patientIncident ?? initialValues)
  const [page, setPage] = useState(1)
  const incidents = usePatientIncidents({ patientId: patient.id, page }, tab === "list")
  const canSave = fields.every(({ name }) => values[name].trim())

  function saveNew() {
    if (!canSave) return
    setPatientIncident({
      careCenter: values.careCenter.trim(),
      medicalRecordNumber: values.medicalRecordNumber.trim(),
      patientCondition: values.patientCondition.trim(),
      lastMedicalAction: values.lastMedicalAction.trim(),
      context: values.context.trim(),
      needs: values.needs.trim(),
    })
    onClose()
  }

  function saveComment(comment: PatientIncidentComment) {
    setPatientIncidentComment(comment)
    onClose()
  }

  if (selected) {
    const existing = patientIncidentComment
    return (
      <IncidentDetailModal
        key={selected}
        id={selected}
        onClose={() => initialIncidentId ? onClose() : setSelected(null)}
        comment={{
          initial: existing?.incidentId === selected ? existing.body : undefined,
          blocked: Boolean(existing && existing.incidentId !== selected),
          onSave: (body) => saveComment({ incidentId: selected, body }),
        }}
      />
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon={ClipboardList}
      title="Incidencias de pacientes"
      description={patient.fullName}
      footer={
        <>
          <Button onClick={onClose}>{tab === "new" ? "Cancelar" : "Volver"}</Button>
          {tab === "new" && <Button variant="dark" disabled={!canSave} onClick={saveNew}>Guardar incidencia</Button>}
        </>
      }
    >
      <SlidingTabs label="Opciones de incidencias" value={tab} onChange={setTab} options={tabs} />
      {tab === "new" ? (
        <>
          <IncidentPatientData patient={patient} />
          <Panel title="Datos de la incidencia">
            <p className="mb-3 text-[13px] text-zinc-600">La incidencia se registrará al completar el seguimiento.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((field) => {
                const multiline = "multiline" in field
                const Control = multiline ? TextArea : TextInput
                return (
                  <Field key={field.name} label={field.label} className={multiline ? "sm:col-span-2" : undefined}>
                    {(id) => <Control id={id} maxLength={field.maxLength} value={values[field.name]} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />}
                  </Field>
                )
              })}
            </div>
          </Panel>
        </>
      ) : (
        <div className="space-y-2">
          {incidents.isLoading && <Skeleton className="h-20 rounded-xl" />}
          {incidents.isError && (
            <div role="alert" className="space-y-2 text-sm">
              <p>{incidents.error.message}</p>
              <Button onClick={() => void incidents.refetch()}>Reintentar</Button>
            </div>
          )}
          {incidents.data?.total === 0 && (
            <Panel title="Sin incidencias registradas">
              <Button onClick={() => setTab("new")}>Nueva incidencia</Button>
            </Panel>
          )}
          {incidents.data?.data.map((incident) => (
            <Item
              key={incident.id}
              title={incident.careCenter}
              meta={incidentDateTime.format(new Date(incident.updatedAt))}
              tags={<IncidentStatus status={incident.status} />}
              onOpen={() => setSelected(incident.id)}
              openLabel={`Ver incidencia de ${incident.careCenter}`}
            />
          ))}
          {incidents.data && <IncidentPagination page={page} {...incidents.data} onPage={setPage} />}
        </div>
      )}
    </Modal>
  )
}
