import { CatalogValue } from "@/components/catalog-select"
import { DataList } from "@/components/ds/data"
import { catalogLabel, useCatalog } from "@/hooks/use-catalog"
import { useHealthCenters } from "@/pages/hospitales/_hooks/use-health-centers"
import { useEnrollmentStore } from "../../../_store/enrollment-store"
import { FIRST_TREATMENT_LABELS } from "../../../_utils/first-treatment"

function day(value: string | null | undefined) {
  if (!value) return null
  const [y, m, d] = value.slice(0, 10).split("-")
  return `${d}/${m}/${y}`
}

export function CierreSummary() {
  const { draft, categoriaClinica } = useEnrollmentStore()
  const meta = draft.enrollmentMetadata
  const cancer = categoriaClinica === "CANCER_DIAGNOSIS"
  const diagnosisCatalog = useCatalog("cancer_diagnosis")
  const specialties = useCatalog("medical_specialty")
  const centers = useHealthCenters({}, { enabled: cancer })
  const items: [string, React.ReactNode][] = [
    ["Paciente", draft.patientData.fullName || "—"],
    [draft.patientData.documentType ?? "DNI", draft.patientData.dni || "—"],
    ["Teléfono", draft.patientData.primaryPhone || "—"],
    ...(draft.patientData.email ? [["Correo", draft.patientData.email] as [string, string]] : []),
  ]

  // Consultas médicas de cada diagnóstico: dónde y con qué especialidad se
  // atiende, la última y la siguiente; o por qué no asiste.
  if (cancer)
    for (const diagnosis of draft.diagnoses.filter((item) => item.diagnosis.trim())) {
      if (typeof diagnosis.attendingConsultations !== "boolean") continue
      const label = `Consultas · ${catalogLabel(diagnosisCatalog.data ?? [], diagnosis.diagnosis)}`
      if (!diagnosis.attendingConsultations) {
        items.push([label, <span className="font-normal text-zinc-600">No asiste: {diagnosis.notAttendingConsultationsNote || "sin nota"}</span>])
        continue
      }
      const appointment = draft.medicalAppointments.find((item) => item.diagnosisRef === diagnosis.draftId)
      const center = centers.data?.find((item) => item.id === appointment?.healthCenterId)?.name
      const specialty = appointment?.specialty ? catalogLabel(specialties.data ?? [], appointment.specialty) : null
      const nextSpecialty = appointment?.nextAppointmentSpecialty ? catalogLabel(specialties.data ?? [], appointment.nextAppointmentSpecialty) : null
      const last = day(appointment?.appointmentDate)
      const next = day(appointment?.nextAppointmentDate)
      items.push([
        label,
        <div className="space-y-0.5">
          <p>{[center, specialty].filter(Boolean).join(" · ") || "Sin establecimiento"}</p>
          {(last || next) && (
            <p className="font-normal text-zinc-600">
              {[last && `Última: ${last}`, next && `Siguiente: ${next}${nextSpecialty ? ` (${nextSpecialty})` : ""}`].filter(Boolean).join(" · ")}
            </p>
          )}
          {appointment?.difficulties && <p className="font-normal text-zinc-600">Dificultades: {appointment.difficulties}</p>}
        </div>,
      ])
    }
  if (cancer && typeof meta.currentlyReceivingTreatment === "boolean") {
    items.push(["Tratamiento actual", meta.currentlyReceivingTreatment ? "Sí" : "No"])
    if (!meta.currentlyReceivingTreatment) items.push(["Motivo sin tratamiento", meta.notReceivingTreatmentReason || "—"])
  }
  if (cancer && meta.firstTreatmentStatus) {
    const answer = FIRST_TREATMENT_LABELS[meta.firstTreatmentStatus]
    items.push(["Primer tratamiento", meta.firstTreatmentStatus === "YES" ? `${answer} · ${day(meta.firstTreatmentDate) ?? "—"}` : answer])
  }

  const insurance = draft.insurance.insuranceType
  items.push([
    "Seguro",
    insurance && insurance !== "NONE" ? (
      <>
        <CatalogValue kind="insurance_type" code={insurance} />
        {insurance === "EPS" && draft.insurance.epsProvider && (
          <>
            {" · "}
            <CatalogValue kind="eps_provider" code={draft.insurance.epsProvider} />
          </>
        )}
      </>
    ) : (
      "Sin seguro"
    ),
  ])

  return <DataList items={items} />
}
