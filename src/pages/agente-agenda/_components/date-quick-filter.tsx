import { cn } from "@/lib/utils"
import type { DateFilter, DateFilterMode } from "../_lib/date-filter"

const MODES: { id: DateFilterMode; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "overdue", label: "Vencidos" },
  { id: "today", label: "Hoy" },
  { id: "range", label: "Rango" },
]

/** Filtro compacto por fecha: atajos y, en «Rango», dos fechas pequeñas. */
export function DateQuickFilter({
  value,
  onChange,
}: {
  value: DateFilter
  onChange: (next: DateFilter) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5" role="group" aria-label="Filtrar por fecha">
      {MODES.map((mode) => (
        <button
          key={mode.id}
          type="button"
          aria-pressed={value.mode === mode.id}
          onClick={() => onChange({ ...value, mode: mode.id })}
          className={cn(
            "h-6 rounded-md px-2 text-xs font-medium transition-colors",
            value.mode === mode.id
              ? "bg-zinc-100 text-zinc-900"
              : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800",
          )}
        >
          {mode.label}
        </button>
      ))}
      {value.mode === "range" && (
        <span className="ml-1 inline-flex items-center gap-1 text-xs text-zinc-500">
          <input
            type="date"
            aria-label="Desde"
            value={value.from}
            max={value.to || undefined}
            onChange={(event) => onChange({ ...value, from: event.target.value })}
            className="h-6 rounded-md border border-zinc-200 bg-white px-1.5 text-xs text-zinc-700"
          />
          –
          <input
            type="date"
            aria-label="Hasta"
            value={value.to}
            min={value.from || undefined}
            onChange={(event) => onChange({ ...value, to: event.target.value })}
            className="h-6 rounded-md border border-zinc-200 bg-white px-1.5 text-xs text-zinc-700"
          />
        </span>
      )}
    </div>
  )
}
