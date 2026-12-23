import type { PatientDetailsResponse } from "@/api/patients"
import { CatalogValue } from "@/components/catalog-select"
import { Panel } from "@/components/ds/card"
import { FieldGrid } from "@/components/ds/data"
import { getAge } from "@/lib/patient-age"
import { isClosedTreatment } from "@/pages/pacientes/[id]/_lib/treatment-series"

export function IncidentPatientData({ patient }: { patient: PatientDetailsResponse }) {
  const insurance = patient.insurance.find((entry) => entry.isCurrent)
  const age = getAge(patient.birthDate)
  const diagnoses = patient.diagnoses.filter((diagnosis) => diagnosis.isCurrent)
  const nonOncological = patient.nonOncologicalFollowUps.filter((diagnosis) => diagnosis.status === "ACTIVE")
  const treatments = patient.treatments.filter((treatment) => !isClosedTreatment(treatment))
  return (
    <Panel title="Datos del paciente">
      <FieldGrid items={[
        ["Nombre", patient.fullName],
        [patient.documentType && patient.documentType !== "DNI" ? patient.documentType : "DNI", patient.dni],
        ["Edad", age === null ? null : `${age} años`],
        ["Teléfono", patient.primaryPhone ?? patient.secondaryPhone],
        ["Seguro", insurance && <CatalogValue kind="insurance_type" code={insurance.insuranceType} />],
        ["Diagnóstico", diagnoses.length + nonOncological.length > 0 ? (
          <ul className="space-y-1">
            {diagnoses.map((diagnosis) => (
              <li key={diagnosis.id}>
                <CatalogValue kind="cancer_diagnosis" code={diagnosis.diagnosis} />
                {diagnosis.specificDiagnosis && <> · <CatalogValue kind="cancer_specific_diagnosis" code={diagnosis.specificDiagnosis} /></>}
              </li>
            ))}
            {nonOncological.map((diagnosis) => <li key={diagnosis.id}>{diagnosis.diagnosis}</li>)}
          </ul>
        ) : null],
        ["Tratamientos activos", treatments.length > 0 ? (
          <ul className="space-y-1">
            {treatments.map((treatment) => <li key={treatment.id}><CatalogValue kind="treatment_type" code={treatment.treatmentType} /></li>)}
          </ul>
        ) : "Sin tratamientos activos"],
      ]} />
    </Panel>
  )
}
