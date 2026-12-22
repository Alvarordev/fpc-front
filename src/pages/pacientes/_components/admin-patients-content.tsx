import { useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { CircleHelp } from "lucide-react"
import { IconButton } from "@/components/ds/button"
import { PatientHealthSubcategoryProtocolDialog } from "@/components/patient-health-subcategory-protocol-dialog"
import {
  PATIENTS_PAGE_SIZE,
  usePatientFacets,
  usePatientsPage,
} from "../_hooks/use-patients"
import { PatientsFilters } from "./patients-filters"
import { PatientsTable } from "./patients-table"
import { patientColumns } from "./patients-columns"
import {
  hasPatientFilters,
  readPage,
  readPatientFilters,
  toFacetFilters,
  toListFilters,
  writePage,
} from "../_lib/patient-filters"

export function AdminPatientsContent() {
  const [params, setParams] = useSearchParams()
  const filters = readPatientFilters(params)
  const page = readPage(params)
  const [protocolOpen, setProtocolOpen] = useState(false)
  const navigate = useNavigate()

  const { data: facets } = usePatientFacets(toFacetFilters(filters))
  const { data: listedPage, isLoading } = usePatientsPage(toListFilters(filters), page)

  const rows = listedPage?.data ?? []
  const total = listedPage?.total ?? 0
  const filtering = hasPatientFilters(filters)

  return (
    <div className="font-ds space-y-5">
      <header>
        <div className="flex items-center gap-1">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Pacientes</h1>
          <IconButton
            icon={CircleHelp}
            label="Ver protocolo de subcategorías"
            onClick={() => setProtocolOpen(true)}
          />
        </div>
        <p className="text-[13px] text-zinc-500">
          {isLoading && !listedPage
            ? "Cargando…"
            : filtering
              ? `${total} ${total === 1 ? "resultado" : "resultados"}`
              : `${total} en seguimiento`}
        </p>
      </header>

      <PatientsFilters facets={facets} />

      <PatientsTable
        data={rows}
        columns={patientColumns}
        pagination={{
          page,
          pageSize: PATIENTS_PAGE_SIZE,
          total,
          onPageChange: (next) => setParams(writePage(params, next)),
        }}
        isLoading={isLoading}
        onRowClick={(patient) => navigate(`/pacientes/${patient.id}`)}
        emptyTitle="Sin pacientes"
        emptyBody="Prueba con otro nombre, documento o filtro."
      />

      <PatientHealthSubcategoryProtocolDialog
        open={protocolOpen}
        onOpenChange={setProtocolOpen}
      />
    </div>
  )
}
