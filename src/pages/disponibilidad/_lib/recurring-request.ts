import { parseDateKey, toLocalDateKey } from "@/lib/local-date"

export const MAX_RECURRING_HOURS = 12

function minutesOf(time: string) {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

export function recurringBlockError(startTime: string, endTime: string): string | null {
  if (!startTime || !endTime) return null
  const span = minutesOf(endTime) - minutesOf(startTime)
  if (span <= 0) return "La hora de fin debe ser posterior al inicio"
  if (span % 60 !== 0) return "El bloque debe ser de horas completas (por ejemplo, de 15:00 a 17:00)"
  if (span / 60 > MAX_RECURRING_HOURS) return `El bloque puede durar como máximo ${MAX_RECURRING_HOURS} horas`
  return null
}

export function recurringEndDate(weeks: number, today = toLocalDateKey()) {
  const date = parseDateKey(today) ?? new Date()
  date.setDate(date.getDate() + weeks * 7 - 1)
  return toLocalDateKey(date)
}

export function recurringRequest(
  daysOfWeek: number[],
  startTime: string,
  endTime: string,
  weeks: number,
  today = toLocalDateKey(),
) {
  return {
    daysOfWeek: [...daysOfWeek].sort((a, b) => a - b),
    startTime: startTime.slice(0, 5),
    hours: (minutesOf(endTime) - minutesOf(startTime)) / 60,
    startDate: today,
    endDate: recurringEndDate(weeks, today),
  }
}
