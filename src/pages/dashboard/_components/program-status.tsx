import type { DashboardProgramStatus } from "@/api/dashboard"
import { patientHealthPhaseLabels } from "@/lib/patient-health-subcategory"
import { cn } from "@/lib/utils"
import { number } from "./dashboard-labels"
import { DashboardSection } from "./dashboard-shell"
import { IndicatorDefinition } from "./indicator-definition"

/**
 * Balance acumulado del programa al cierre del periodo: total = activos +
 * fallecidos + drop out, y los activos repartidos por fase de salud.
 */
export function ProgramStatus({
  data,
  closingLabel,
}: {
  data: DashboardProgramStatus
  closingLabel: string
}) {
  const definitions = data.meta.definitions
  const phases = [
    {
      label: patientHealthPhaseLabels.CANCER_DIAGNOSIS,
      value: data.activeByPhase.cancerDiagnosis,
    },
    {
      label: patientHealthPhaseLabels.SIGNS_AND_SYMPTOMS,
      value: data.activeByPhase.signsAndSymptoms,
    },
    {
      label: patientHealthPhaseLabels.ANNUAL_CHECKUP,
      value: data.activeByPhase.annualCheckup,
    },
    ...(data.activeByPhase.unknown > 0
      ? [{ label: "Sin fase registrada", value: data.activeByPhase.unknown, muted: true }]
      : []),
  ]

  return (
    <DashboardSection
      title="Estado del programa"
      hint={`Acumulado desde el inicio del programa hasta ${closingLabel}`}
      scope="estado"
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-[repeat(4,minmax(0,1fr))]">
        <Figure
          label="Total de pacientes"
          value={data.total}
          definition={definitions.total}
          strong
        />
        <Figure
          operator="="
          label="Activos"
          value={data.active}
          share={share(data.active, data.total)}
          definition={definitions.active}
        />
        <Figure
          operator="+"
          label="Fallecidos"
          value={data.deceased}
          share={share(data.deceased, data.total)}
          definition={definitions.deceased}
        />
        <Figure
          operator="+"
          label="Drop out"
          value={data.dropout}
          share={share(data.dropout, data.total)}
          definition={definitions.dropout}
          hint="Bajas voluntarias, no localizables, transferidos y otros"
        />
      </dl>

      <div
        className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-zinc-100"
        aria-hidden
      >
        <div className="bg-zinc-900" style={{ width: pct(data.active, data.total) }} />
        <div className="bg-zinc-400" style={{ width: pct(data.deceased, data.total) }} />
        <div className="bg-amber-500" style={{ width: pct(data.dropout, data.total) }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-500">
        <Legend className="bg-zinc-900">Activos</Legend>
        <Legend className="bg-zinc-400">Fallecidos</Legend>
        <Legend className="bg-amber-500">Drop out</Legend>
      </div>

      <div className="mt-6 border-t border-zinc-100 pt-4">
        <p className="mb-2 text-[13px] text-zinc-500">
          <IndicatorDefinition definition={definitions.activeByPhase}>
            Activos por fase de salud
          </IndicatorDefinition>
        </p>
        {phases.map((phase) => (
          <div
            key={phase.label}
            className="grid grid-cols-[minmax(0,1fr)_3rem_3.25rem] items-center gap-3 py-1.5 text-[13px] sm:grid-cols-[minmax(0,11rem)_1fr_3rem_3.25rem]"
          >
            <span
              className={cn(
                "min-w-0 truncate",
                "muted" in phase ? "text-zinc-500" : "text-zinc-900",
              )}
            >
              {phase.label}
            </span>
            <div className="hidden h-1.5 overflow-hidden rounded-full bg-zinc-100 sm:block">
              <div
                className={cn(
                  "h-full rounded-full",
                  "muted" in phase ? "bg-zinc-300" : "bg-zinc-900",
                )}
                style={{ width: pct(phase.value, data.active) }}
              />
            </div>
            <span className="text-right font-medium text-zinc-900 tabular-nums">
              {number.format(phase.value)}
            </span>
            <span className="text-right text-zinc-500 tabular-nums">
              {share(phase.value, data.active)}
            </span>
          </div>
        ))}
      </div>
    </DashboardSection>
  )
}

function Figure({
  operator,
  label,
  value,
  share,
  definition,
  hint,
  strong,
}: {
  operator?: string
  label: string
  value: number
  share?: string
  definition?: string
  hint?: string
  strong?: boolean
}) {
  return (
    <div className="relative min-w-0">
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
      <dd className="mt-0.5 flex items-baseline gap-2">
        <span
          className={cn(
            "text-2xl tabular-nums",
            strong ? "font-semibold text-zinc-900" : "font-medium text-zinc-900",
          )}
        >
          {number.format(value)}
        </span>
        {share && <span className="text-[13px] text-zinc-500 tabular-nums">{share}</span>}
      </dd>
      {hint && <p className="mt-0.5 text-[13px] text-zinc-500">{hint}</p>}
    </div>
  )
}

function Legend({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", className)} />
      {children}
    </span>
  )
}

function pct(value: number, total: number) {
  return total === 0 ? "0%" : `${(value / total) * 100}%`
}

function share(value: number, total: number) {
  if (total === 0) return "0%"
  return `${Math.round((value / total) * 100)}%`
}
