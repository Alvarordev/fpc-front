const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function parseDateKey(key: string): Date | null {
  const match = DATE_KEY.exec(key)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

export function toDateValue(value: string | null | undefined): Date | null {
  if (!value) return null
  const dateOnly = parseDateKey(value)
  if (dateOnly) return dateOnly
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? null : date
}

export function dateKeyOf(value: string | null | undefined): string {
  const date = toDateValue(value)
  return date ? toLocalDateKey(date) : ""
}

export function compareDateValues(a: string | null | undefined, b: string | null | undefined): number {
  const left = toDateValue(a)?.valueOf() ?? Number.NEGATIVE_INFINITY
  const right = toDateValue(b)?.valueOf() ?? Number.NEGATIVE_INFINITY
  return left === right ? 0 : left < right ? -1 : 1
}

export function toLocalDateTimeInput(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")
  return `${toLocalDateKey(date)}T${hours}:${minutes}`
}

export function localDateTimeToIso(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? undefined : date.toISOString()
}

export function formatLocalTime(iso: string | null | undefined): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.valueOf())) return ""
  return date.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false })
}
