import { useState } from "react"
import { HEALTH_CENTER } from "@/components/app-catalog-source"
import { QuestionForm } from "@/components/ds/question-form"
import { SlidingTabs } from "@/components/ds/sliding-tabs"
import type { Group, Values } from "@/components/ds/questions"
import { catalogLabel, useCatalog } from "@/hooks/use-catalog"
import { useEnrollmentStore, type EnrollmentAppointmentDraft, type EnrollmentDiagnosisDraft } from "../../../_store/enrollment-store"
import { SectionBlock } from "../section-block"

// Las consultas médicas se registran por diagnóstico: un paciente puede llegar
// al enrolamiento con un segundo diagnóstico oncológico y atenderse por cada uno
// por separado. Con varios diagnósticos, unas pestañas eligen cuál se está
// registrando y muestran cuáles faltan. Cada pregunta lleva el id
// `<draftId del diagnóstico>:<campo>`.

type Field = "attends" | "center" | "lastDate" | "specialty" | "nextDate" | "nextSpecialty" | "difficulties" | "absentNote"

const APPOINTMENT_FIELD: Partial<Record<Field, keyof EnrollmentAppointmentDraft>> = {
  center: "healthCenterId",
  lastDate: "appointmentDate",
  specialty: "specialty",
  nextDate: "nextAppointmentDate",
  nextSpecialty: "nextAppointmentSpecialty",
  difficulties: "difficulties",
}

/** Pendiente, a medias o listo, para la etiqueta de cada pestaña. */
function consultationStatus(diagnosis: EnrollmentDiagnosisDraft, appointment: EnrollmentAppointmentDraft | undefined) {
  if (diagnosis.attendingConsultations === undefined) return "Pendiente"
  if (diagnosis.attendingConsultations) return appointment?.healthCenterId && appointment.specialty ? "Asiste" : "Incompleto"
  return diagnosis.notAttendingConsultationsNote?.trim() ? "No asiste" : "Incompleto"
}

function diagnosisGroup(diagnosis: EnrollmentDiagnosisDraft, name: string, description: string | undefined, named: boolean): Group {
  const id = (field: Field) => `${diagnosis.draftId}:${field}`
  const attends = (v: Values) => v[id("attends")] === "yes"
  const subject = named ? `por ${name.charAt(0).toLowerCase()}${name.slice(1)}` : "por este diagnóstico"
  return {
    title: named ? "" : name,
    description,
    questions: [
      { id: id("attends"), label: `¿Actualmente asiste a sus consultas médicas ${subject}?`, type: "yesno", required: true, wide: true },
      { id: id("center"), label: "Establecimiento de las consultas médicas", type: "select", catalog: HEALTH_CENTER, required: true, wide: true, showIf: attends },
      { id: id("lastDate"), label: "¿Cuándo fue su última consulta?", type: "date", showIf: attends },
      { id: id("specialty"), label: "Especialidad de la consulta", type: "select", catalog: "medical_specialty", required: true, showIf: attends },
      { id: id("nextDate"), label: "¿Cuándo es su siguiente consulta?", type: "date", showIf: attends },
      { id: id("nextSpecialty"), label: "Especialidad de la siguiente consulta", type: "select", catalog: "medical_specialty", showIf: attends },
      { id: id("difficulties"), label: "¿Tiene alguna dificultad para sus consultas médicas?", type: "textarea", showIf: attends },
      { id: id("absentNote"), label: `¿Por qué no asiste a sus consultas ${subject}?`, type: "textarea", required: true, showIf: (v) => v[id("attends")] === "no" },
    ],
  }
}

export function ConsultsSection({ embedded = false }: { embedded?: boolean }) {
  const { draft, updateDraft } = useEnrollmentStore()
  const diagnosisCatalog = useCatalog("cancer_diagnosis")
  const stages = useCatalog("cancer_stage")
  const diagnoses = draft.diagnoses.filter((item) => item.diagnosis.trim())
  const appointmentOf = (ref: string) => draft.medicalAppointments.find((item) => item.diagnosisRef === ref)
  const nameOf = (item: EnrollmentDiagnosisDraft) => catalogLabel(diagnosisCatalog.data ?? [], item.diagnosis)
  const several = diagnoses.length > 1
  const [selected, setSelected] = useState<string | null>(null)
  // Si se quita el diagnóstico elegido, vuelve al primero.
  const active = diagnoses.find((item) => item.draftId === selected) ?? diagnoses[0]

  const groups = (several && active ? [active] : diagnoses).map((item) =>
    diagnosisGroup(
      item,
      nameOf(item),
      [item.cancerStage ? catalogLabel(stages.data ?? [], item.cancerStage) : "", item.diagnosisDate ?? ""].filter(Boolean).join(" · ") || undefined,
      several,
    ),
  )

  const values: Values = {}
  for (const item of diagnoses) {
    const appointment = appointmentOf(item.draftId)
    values[`${item.draftId}:attends`] = item.attendingConsultations === true ? "yes" : item.attendingConsultations === false ? "no" : null
    values[`${item.draftId}:absentNote`] = item.notAttendingConsultationsNote ?? null
    for (const [field, key] of Object.entries(APPOINTMENT_FIELD)) values[`${item.draftId}:${field}`] = (appointment?.[key!] as string | null | undefined) ?? null
  }

  function onChange(questionId: string, value: string | null) {
    const [ref, field] = questionId.split(":") as [string, Field]
    const diagnosis = draft.diagnoses.find((item) => item.draftId === ref)
    if (!diagnosis) return
    const others = draft.medicalAppointments.filter((item) => item.diagnosisRef !== ref)

    if (field === "attends") {
      const attends = value === "yes"
      updateDraft({
        diagnoses: draft.diagnoses.map((item) =>
          item.draftId === ref
            ? { ...item, attendingConsultations: value == null ? undefined : attends, notAttendingConsultationsNote: attends ? null : item.notAttendingConsultationsNote }
            : item,
        ),
        // Si deja de asistir, su consulta se descarta; si vuelve, empieza en blanco o con lo ya escrito.
        medicalAppointments: attends ? [...others, appointmentOf(ref) ?? { diagnosisRef: ref }] : others,
      })
      return
    }
    if (field === "absentNote") {
      updateDraft({ diagnoses: draft.diagnoses.map((item) => (item.draftId === ref ? { ...item, notAttendingConsultationsNote: value } : item)) })
      return
    }
    const key = APPOINTMENT_FIELD[field]
    if (!key) return
    updateDraft({ medicalAppointments: [...others, { ...(appointmentOf(ref) ?? { diagnosisRef: ref }), [key]: value }] })
  }

  return (
    <SectionBlock
      embedded={embedded}
      title="Consultas médicas"
      description={several ? "Elige cada diagnóstico y registra sus consultas por separado." : undefined}
    >
      {diagnoses.length ? (
        <div className="space-y-5">
          {several && active && (
            <SlidingTabs
              label="Diagnóstico de la consulta"
              value={active.draftId}
              onChange={setSelected}
              options={diagnoses.map((item) => ({ id: item.draftId, label: `${nameOf(item)} · ${consultationStatus(item, appointmentOf(item.draftId))}` }))}
            />
          )}
          <QuestionForm groups={groups} values={values} showMissing={false} onChange={onChange} />
        </div>
      ) : (
        <p className="text-sm text-zinc-500">Registra primero el diagnóstico oncológico para anotar sus consultas médicas.</p>
      )}
    </SectionBlock>
  )
}
