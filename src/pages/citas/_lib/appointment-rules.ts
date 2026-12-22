import { toLocalDateKey } from "@/lib/local-date"

export const APPOINTMENT_TIME_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30", "18:00",
]

function timeKeyOf(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

export type ScheduleIssue = { field: "date" | "time"; message: string }

export function appointmentScheduleIssue({
  date,
  time,
  now = new Date(),
}: {
  date: string
  time: string
  now?: Date
}): ScheduleIssue | null {
  if (!date) return { field: "date", message: "Indica la fecha de la cita: el recordatorio se calcula con ella." }
  const today = toLocalDateKey(now)
  if (date < today) {
    return { field: "date", message: "La fecha de la cita no puede ser pasada. Las citas anteriores se cargan desde la carga histórica." }
  }
  if (!time) return { field: "time", message: "Indica la hora de la cita: el recordatorio se calcula con ella." }
  if (date === today && time.slice(0, 5) <= timeKeyOf(now)) {
    return { field: "time", message: "La hora de la cita ya pasó. Elige una hora posterior." }
  }
  return null
}

export function clearableValue(initial: string | null | undefined, current: string): string | null | undefined {
  const value = current.trim()
  if (value === (initial ?? "").trim()) return undefined
  return value === "" ? null : value
}
