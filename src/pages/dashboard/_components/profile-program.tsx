import { useMemo, useState, type ReactNode } from "react"
import type {
  DashboardAbandonment,
  DashboardAdherence,
  DashboardManagement,
  DashboardProductivity,
} from "@/api/dashboard"
import { Button } from "@/components/ds/button"
import { formatAvgDays, number } from "./dashboard-labels"

// Tiempo desde que el paciente ingresa con signos y síntomas hasta cada
// resultado de la búsqueda diagnóstica, con la fecha del hecho.
function searchResultItems(productivity: DashboardProductivity) {
  const definitions = productivity.meta.definitions
  return [
    { label: "Signos y síntomas → cáncer encontrado", avg: productivity.avgDaysSearchToConfirmed, patients: productivity.searchToConfirmedPatients, definition: definitions.avgDaysSearchToConfirmed },
    { label: "Signos y síntomas → cáncer descartado", avg: productivity.avgDaysSearchToRuledOut, patients: productivity.searchToRuledOutPatients, definition: definitions.avgDaysSearchToRuledOut },
    { label: "Signos y síntomas → sospecha", avg: productivity.avgDaysSearchToSuspected, patients: productivity.searchToSuspectedPatients, definition: definitions.avgDaysSearchToSuspected },
  ].map(({ label, avg, patients, definition }) => ({
    label,
    definition,
    value: avg == null ? "—" : `${formatAvgDays(avg)} · ${number.format(patients)} ${patients === 1 ? "paciente" : "pacientes"}`,
    numeric: avg ?? 0,
  }))
}
import { IndicatorDefinition } from "./indicator-definition"
import { DistributionBars } from "./distribution-bars"
import { DashboardSection } from "./dashboard-shell"

export function ProfileProgram({
  productivity,
  adherence,
  abandonment,
  management,
}: {
  productivity: DashboardProductivity
  adherence: DashboardAdherence
  abandonment: DashboardAbandonment
  management: DashboardManagement
}) {
  const [hideZeros, setHideZeros] = useState(false)

  const benefits = useMemo(
    () =>
      filterZeros(
        [
          { label: "Soporte y acompañamiento", value: productivity.benefitSupport },
          {
            label: "Consultas de psicooncología",
            value: productivity.benefitPsychooncology,
          },
          { label: "Charlas educativas", value: productivity.benefitEducationalTalks },
          { label: "Beneficios completos", value: productivity.allThreeBenefits },
        ],
        hideZeros,
      ),
    [hideZeros, productivity],
  )

  const adherenceItems = useMemo(
    () =>
      filterZeros(
        [
          {
            label: "Cumplimiento quimio/radio",
            value: `${adherence.chemoRadioCompliancePct}%`,
            numeric: adherence.chemoRadioCompliancePct,
            definition: adherence.meta.definitions.chemoRadioCompliancePct,
          },
          {
            label: "Hormonal completado",
            value: adherence.hormonalCompleted,
            definition: adherence.meta.definitions.hormonalCompleted,
          },
          {
            label: "Pacientes con hormonal",
            value: adherence.hormonalPatients,
            definition: adherence.meta.definitions.hormonalPatients,
          },
          {
            label: "Con barreras de acceso",
            value: adherence.withAccessBarriers,
            definition: adherence.meta.definitions.withAccessBarriers,
          },
          {
            label: "Orientados respecto a barreras",
            value: adherence.orientedRegardingBarriers,
            definition: adherence.meta.definitions.orientedRegardingBarriers,
          },
          {
            label: "Abandono por barreras",
            value: adherence.abandonedWithBarriers,
            definition: adherence.meta.definitions.abandonedWithBarriers,
          },
          {
            label: "Suspendido por reacción adversa",
            value: adherence.interruptedAdverseReaction,
            definition: adherence.meta.definitions.interruptedAdverseReaction,
          },
          {
            label: "Paliativo sin tratamiento activo",
            value: adherence.palliativeNoActiveTreatment,
            definition: adherence.meta.definitions.palliativeNoActiveTreatment,
          },
        ],
        hideZeros,
      ),
    [adherence, hideZeros],
  )

  const abandonmentItems = useMemo(
    () =>
      filterZeros(
        [
          {
            label: "Baja voluntaria",
            value: abandonment.voluntary,
            definition: abandonment.meta.definitions.voluntary,
          },
          {
            label: "No localizable",
            value: abandonment.unlocatable,
            definition: abandonment.meta.definitions.unlocatable,
          },
          {
            label: "Fallecidos",
            value: abandonment.deceased,
            definition: abandonment.meta.definitions.deceased,
          },
          {
            label: "Transferidos",
            value: abandonment.transferredOut,
            definition: abandonment.meta.definitions.transferredOut,
          },
          {
            label: "Otros",
            value: abandonment.other,
            definition: abandonment.meta.definitions.other,
          },
          {
            label: "Bajas en el periodo",
            value: abandonment.dropoutsInPeriod,
            definition: abandonment.meta.definitions.dropoutsInPeriod,
          },
        ],
        hideZeros,
      ),
    [abandonment, hideZeros],
  )

  const productivityItems = useMemo(
    () =>
      [
        {
          label: "Enrolamiento → SIS",
          value: formatAvgDays(productivity.avgDaysEnrollmentToSis),
          numeric: productivity.avgDaysEnrollmentToSis ?? 0,
        },
        {
          label: "Consulta primaria → diagnóstico",
          value: formatAvgDays(productivity.avgDaysPrimaryCareToDiagnosis),
          numeric: productivity.avgDaysPrimaryCareToDiagnosis ?? 0,
        },
        {
          label: "Diagnóstico → tratamiento",
          value: formatAvgDays(productivity.avgDaysDiagnosisToTreatment),
          numeric: productivity.avgDaysDiagnosisToTreatment ?? 0,
        },
        {
          label: "Síntomas → diagnóstico",
          value: formatAvgDays(productivity.avgDaysSymptomsToDiagnosis),
          numeric: productivity.avgDaysSymptomsToDiagnosis ?? 0,
        },
        ...searchResultItems(productivity),
        {
          label: "Pacientes activos",
          value: productivity.activePatients,
          numeric: productivity.activePatients,
        },
      ].filter((item) => !hideZeros || (item.numeric !== 0 && item.value !== "—")),
    [hideZeros, productivity],
  )

  const managementItems = useMemo(
    () =>
      filterZeros(
        [
          { label: "Afiliación SIS desde SEPA", value: management.sisAffiliatedViaSepa },
          {
            label: "Afiliación EsSalud desde SEPA",
            value: management.essaludAffiliatedViaSepa,
          },
          { label: "Consulta primaria desde SEPA", value: management.primaryCareViaSepa },
          { label: "Referidos a mayor complejidad", value: management.referredViaSepa },
          {
            label: "Descarte oncológico desde SEPA",
            value: management.diagnosticRuledOutViaSepa,
          },
          {
            label: "Diagnóstico confirmado desde SEPA",
            value: management.diagnosticConfirmedViaSepa,
          },
          { label: "Tratamiento contra el cáncer desde SEPA", value: management.treatmentViaSepa },
          { label: "Traslado gestionado por SEPA", value: management.transportationViaSepa },
          { label: "Albergue por orientación de SEPA", value: management.shelterViaSepa },
        ],
        hideZeros,
      ),
    [hideZeros, management],
  )

  return (
    <DashboardSection
      title="Programa"
      hint={`${number.format(productivity.meta.populationCount)} pacientes · ${productivity.meta.from} a ${productivity.meta.to}`}
      scope="flujo"
      action={
        <Button
          aria-pressed={hideZeros}
          onClick={() => setHideZeros((current) => !current)}
        >
          {hideZeros ? "Mostrar en cero" : "Ocultar en cero"}
        </Button>
      }
    >
      <div className="grid gap-8 xl:grid-cols-3">
        <ProgramGroup title="Beneficios" kind="estado" items={benefits} />
        <ProgramGroup title="Adherencia" kind="estado" items={adherenceItems}>
          {adherence.treatmentAbandonmentReasons.items.length > 0 && (
            <div className="pt-4">
              <p className="mb-3 text-[13px] font-semibold text-zinc-900">
                <IndicatorDefinition
                  definition={adherence.meta.definitions.treatmentAbandonmentReasons}
                >
                  Motivos de abandono de tratamiento
                </IndicatorDefinition>
              </p>
              <DistributionBars
                distribution={adherence.treatmentAbandonmentReasons}
                compact
                maxItems={6}
                columns="1fr 1fr 3.5rem"
              />
            </div>
          )}
        </ProgramGroup>
        <ProgramGroup title="Abandono" kind="flujo" items={abandonmentItems}>
          {abandonment.dropoutReasons.items.length > 0 && (
            <div className="pt-4">
              <p className="mb-3 text-[13px] font-semibold text-zinc-900">
                <IndicatorDefinition
                  definition={abandonment.meta.definitions.dropoutReasons}
                >
                  Motivos
                </IndicatorDefinition>
              </p>
              <DistributionBars
                distribution={abandonment.dropoutReasons}
                compact
                maxItems={6}
                catalogKind="program_dropout_reason"
                columns="1fr 1fr 3.5rem"
              />
            </div>
          )}
        </ProgramGroup>
        <ProgramGroup
          title="Productividad"
          kind="estado"
          items={productivityItems}
        />
        <div className="space-y-4 xl:col-span-2">
          <ProgramGroup title="Gestión SEPA" kind="flujo" items={managementItems} />
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <p className="mb-3 text-[13px] font-semibold text-zinc-900">Especialidad para diagnóstico</p>
              <DistributionBars
                distribution={management.specialtyForDiagnosis}
                compact
                maxItems={5}
                catalogKind="medical_specialty"
                columns="1fr 1fr 3.5rem"
              />
            </div>
            <div>
              <p className="mb-3 text-[13px] font-semibold text-zinc-900">Proveedores de traslado</p>
              <DistributionBars
                distribution={management.transportationSepaProviders}
                compact
                maxItems={5}
                catalogKind="sepa_transport"
                columns="1fr 1fr 3.5rem"
              />
            </div>
            <div>
              <p className="mb-3 text-[13px] font-semibold text-zinc-900">Proveedores de albergue</p>
              <DistributionBars
                distribution={management.shelterSepaProviders}
                compact
                maxItems={5}
                catalogKind="sepa_shelter"
                columns="1fr 1fr 3.5rem"
              />
            </div>
          </div>
        </div>
      </div>
    </DashboardSection>
  )
}

function ProgramGroup({
  title,
  items,
  children,
}: {
  title: string
  kind?: "flujo" | "estado"
  items: { label: string; value: number | string; definition?: string }[]
  children?: ReactNode
}) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-zinc-900">{title}</p>
      {items.length === 0 ? (
        <p className="text-zinc-500 text-[13px]">
          Sin eventos en el periodo
        </p>
      ) : (
        <div>
          {items.map((item) => (
            <div
              key={item.label}
              className="flex items-baseline justify-between gap-3 border-b border-zinc-100 py-[7px] text-[13px] last:border-b-0"
            >
              <span className="text-zinc-500 min-w-0 truncate">
                <IndicatorDefinition definition={item.definition}>
                  {item.label}
                </IndicatorDefinition>
              </span>
              <b className="font-medium text-zinc-900 tabular-nums">
                {typeof item.value === "number"
                  ? number.format(item.value)
                  : item.value}
              </b>
            </div>
          ))}
        </div>
      )}
      {children}
    </div>
  )
}

function filterZeros<T extends { value: number | string; numeric?: number }>(
  items: T[],
  hideZeros: boolean,
) {
  if (!hideZeros) return items
  return items.filter((item) => {
    const numeric =
      item.numeric ?? (typeof item.value === "number" ? item.value : null)
    return numeric !== 0
  })
}
