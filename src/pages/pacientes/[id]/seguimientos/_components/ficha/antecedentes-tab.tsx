import { useState } from "react"
import { Accessibility, HeartPulse, Users, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ds/button"
import { Item } from "@/components/ds/card"
import { FormModal } from "@/components/ds/form-modal"
import { QuestionForm } from "@/components/ds/question-form"
import type { Group, Values } from "@/components/ds/questions"
import { RecordSection, type PendingRecord } from "@/components/ds/record-section"
import type { PatientHealthBackgroundAssessment } from "@/api/patients"
import type { HealthBackgroundAssessmentDraft } from "../clinical-drafts"
import { compact, fromBool, text, toBool, useAnswers } from "./answers"
import type { SheetTabProps } from "./sheet-types"
import { assessmentDraft } from "../../_lib/health-background-draft"


type Draft = HealthBackgroundAssessmentDraft
type ListKey = "activeComorbidities" | "limitations" | "familyCancerHistory"

const CAUSES = [
  { value: "DIAGNOSIS", label: "Diagnóstico" },
  { value: "TREATMENT", label: "Tratamiento" },
  { value: "NATURAL_CONDITION", label: "Condición natural" },
]
const causeLabel = (value: string | null | undefined) => CAUSES.find((c) => c.value === value)?.label ?? ""

const psychiatryGroups: Group[] = [{ title: "Salud mental", questions: [{ id: "psychiatry", label: "¿Tiene antecedentes de psiquiatría?", type: "yesno" }] }]

type ListSpec<K extends ListKey> = {
  title: string
  addLabel: string
  empty: string
  icon: LucideIcon
  groups: Group[]
  toValues: (item: NonNullable<Draft[K]>[number]) => Values
  toItem: (v: Values) => NonNullable<Draft[K]>[number]
  summary: (item: NonNullable<Draft[K]>[number]) => { title: string; detail: string }
}

const comorbidities: ListSpec<"activeComorbidities"> = {
  title: "Comorbilidades activas",
  addLabel: "Agregar comorbilidad",
  empty: "Sin comorbilidades registradas.",
  icon: HeartPulse,
  groups: [
    {
      title: "Comorbilidad",
      questions: [
        { id: "condition", label: "Condición", type: "text", required: true, placeholder: "Ej: hipertensión", wide: true },
        { id: "treatment", label: "Tratamiento", type: "text", placeholder: "Tratamiento actual" },
        { id: "specialty", label: "Especialidad de seguimiento", type: "text", placeholder: "Ej: cardiología" },
      ],
    },
  ],
  toValues: (c) => compact({ condition: c.conditionName, treatment: c.treatmentDescription, specialty: c.followUpSpecialty }),
  toItem: (v) => ({ conditionName: v.condition!.trim(), treatmentDescription: text(v.treatment), followUpSpecialty: text(v.specialty) }),
  summary: (c) => ({ title: c.conditionName, detail: [c.treatmentDescription, c.followUpSpecialty && `control en ${c.followUpSpecialty}`].filter(Boolean).join(", ") }),
}

const limitations: ListSpec<"limitations"> = {
  title: "Limitaciones",
  addLabel: "Agregar limitación",
  empty: "Sin limitaciones registradas.",
  icon: Accessibility,
  groups: [
    {
      title: "Limitación",
      questions: [
        { id: "description", label: "Descripción", type: "textarea", required: true, placeholder: "Describe la limitación" },
        { id: "cause", label: "Causa", type: "choice", options: CAUSES, required: true },
      ],
    },
  ],
  toValues: (l) => ({ description: l.description, cause: l.cause }),
  toItem: (v) => ({ description: v.description!.trim(), cause: v.cause as NonNullable<Draft["limitations"]>[number]["cause"] }),
  summary: (l) => ({ title: l.description, detail: causeLabel(l.cause) }),
}

const familyHistory: ListSpec<"familyCancerHistory"> = {
  title: "Antecedentes familiares de cáncer",
  addLabel: "Agregar antecedente",
  empty: "Sin antecedentes familiares registrados.",
  icon: Users,
  groups: [
    {
      title: "Antecedente familiar",
      questions: [
        { id: "relationship", label: "Parentesco", type: "text", required: true, placeholder: "Ej: madre" },
        { id: "cancer", label: "Tipo de cáncer", type: "text", placeholder: "Ej: cáncer de mama" },
      ],
    },
  ],
  toValues: (f) => compact({ relationship: f.relationship, cancer: f.cancerType }),
  toItem: (v) => ({ relationship: v.relationship!.trim(), cancerType: text(v.cancer) }),
  summary: (f) => ({ title: f.cancerType ?? "Cáncer sin especificar", detail: f.relationship }),
}

type Row<K extends ListKey> = NonNullable<Draft[K]>[number]

function BackgroundList<K extends ListKey>({ list, existing, items, onChange }: {
  list: ListSpec<K>
  existing: Row<K>[]
  items: Row<K>[]
  onChange: (items: Row<K>[]) => void
}) {
  const [editing, setEditing] = useState<number | null>(null)
  const current = editing === null ? undefined : items[editing]
  const pending: PendingRecord[] = []
  const saved = items.map((item, index) => {
    const summary = list.summary(item)
    const original = existing[index]
    if (!original || JSON.stringify(list.toValues(item)) !== JSON.stringify(list.toValues(original))) {
      pending.push({ id: String(index), kind: original ? "Corrección" : "Nuevo", ...summary })
      return null
    }
    return (
      <Item
        key={index}
        title={summary.title}
        meta={summary.detail || undefined}
        actions={<Button aria-label={`Editar ${summary.title}`} onClick={() => setEditing(index)}>Editar</Button>}
      />
    )
  }).filter(Boolean)

  function replace(index: number, replacement: Row<K>) {
    onChange(items.map((item, i) => i === index ? replacement : item))
  }

  return (
    <>
      <RecordSection
        title={list.title}
        description={pending.some((item) => item.kind === "Corrección") ? "Quita la corrección para recuperar los datos anteriores." : undefined}
        addLabel={list.addLabel}
        onAdd={() => setEditing(items.length)}
        empty={list.empty}
        pending={pending}
        pendingLabel="Por guardar al completar"
        onOpenPending={(id) => setEditing(Number(id))}
        onRemovePending={(id) => {
          const index = Number(id)
          if (existing[index]) replace(index, existing[index])
          else onChange(items.filter((_, i) => i !== index))
        }}
      >
        {saved}
      </RecordSection>
      {editing !== null && (
        <FormModal
          icon={list.icon}
          title={current ? `Editar ${list.groups[0].title.toLocaleLowerCase("es")}` : list.addLabel}
          groups={list.groups}
          initial={current ? list.toValues(current) : {}}
          submitLabel={current ? "Guardar cambios" : "Agregar a la ficha"}
          footnote="Se guardará al completar el seguimiento"
          onClose={() => setEditing(null)}
          onSubmit={(v) => {
            const next = list.toItem(v)
            if (current) replace(editing, next)
            else onChange([...items, next])
            setEditing(null)
          }}
        />
      )}
    </>
  )
}

type Props = SheetTabProps & { assessments: PatientHealthBackgroundAssessment[]; historical: boolean; followUpId?: string }

export function AntecedentesTab({ drafts, onDraftsChange, assessments, historical, followUpId }: Props) {
  const draft = drafts.healthBackground
  const records = historical
    ? assessments.filter((record) => record.followUpId === followUpId)
    : assessments
  const baseline = assessmentDraft(records, historical)
  const data = draft ?? baseline

  function update(patch: Partial<Draft>) {
    onDraftsChange((prev) => {
      const next = { ...baseline, ...prev.healthBackground, ...patch }
      const unchanged = next.hasPsychiatry === baseline.hasPsychiatry
        && JSON.stringify(next.activeComorbidities) === JSON.stringify(baseline.activeComorbidities)
        && JSON.stringify(next.limitations) === JSON.stringify(baseline.limitations)
        && JSON.stringify(next.familyCancerHistory) === JSON.stringify(baseline.familyCancerHistory)
      return { ...prev, healthBackground: unchanged && !historical ? undefined : next }
    })
  }

  const { values, answer } = useAnswers(
    () => compact({ psychiatry: fromBool(data.hasPsychiatry) }),
    (v) => update({ hasPsychiatry: toBool(v.psychiatry) }),
  )

  return (
    <div className="space-y-6">
      <QuestionForm groups={psychiatryGroups} values={values} onChange={answer} />
      <BackgroundList list={comorbidities} existing={baseline.activeComorbidities ?? []} items={data.activeComorbidities ?? []} onChange={(activeComorbidities) => update({ activeComorbidities })} />
      <BackgroundList list={limitations} existing={baseline.limitations ?? []} items={data.limitations ?? []} onChange={(limitations) => update({ limitations })} />
      <BackgroundList list={familyHistory} existing={baseline.familyCancerHistory ?? []} items={data.familyCancerHistory ?? []} onChange={(familyCancerHistory) => update({ familyCancerHistory })} />
    </div>
  )
}
