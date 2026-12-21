import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Archive,
  Calendar,
  Clock,
  History,
  Loader2,
  Pencil,
  Pill,
  Plus,
  RotateCcw,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  patientsApi,
  type PatientTreatment,
  type TreatmentMedication,
} from "@/api/patients"
import { DURATION_UNIT_LABELS } from "@/types/duration"
import { CatalogValue } from "@/components/catalog-select"
import {
  medicationDoseUnitLabels,
  medicationRouteLabels,
} from "../_lib/clinical-labels"
import { useTreatmentMedications } from "../_hooks/use-patient-records"
import {
  TreatmentMedicationDialog,
  type TreatmentMedicationInput,
} from "./treatment-medication-dialog"
import { useCanEditPatient } from "../_hooks/use-can-edit-patient"

type DurationValue = NonNullable<PatientTreatment["treatmentFrequency"]>

function date(value: string | null) {
  return value
    ? new Date(value).toLocaleDateString("es-PE", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "-"
}

function durationLabel(value: DurationValue | null | undefined) {
  if (!value) return null
  if (value.label) return value.label
  const range =
    value.valueMax !== null && value.valueMax !== value.valueMin
      ? `${value.valueMin} a ${value.valueMax}`
      : String(value.valueMin)
  return `${range} ${DURATION_UNIT_LABELS[value.unit].toLowerCase()}`
}

function centerLabel(treatment: PatientTreatment) {
  return treatment.isReferred
    ? treatment.receivingHealthCenterName
    : (treatment.receivingHealthCenterName ?? treatment.sourceHealthCenterName)
}

export function TreatmentVersionHistory({
  current,
  previousVersions,
}: {
  current: PatientTreatment
  previousVersions: PatientTreatment[]
}) {
  return (
    <div>
      <p className="text-muted-foreground mb-3 text-xs font-semibold tracking-wide uppercase">
        Historial de cambios
      </p>
      <ol className="space-y-2">
        {previousVersions.map((version, index) => {
          const next = index === 0 ? current : previousVersions[index - 1]
          const versionStatus = version.treatmentSituation
          const changes = [
            versionStatus !== next.treatmentSituation && {
              label: "Estado",
              value: versionStatus ? (
                <CatalogValue kind="treatment_situation" code={versionStatus} />
              ) : (
                "Sin estado"
              ),
            },
            (version.startDate !== next.startDate ||
              version.endDate !== next.endDate) && {
              label: "Período",
              value: periodLabel(version),
            },
            durationLabel(version.treatmentFrequency) !==
              durationLabel(next.treatmentFrequency) && {
              label: "Frecuencia",
              value: durationLabel(version.treatmentFrequency) ?? "-",
            },
            centerLabel(version) !== centerLabel(next) && {
              label: "Centro",
              value: centerLabel(version) ?? "-",
            },
          ].filter((change) => change !== false)

          return (
            <li
              key={version.id}
              className="bg-card rounded-lg border px-3 py-2.5 text-sm"
            >
              <p className="text-muted-foreground flex items-center gap-1 text-xs">
                <History className="size-3 shrink-0" />
                Versión registrada el {date(version.createdAt)}
              </p>
              {changes.length ? (
                <dl className="mt-1.5 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                  {changes.map((change) => (
                    <div key={change.label} className="min-w-0">
                      <dt className="text-muted-foreground inline text-xs">
                        {change.label} anterior:{" "}
                      </dt>
                      <dd className="inline font-medium break-words">
                        {change.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-muted-foreground mt-1.5 text-xs">
                  Sin cambios en estado, período, frecuencia ni centro.
                </p>
              )}
              {next.changeReason && (
                <p className="text-muted-foreground mt-1.5 text-xs">
                  Motivo del cambio: {next.changeReason}
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function periodLabel(treatment: PatientTreatment) {
  if (!treatment.startDate && !treatment.endDate) return "Sin fechas"
  if (!treatment.startDate) return `Hasta ${date(treatment.endDate)}`
  return `Desde ${date(treatment.startDate)}${treatment.endDate ? ` hasta ${date(treatment.endDate)}` : " (en curso)"}`
}

export function TreatmentMedications({
  patientId,
  treatment,
  canManage,
  expanded,
}: {
  patientId: string
  treatment: PatientTreatment
  canManage: boolean
  expanded: boolean
}) {
  const queryClient = useQueryClient()
  const canEditPatient = useCanEditPatient(patientId)
  const hasPermission = canManage && canEditPatient
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingMedication, setEditingMedication] =
    useState<TreatmentMedication | null>(null)
  const {
    data: medications = [],
    isLoading,
    isError,
  } = useTreatmentMedications(patientId, treatment.id, expanded)

  const medicationMutation = useMutation({
    mutationFn: ({
      medication,
      values,
    }: {
      medication: TreatmentMedication | null
      values: TreatmentMedicationInput
    }) =>
      medication
        ? patientsApi.updateTreatmentMedication(
            patientId,
            treatment.id,
            medication.id,
            values,
          )
        : patientsApi.createTreatmentMedication(
            patientId,
            treatment.id,
            values,
          ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["treatment-medications", patientId, treatment.id],
      })
      setDialogOpen(false)
      setEditingMedication(null)
    },
  })

  const medicationStatusMutation = useMutation({
    mutationFn: async (medication: TreatmentMedication) => {
      if (medication.isActive) {
        await patientsApi.deactivateTreatmentMedication(
          patientId,
          treatment.id,
          medication.id,
        )
      } else {
        await patientsApi.updateTreatmentMedication(
          patientId,
          treatment.id,
          medication.id,
          { isActive: true },
        )
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["treatment-medications", patientId, treatment.id],
      }),
  })

  function openNewMedication() {
    setEditingMedication(null)
    setDialogOpen(true)
  }

  function openEditMedication(medication: TreatmentMedication) {
    setEditingMedication(medication)
    setDialogOpen(true)
  }

  return (
    <section className="border-t pt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Pill className="text-primary size-3.5" />
            Medicamentos
            {medications.length > 0 && (
              <span className="text-muted-foreground">
                ({medications.length})
              </span>
            )}
          </p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Indicaciones asociadas a este tratamiento
          </p>
        </div>
        {hasPermission && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 shrink-0 gap-1 text-xs"
            onClick={openNewMedication}
          >
            <Plus className="size-3" />
            Agregar
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-muted-foreground mt-3 flex items-center gap-2 text-sm">
          <Loader2 className="size-3.5 animate-spin" />
          Cargando medicamentos...
        </p>
      ) : isError ? (
        <p className="text-muted-foreground mt-3 text-sm">
          No se pudieron cargar los medicamentos.
        </p>
      ) : medications.length ? (
        <div className="mt-3 grid gap-2 lg:grid-cols-2">
          {medications.map((medication) => (
            <MedicationCard
              key={medication.id}
              medication={medication}
              canManage={hasPermission}
              isPending={medicationStatusMutation.isPending}
              onEdit={() => openEditMedication(medication)}
              onToggle={() => medicationStatusMutation.mutate(medication)}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground mt-3 rounded-lg border border-dashed px-3 py-4 text-center text-sm">
          Sin medicamentos registrados.
        </p>
      )}

      <TreatmentMedicationDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setEditingMedication(null)
        }}
        treatment={treatment}
        medication={editingMedication}
        isPending={medicationMutation.isPending}
        onSubmit={(values) =>
          medicationMutation.mutate({ medication: editingMedication, values })
        }
      />
    </section>
  )
}

function MedicationCard({
  medication,
  canManage,
  isPending,
  onEdit,
  onToggle,
}: {
  medication: TreatmentMedication
  canManage: boolean
  isPending: boolean
  onEdit: () => void
  onToggle: () => void
}) {
  const dose =
    [
      medication.doseAmount !== null ? String(medication.doseAmount) : null,
      medication.doseUnit
        ? medicationDoseUnitLabels[medication.doseUnit]
        : null,
      medication.doseDescription,
    ]
      .filter(Boolean)
      .join(" ") || "Dosis no registrada"
  const schedule = [
    medication.frequency ? durationLabel(medication.frequency) : null,
    medication.route ? medicationRouteLabels[medication.route] : null,
  ]
    .filter(Boolean)
    .join(" · ")
  const period =
    medication.startDate || medication.endDate
      ? `${medication.startDate ? `Desde ${date(medication.startDate)}` : "Sin fecha de inicio"}${medication.endDate ? ` hasta ${date(medication.endDate)}` : ""}`
      : null

  return (
    <div className="bg-card rounded-lg border p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">{medication.name}</p>
            <Badge
              variant={medication.isActive ? "secondary" : "outline"}
              className="text-[10px]"
            >
              {medication.isActive ? "Activo" : "Inactivo"}
            </Badge>
          </div>
          <p className="mt-1 text-sm">{dose}</p>
          {schedule && (
            <p className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
              <Clock className="size-3" />
              {schedule}
            </p>
          )}
          {period && (
            <p className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
              <Calendar className="size-3" />
              {period}
            </p>
          )}
          {medication.notes && (
            <p className="text-muted-foreground mt-2 text-xs">
              {medication.notes}
            </p>
          )}
        </div>
        {canManage && (
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title="Editar medicamento"
              onClick={onEdit}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title={
                medication.isActive
                  ? "Desactivar medicamento"
                  : "Reactivar medicamento"
              }
              onClick={onToggle}
              disabled={isPending}
            >
              {medication.isActive ? (
                <Archive className="size-3.5" />
              ) : (
                <RotateCcw className="size-3.5" />
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
