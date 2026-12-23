import { QuestionForm } from "@/components/ds/question-form"
import { is, yes, type Group, type Values } from "@/components/ds/questions"
import type { PatientDetailsInput, PatientDetailsResponse } from "@/api/patients"
import type { EducationLevel } from "../../../_lib/clinical-labels"
import type { ProgramDropoutDraft } from "../clinical-drafts"
import { compact, fromBool, fromNumber, text, toBool, toInt, useAnswers } from "./answers"
import type { SheetTabProps } from "./sheet-types"


const groups: Group[] = [
  {
    title: "Información socioeconómica",
    questions: [
      { id: "language", label: "Lengua materna u originaria", type: "select", catalog: "native_language" },
      { id: "education", label: "Grado de instrucción", type: "select", catalog: "education_level" },
      { id: "working", label: "¿Trabaja?", type: "yesno" },
      { id: "financialSupport", label: "¿Recibe ayuda económica?", type: "yesno" },
      { id: "woodStove", label: "¿Usa cocina a leña?", type: "yesno" },
    ],
  },
  {
    title: "Información familiar",
    questions: [
      { id: "hasChildren", label: "¿Tiene hijos?", type: "yesno" },
      {
        id: "childrenMode",
        label: "¿Cuántos hijos tiene?",
        type: "choice",
        options: [{ value: "number", label: "Indicar cantidad" }, { value: "unknown", label: "No indica" }],
        showIf: yes("hasChildren"),
      },
      {
        id: "children",
        label: "Cantidad de hijos",
        type: "number",
        required: true,
        showIf: (v) => yes("hasChildren")(v) && is("childrenMode", "number")(v),
        validate: (v) => positiveChildrenCount(v.children) ? null : "Ingresa una cantidad entera mayor a cero",
      },
      { id: "violence", label: "¿Se evidencia violencia intrafamiliar?", type: "yesno" },
    ],
  },
]

function positiveChildrenCount(value: string | null | undefined) {
  const count = toInt(value)
  return count && count <= 2147483647 ? count : undefined
}

const DROPOUT_REASONS: { value: ProgramDropoutDraft["reason"]; label: string }[] = [
  { value: "VOLUNTARY", label: "Voluntaria" },
  { value: "UNLOCATABLE", label: "Ilocalizable" },
  { value: "DECEASED", label: "Fallecimiento" },
  { value: "TRANSFERRED_OUT", label: "Transferido a otro programa" },
]

const dropoutGroup: Group = {
  title: "Abandono del programa",
  description: "Solo si el paciente dejó el programa. Al guardar el seguimiento queda inactivo desde esa fecha; sin fecha, se usa la del seguimiento.",
  questions: [
    { id: "dropout", label: "¿Abandonó el programa?", type: "yesno" },
    { id: "dropoutAt", label: "Fecha de abandono del programa", type: "date", showIf: yes("dropout") },
    { id: "dropoutReason", label: "Motivo de abandono del programa", type: "select", required: true, options: DROPOUT_REASONS, showIf: yes("dropout") },
    { id: "dropoutNotes", label: "Notas sobre el abandono", type: "textarea", placeholder: "Opcional", wide: true, showIf: yes("dropout") },
  ],
}

function toDropout(v: Values): ProgramDropoutDraft | undefined {
  if (!yes("dropout")(v) || !v.dropoutReason) return undefined
  return { reason: v.dropoutReason as ProgramDropoutDraft["reason"], occurredOn: v.dropoutAt ?? undefined, notes: text(v.dropoutNotes) }
}

type Details = PatientDetailsResponse["details"]

function initialValues(draft: PatientDetailsInput | undefined, details: Details | null): Values {
  const pick = <K extends keyof PatientDetailsInput>(key: K) => draft?.[key] ?? (details as PatientDetailsInput | null)?.[key]
  const childrenCount = draft?.hasChildren !== undefined ? draft.childrenCount : details?.childrenCount
  const hasChildren = draft?.hasChildren ?? details?.hasChildren ?? (childrenCount == null ? undefined : childrenCount > 0)
  return compact({
    education: pick("educationLevel"),
    language: pick("nativeLanguage"),
    hasChildren: fromBool(hasChildren),
    childrenMode: hasChildren ? (childrenCount && childrenCount > 0 ? "number" : "unknown") : null,
    children: childrenCount && childrenCount > 0 ? fromNumber(childrenCount) : null,
    violence: fromBool(pick("evidenceOfDomesticViolence")),
    woodStove: fromBool(pick("usesWoodStove")),
    working: fromBool(pick("isWorking")),
    financialSupport: fromBool(pick("receivesFinancialSupport")),
  })
}

function dropoutValues(draft: ProgramDropoutDraft | undefined): Values {
  return draft ? compact({ dropout: "yes", dropoutAt: draft.occurredOn, dropoutReason: draft.reason, dropoutNotes: draft.notes }) : {}
}

function toSocial(v: Values, changed: string): PatientDetailsInput {
  switch (changed) {
    case "language": return { nativeLanguage: text(v.language) }
    case "education": return { educationLevel: (v.education ?? undefined) as EducationLevel | undefined }
    case "working": return { isWorking: toBool(v.working) }
    case "financialSupport": return { receivesFinancialSupport: toBool(v.financialSupport) }
    case "woodStove": return { usesWoodStove: toBool(v.woodStove) }
    case "violence": return { evidenceOfDomesticViolence: toBool(v.violence) }
    case "hasChildren":
    case "childrenMode":
    case "children":
      return toBool(v.hasChildren)
        ? { hasChildren: true, childrenCount: v.childrenMode === "number" ? positiveChildrenCount(v.children) : null }
        : { hasChildren: false, childrenCount: 0 }
    default: return {}
  }
}

type Props = SheetTabProps & {
  details: Details | null
  allowDropout: boolean
}

export function SocialTab({ drafts, onDraftsChange, details, allowDropout }: Props) {
  const { values, answer } = useAnswers(
    () => ({ ...initialValues(drafts.social, details), ...dropoutValues(drafts.programDropout) }),
    (v, changed) =>
      onDraftsChange((prev) =>
        changed.startsWith("dropout")
          ? { ...prev, programDropout: toDropout(v) }
          : { ...prev, social: { ...prev.social, ...toSocial(v, changed) } },
      ),
  )
  const displayValues = values.hasChildren === "yes" && !values.childrenMode
    ? { ...values, childrenMode: "unknown" }
    : values
  return (
    <div className="space-y-6">
      <QuestionForm groups={groups} values={displayValues} onChange={answer} showMissing />
      {allowDropout && <QuestionForm groups={[dropoutGroup]} values={values} onChange={answer} />}
    </div>
  )
}
