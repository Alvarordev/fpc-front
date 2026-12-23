import { useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import type { PatientIncident, PatientIncidentStatus } from "@/api/patient-incidents"
import { Button } from "@/components/ds/button"
import { DataTable } from "@/components/ds/data-table"
import { Field, SelectField } from "@/components/ds/form"
import { IncidentDetailModal } from "./_components/incident-detail-modal"
import { IncidentPagination } from "./_components/incident-pagination"
import { IncidentStatus } from "./_components/incident-status"
import { incidentDateTime, incidentStatusLabels } from "./_lib/incident-display"
import { usePatientIncidents } from "./_hooks/use-patient-incidents"

type StatusFilter = PatientIncidentStatus | "ALL"
const filters: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "Todos los estados" },
  { value: "REPORTED", label: incidentStatusLabels.REPORTED },
  { value: "IN_REVIEW", label: incidentStatusLabels.IN_REVIEW },
  { value: "CLOSED", label: incidentStatusLabels.CLOSED },
]
const columns: ColumnDef<PatientIncident, unknown>[] = [
  { accessorKey: "patientName", header: "Paciente", cell: ({ row }) => <span className="font-medium">{row.original.patientName}</span> },
  { accessorKey: "careCenter", header: "Centro de atención" },
  { accessorKey: "status", header: "Estado", cell: ({ row }) => <IncidentStatus status={row.original.status} /> },
  { accessorKey: "updatedAt", header: "Último movimiento", cell: ({ row }) => incidentDateTime.format(new Date(row.original.updatedAt)) },
]

export default function PatientIncidentsPage() {
  const [status, setStatus] = useState<StatusFilter>("ALL")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string | null>(null)
  const incidents = usePatientIncidents({ status: status === "ALL" ? undefined : status, page })

  return (
    <div className="font-ds space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Incidencias de pacientes</h1>
          {incidents.data && <p className="mt-0.5 text-[13px] text-zinc-600">{incidents.data.total} {incidents.data.total === 1 ? "incidencia" : "incidencias"}</p>}
        </div>
        <Field label="Estado" className="w-48">
          {(id) => <SelectField id={id} value={status} options={filters} onChange={(value) => { setStatus(value); setPage(1) }} />}
        </Field>
      </header>
      {incidents.isError ? (
        <div role="alert" className="space-y-2 text-sm">
          <p>{incidents.error.message}</p>
          <Button onClick={() => void incidents.refetch()}>Reintentar</Button>
        </div>
      ) : (
        <DataTable
          manualPagination
          data={incidents.data?.data ?? []}
          columns={columns}
          isLoading={incidents.isLoading}
          onRowClick={(incident) => setSelected(incident.id)}
          emptyTitle={status === "ALL" ? "Sin incidencias de pacientes" : "Sin incidencias en este estado"}
          emptyBody={status === "ALL" ? "Las incidencias se registran desde las acciones de un seguimiento." : "Selecciona otro estado para ver más incidencias."}
        />
      )}
      {incidents.data && <IncidentPagination page={page} {...incidents.data} onPage={setPage} />}
      {selected && <IncidentDetailModal key={selected} id={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
