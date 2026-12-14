import { isOverdue, toDateKey } from "./agenda"

export type DateFilterMode = "all" | "overdue" | "today" | "range"

export interface DateFilter {
  mode: DateFilterMode
  from: string
  to: string
}

export const EMPTY_DATE_FILTER: DateFilter = { mode: "all", from: "", to: "" }

export function matchesDateFilter(startsAt: string, filter: DateFilter) {
  if (filter.mode === "overdue") return isOverdue(startsAt)
  if (filter.mode === "today") return toDateKey(startsAt) === toDateKey(new Date())
  if (filter.mode === "range") {
    const key = toDateKey(startsAt)
    if (filter.from && key < filter.from) return false
    if (filter.to && key > filter.to) return false
  }
  return true
}
