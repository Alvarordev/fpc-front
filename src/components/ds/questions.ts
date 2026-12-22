import type { LucideIcon } from "lucide-react"
import type { Tone } from "./tone"

export type Values = Record<string, string | null>

export type Option = { value: string; label: string; sublabel?: string }

type QuestionType = "yesno" | "tri" | "choice" | "select" | "text" | "password" | "textarea" | "date" | "time" | "datetime" | "number" | "scale" | "duration" | "multi"

export type Question = {
  id: string
  label: string
  type: QuestionType
  options?: Option[]
  optionsFrom?: (v: Values) => Option[]
  units?: string[]
  catalog?: string
  placeholder?: string
  hint?: string
  required?: boolean
  uppercase?: boolean
  maxLength?: number
  max?: () => string
  validate?: (v: Values) => string | null
  wide?: boolean
  showIf?: (v: Values) => boolean
}

export type Group = {
  title: string
  description?: string
  icon?: LucideIcon
  tone?: Tone
  questions: Question[]
  showIf?: (v: Values) => boolean
}

export const yes = (id: string) => (v: Values) => v[id] === "yes"
export const no = (id: string) => (v: Values) => v[id] === "no"
export const is = (id: string, ...values: string[]) => (v: Values) => values.includes(v[id] ?? "")

export function visibleQuestions(groups: Group[], values: Values) {
  return groups.filter((g) => !g.showIf || g.showIf(values)).flatMap((g) => g.questions.filter((q) => !q.showIf || q.showIf(values)))
}

export function progress(groups: Group[], values: Values) {
  const visible = visibleQuestions(groups, values)
  const answered = visible.filter((q) => values[q.id] !== null && values[q.id] !== undefined && values[q.id] !== "").length
  const missingRequired = visible.filter((q) => q.required && !values[q.id]).length
  return { answered, total: visible.length, missingRequired }
}

export function multiValues(value: string | null | undefined) {
  return value ? value.split(",").filter(Boolean) : []
}
