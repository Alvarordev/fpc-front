import { useParams } from "react-router-dom"
import { HistoricalRecordsPanel } from "@/pages/carga-historica/_components/historical-records-panel"

export default function HistoricalPatientPage() {
  const { id } = useParams<{ id: string }>()
  if (!id) return null

  return (
    <div className="-m-4 min-h-[calc(100vh-3.5rem)] overflow-y-auto md:-m-6">
      <HistoricalRecordsPanel patientId={id} />
    </div>
  )
}
