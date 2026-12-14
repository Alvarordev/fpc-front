import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { agentsApi } from "@/api/agents"
import { historicalRecordsApi } from "@/api/historical-records"
import type { Alert } from "@/api/alerts"
import { CatalogSelect } from "@/components/catalog-select"
import { HealthCenterCombobox } from "@/components/health-center-combobox"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, SelectField } from "./historical-form-fields"
import {
  ALERT_SEVERITY_OPTIONS,
  toDateInputValue,
  todayInLima,
  type SelectOption,
} from "./historical-record-options"

type Severity = Alert["severity"]

interface HistoricalAlertDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  patientId: string
  /** When set the dialog edits that alert instead of creating a new one. */
  alert?: Alert | null
  followUpItems: SelectOption[]
  defaultFollowUpId?: string
  /** Opens the updates dialog right after creating, to load its history. */
  onCreated?: (alert: Alert) => void
}

export function HistoricalAlertDialog({
  open,
  onOpenChange,
  patientId,
  alert,
  followUpItems,
  defaultFollowUpId,
  onCreated,
}: HistoricalAlertDialogProps) {
  const isEditing = Boolean(alert)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar alerta histórica" : "Agregar alerta histórica"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Corrige los datos del reporte. Los avances se registran aparte, cada uno con su fecha."
              : "Registra la alerta con el día en que se reportó. Después podrás cargar su seguimiento: revisión, derivación o resolución."}
          </DialogDescription>
        </DialogHeader>
        <HistoricalAlertForm
          patientId={patientId}
          alert={alert ?? null}
          followUpItems={followUpItems}
          defaultFollowUpId={defaultFollowUpId}
          onClose={() => onOpenChange(false)}
          onCreated={onCreated}
        />
      </DialogContent>
    </Dialog>
  )
}

function HistoricalAlertForm({
  patientId,
  alert,
  followUpItems,
  defaultFollowUpId,
  onClose,
  onCreated,
}: {
  patientId: string
  alert: Alert | null
  followUpItems: SelectOption[]
  defaultFollowUpId?: string
  onClose: () => void
  onCreated?: (alert: Alert) => void
}) {
  const queryClient = useQueryClient()
  const [reportedOn, setReportedOn] = useState(() =>
    toDateInputValue(alert?.createdAt ? limaDate(alert.createdAt) : ""),
  )
  const [agentId, setAgentId] = useState(() => alert?.createdById ?? "")
  const [healthCenterId, setHealthCenterId] = useState(
    () => alert?.healthCenterId ?? "",
  )
  const [category, setCategory] = useState(() => alert?.category ?? "")
  const [severity, setSeverity] = useState<Severity>(
    () => alert?.severity ?? "MEDIUM",
  )
  const [title, setTitle] = useState(() => alert?.title ?? "")
  const [description, setDescription] = useState(() => alert?.description ?? "")
  const [patientContext, setPatientContext] = useState("")
  const [followUpId, setFollowUpId] = useState(() => defaultFollowUpId ?? "")
  const [error, setError] = useState<string | null>(null)

  const agentsQuery = useQuery({
    queryKey: ["agents"],
    queryFn: agentsApi.list,
    staleTime: 60_000,
  })
  const agentItems: SelectOption[] = (agentsQuery.data ?? []).map((agent) => ({
    value: agent.id,
    label: agent.fullName ?? agent.id,
  }))

  const save = useMutation({
    mutationFn: async () => {
      if (!reportedOn) throw new Error("Indica la fecha del reporte")
      if (!agentId) throw new Error("Selecciona el agente que reportó")
      if (!healthCenterId) throw new Error("Selecciona el establecimiento")
      if (!category) throw new Error("Selecciona la categoría")
      if (!title.trim()) throw new Error("Escribe el título de la alerta")
      if (!description.trim()) throw new Error("Describe qué pasó")

      if (alert) {
        return historicalRecordsApi.updateAlert(alert.id, {
          reportedOn,
          agentId,
          healthCenterId,
          category,
          severity,
          title: title.trim(),
          description: description.trim(),
          ...(patientContext.trim()
            ? { patientContext: patientContext.trim() }
            : {}),
        })
      }
      if (!followUpId) throw new Error("Selecciona el seguimiento de origen")
      return historicalRecordsApi.createAlert({
        subjectPatientId: patientId,
        followUpId,
        reportedOn,
        agentId,
        healthCenterId,
        category,
        severity,
        title: title.trim(),
        description: description.trim(),
        ...(patientContext.trim()
          ? { patientContext: patientContext.trim() }
          : {}),
      })
    },
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patient-alerts", patientId] }),
        queryClient.invalidateQueries({ queryKey: ["alerts"] }),
        queryClient.invalidateQueries({ queryKey: ["alert-events", saved.id] }),
      ])
      toast.success(
        alert ? "Alerta histórica actualizada" : "Alerta histórica guardada",
      )
      onClose()
      if (!alert) onCreated?.(saved)
    },
    onError: (cause: Error) => {
      setError(cause.message)
      toast.error("No se pudo guardar la alerta histórica", {
        description: cause.message,
      })
    },
  })

  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Fecha del reporte *">
            <Input
              type="date"
              value={reportedOn}
              max={todayInLima()}
              onChange={(event) => setReportedOn(event.target.value)}
              className="bg-card border"
            />
          </Field>
          <SelectField
            label="Agente que reportó *"
            value={agentId}
            placeholder="Seleccionar agente"
            items={agentItems}
            onChange={setAgentId}
          />
          {!alert && (
            <div className="md:col-span-2">
              <SelectField
                label="Seguimiento de origen *"
                value={followUpId}
                placeholder="Seleccionar seguimiento"
                items={followUpItems}
                hint="El seguimiento del paciente en el que se reportó la incidencia."
                onChange={setFollowUpId}
              />
            </div>
          )}
          <div className="md:col-span-2">
            <Field label="Establecimiento *">
              <HealthCenterCombobox
                value={healthCenterId}
                onValueChange={(value) => setHealthCenterId(value ?? "")}
                placeholder="Buscar hospital o clínica..."
              />
            </Field>
          </div>
          <Field label="Categoría *">
            <CatalogSelect
              kind="alert_category"
              value={category}
              onValueChange={(code) => setCategory(code ?? "")}
              placeholder="Seleccionar categoría"
              triggerClassName="bg-card w-full border"
            />
          </Field>
          <SelectField
            label="Severidad *"
            value={severity}
            placeholder="Seleccionar severidad"
            items={ALERT_SEVERITY_OPTIONS}
            onChange={(value) => setSeverity(value as Severity)}
          />
          <div className="md:col-span-2">
            <Field label="Título *">
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ej: tomógrafo malogrado"
                className="bg-card border"
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Qué pasó *">
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Detalla el problema que se reportó"
                className="min-h-20 resize-y"
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field
              label="Contexto del paciente"
              hint={
                alert
                  ? "Déjalo vacío para conservar el contexto actual. Solo para el equipo."
                  : "Solo para el equipo: no se incluye en ningún correo."
              }
            >
              <Textarea
                value={patientContext}
                onChange={(event) => setPatientContext(event.target.value)}
                placeholder="Ej: requiere la tomografía con contraste"
                className="min-h-16 resize-y"
              />
            </Field>
          </div>
        </div>

        {error && <p className="text-destructive text-sm">{error}</p>}
      </div>

      <DialogFooter className="shrink-0">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={save.isPending}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={() => {
            setError(null)
            save.mutate()
          }}
          disabled={save.isPending}
          className="gap-1.5"
        >
          {save.isPending && <Loader2 className="size-3.5 animate-spin" />}
          {alert ? "Guardar cambios" : "Guardar alerta"}
        </Button>
      </DialogFooter>
    </>
  )
}

/** The API stores the report at noon Lima time: read its calendar day in Lima. */
function limaDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", {
    timeZone: "America/Lima",
  })
}
