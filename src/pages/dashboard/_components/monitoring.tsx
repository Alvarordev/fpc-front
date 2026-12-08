import type { DashboardMonitoring } from "@/api/dashboard"
import { cn } from "@/lib/utils"
import { number } from "./dashboard-labels"
import { DashboardSection } from "./dashboard-shell"
import { IndicatorDefinition } from "./indicator-definition"

const dayFormat = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})
const averageFormat = new Intl.NumberFormat("es-PE", {
  maximumFractionDigits: 2,
})

/**
 * Llamadas y mensajes del call center en el periodo: contactos totales =
 * efectivas + no respondidas + otras sin éxito, llamadas por día y
 * mensajes efectivos / no efectivos.
 */
export function Monitoring({ data }: { data: DashboardMonitoring }) {
  const definitions = data.meta.definitions

  return (
    <DashboardSection
      title="Monitoreo"
      hint="Llamadas y mensajes del call center en el periodo"
      scope="flujo"
    >
      <p className="mb-3 text-[13px] font-medium text-zinc-900">Llamadas</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-[repeat(4,minmax(0,1fr))]">
        <Figure
          label="Contactos totales"
          value={data.calls}
          definition={definitions.calls}
          strong
        />
        <Figure
          operator="="
          label="Efectivas"
          value={data.effectiveCalls}
          definition={definitions.effectiveCalls}
          hint={`de ellas ${number.format(data.orientationCalls)} de orientación`}
          hintDefinition={definitions.orientationCalls}
        />
        <Figure
          operator="+"
          label="No respondidas"
          value={data.unansweredCalls}
          definition={definitions.unansweredCalls}
        />
        <Figure
          operator="+"
          label="Otras sin éxito"
          value={data.otherFailedCalls}
          definition={definitions.otherFailedCalls}
          hint="Número equivocado o rechazada"
        />
      </dl>

      <div className="mt-6 border-t border-zinc-100 pt-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-[13px] font-medium text-zinc-900">
            <IndicatorDefinition definition={definitions.callsByDay}>
              Llamadas por día
            </IndicatorDefinition>
          </p>
          <p className="text-[13px] text-zinc-500">
            <IndicatorDefinition definition={definitions.avgCallsPerDay}>
              Promedio diario
            </IndicatorDefinition>
            :{" "}
            <span className="font-medium text-zinc-900 tabular-nums">
              {averageFormat.format(data.avgCallsPerDay)}
            </span>
          </p>
        </div>
        <CallsByDay days={data.callsByDay} />
      </div>

      <div className="mt-6 border-t border-zinc-100 pt-4">
        <p className="mb-3 text-[13px] font-medium text-zinc-900">Mensajes</p>
        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
          <div>
            <dl>
              <Figure
                label="Efectivos"
                value={data.effectiveMessages}
                definition={definitions.effectiveMessages}
                strong
              />
            </dl>
            <dl className="mt-3 space-y-1.5 text-[13px]">
              {[
                ["Recordatorios enviados", data.remindersSent, definitions.remindersSent],
                [
                  "Seguimientos efectivos",
                  data.effectiveFollowUpMessages,
                  definitions.effectiveFollowUpMessages,
                ],
                ["Orientación", data.orientationMessages, definitions.orientationMessages],
              ].map(([label, value, definition]) => (
                <div key={label as string} className="flex items-baseline justify-between gap-3">
                  <dt className="text-zinc-500">
                    <IndicatorDefinition definition={definition as string}>
                      {label as string}
                    </IndicatorDefinition>
                  </dt>
                  <dd className="font-medium text-zinc-900 tabular-nums">
                    {number.format(value as number)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <dl>
              <Figure
                label="No efectivos"
                value={data.ineffectiveMessages}
                definition={definitions.ineffectiveMessages}
                strong
              />
            </dl>
            <p className="mt-2 text-[13px] text-zinc-500">
              Mensajes y llamadas de WhatsApp sin respuesta. Las llamadas de
              WhatsApp no pasan por la central: se deja un mensaje.
            </p>
          </div>
        </div>
      </div>
    </DashboardSection>
  )
}

type Bar = { key: string; value: number; title: string }

const monthFormat = new Intl.DateTimeFormat("es-PE", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** Más de dos meses: una barra por mes con su promedio diario. */
function toBars(days: DashboardMonitoring["callsByDay"]): {
  bars: Bar[]
  monthly: boolean
} {
  const plural = (n: number) => (n === 1 ? "llamada" : "llamadas")
  if (days.length <= 62)
    return {
      monthly: false,
      bars: days.map((day) => ({
        key: day.date,
        value: day.count,
        title: `${dayFormat.format(new Date(`${day.date}T00:00:00Z`))}: ${number.format(day.count)} ${plural(day.count)}`,
      })),
    }
  const months = new Map<string, { total: number; days: number }>()
  for (const day of days) {
    const key = day.date.slice(0, 7)
    const month = months.get(key) ?? { total: 0, days: 0 }
    month.total += day.count
    month.days += 1
    months.set(key, month)
  }
  return {
    monthly: true,
    bars: [...months].map(([key, month]) => {
      const average = month.total / month.days
      return {
        key,
        value: average,
        title: `${monthFormat.format(new Date(`${key}-01T00:00:00Z`))}: ${number.format(month.total)} ${plural(month.total)} · ${averageFormat.format(average)} al día`,
      }
    }),
  }
}

function CallsByDay({ days }: { days: DashboardMonitoring["callsByDay"] }) {
  if (days.length === 0)
    return <p className="text-[13px] text-zinc-500">Sin días en el periodo.</p>

  const { bars, monthly } = toBars(days)
  const max = Math.max(1, ...bars.map((bar) => bar.value))
  const first = new Date(`${days[0].date}T00:00:00Z`)
  const last = new Date(`${days[days.length - 1].date}T00:00:00Z`)
  const format = monthly ? monthFormat : dayFormat

  return (
    <div>
      <div
        role="img"
        aria-label={monthly ? "Promedio diario de llamadas por mes" : "Llamadas por día"}
        className={cn(
          "flex h-24 w-full items-end overflow-hidden border-b border-zinc-200",
          monthly ? "gap-1.5" : "gap-px",
        )}
      >
        {bars.map((bar) => (
          <div key={bar.key} title={bar.title} className="flex h-full min-w-0 flex-1 items-end">
            <div
              className="w-full rounded-t-[2px] bg-zinc-900"
              style={{
                height: bar.value === 0 ? 0 : `${Math.max(4, (bar.value / max) * 100)}%`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] text-zinc-500 tabular-nums">
        <span>{format.format(first)}</span>
        {monthly && <span>Promedio diario de cada mes</span>}
        <span>{format.format(last)}</span>
      </div>
    </div>
  )
}

function Figure({
  operator,
  label,
  value,
  definition,
  hint,
  hintDefinition,
  strong,
  className,
}: {
  operator?: string
  label: string
  value: number
  definition?: string
  hint?: string
  hintDefinition?: string
  strong?: boolean
  className?: string
}) {
  return (
    <div className={cn("relative min-w-0", className)}>
      {operator && (
        <span
          aria-hidden
          className="absolute top-[26px] -left-5 hidden text-lg leading-none text-zinc-400 md:block"
        >
          {operator}
        </span>
      )}
      <dt className="text-[13px] text-zinc-500">
        <IndicatorDefinition definition={definition}>{label}</IndicatorDefinition>
      </dt>
      <dd
        className={cn(
          "mt-0.5 tabular-nums text-zinc-900",
          "text-2xl",
          strong ? "font-semibold" : "font-medium",
        )}
      >
        {number.format(value)}
      </dd>
      {hint && (
        <p className="mt-0.5 text-[13px] text-zinc-500">
          {hintDefinition ? (
            <IndicatorDefinition definition={hintDefinition}>{hint}</IndicatorDefinition>
          ) : (
            hint
          )}
        </p>
      )}
    </div>
  )
}
