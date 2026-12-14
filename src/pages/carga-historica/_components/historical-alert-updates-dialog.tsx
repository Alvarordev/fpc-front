import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { alertsApi, type Alert } from "@/api/alerts"
import {
  historicalRecordsApi,
  type CreateHistoricalAlertEventInput,
} from "@/api/historical-records"
import { CatalogSelect } from "@/components/catalog-select"
import { Badge } from "@/components/ui/badge"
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
import { eventMeta } from "@/pages/alertas/_lib/alert-copy"
import { Field, SelectField } from "./historical-form-fields"
import {
  ALERT_STATUS_OPTIONS,
  formatHistoricalDate,
  optionLabel,
  todayInLima,
  type SelectOption,
} from "./historical-record-options"

type Action = CreateHistoricalAlertEventInput["action"]

const ACTION_LABELS: Record<Action, string> = {
  COMMENT: "Agregar avance",
  REVIEW: "Pasar a revisión",
  DERIVE: "Derivar",
  RESOLVE: "Marcar resuelta",
}

const NOTES_COPY: Record<
  Exclude<Action, "REVIEW">,
  { label: string; placeholder: string }
> = {
  COMMENT: { label: "Avance *", placeholder: "Qué se gestionó o se supo" },
  DERIVE: {
    label: "Nota de la derivación *",
    placeholder: "A quién se deriva y por qué",
  },
  RESOLVE: {
    label: "Procedimiento de resolución *",
    placeholder: "Qué se hizo para resolverla",
  },
}

function limaDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", {
    timeZone: "America/Lima",
  })
}

export function HistoricalAlertUpdatesDialog({
  open,
  onOpenChange,
  patientId,
  alert,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  patientId: string
  alert: Alert
}) {
  const queryClient = useQueryClient()
  const closed = alert.status === "RESOLVED"

  const eventsQuery = useQuery({
    queryKey: ["alert-events", alert.id],
    queryFn: () => alertsApi.getEvents(alert.id),
    enabled: open,
  })
  const events = useMemo(
    () =>
      [...(eventsQuery.data ?? [])].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      ),
    [eventsQuery.data],
  )
  const lastEvent = events.at(-1)
  // Cada avance es del mismo día que el anterior o posterior: la API lo exige.
  const minDate = lastEvent ? limaDate(lastEvent.createdAt) : limaDate(alert.createdAt)

  const [action, setAction] = useState<Action>("COMMENT")
  const [occurredOn, setOccurredOn] = useState("")
  const [notes, setNotes] = useState("")
  const [entityCode, setEntityCode] = useState("")
  const [error, setError] = useState<string | null>(null)

  const actionItems: SelectOption[] = (
    ["COMMENT", "REVIEW", "DERIVE", "RESOLVE"] as const
  )
    .filter((value) => value !== "REVIEW" || alert.status === "REPORTED")
    .map((value) => ({ value, label: ACTION_LABELS[value] }))
  // Tras pasar a revisión la acción elegida ya no existe en la lista.
  const currentAction = actionItems.some((item) => item.value === action)
    ? action
    : "COMMENT"
  const date = occurredOn || minDate

  const register = useMutation({
    mutationFn: () => {
      if (date < minDate)
        throw new Error(
          `La fecha no puede ser anterior al último avance (${formatHistoricalDate(minDate)})`,
        )
      if (date > todayInLima())
        throw new Error("La fecha no puede ser futura")
      if (currentAction !== "REVIEW" && !notes.trim())
        throw new Error("Completa el texto del avance")
      if (currentAction === "DERIVE" && !entityCode)
        throw new Error("Elige la entidad de la derivación")
      return historicalRecordsApi.addAlertEvent(alert.id, {
        action: currentAction,
        occurredOn: date,
        ...(currentAction !== "REVIEW" ? { notes: notes.trim() } : {}),
        ...(currentAction === "DERIVE" ? { entityCode } : {}),
      })
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patient-alerts", patientId] }),
        queryClient.invalidateQueries({ queryKey: ["alerts"] }),
        queryClient.invalidateQueries({ queryKey: ["alert-events", alert.id] }),
      ])
      toast.success(
        currentAction === "RESOLVE"
          ? "Alerta resuelta"
          : "Avance registrado",
      )
      setNotes("")
      setEntityCode("")
      setOccurredOn("")
      setError(null)
      setAction("COMMENT")
    },
    onError: (cause: Error) => {
      setError(cause.message)
      toast.error("No se pudo registrar el avance", {
        description: cause.message,
      })
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6">{alert.title}</DialogTitle>
          <DialogDescription>
            {alert.healthCenterName} · Ticket {alert.ticketNumber ?? "—"}
          </DialogDescription>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <Badge variant="outline">
              {optionLabel(ALERT_STATUS_OPTIONS, alert.status)}
            </Badge>
            {alert.derivedToLabel && (
              <Badge variant="secondary">Derivada a {alert.derivedToLabel}</Badge>
            )}
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
          <section className="space-y-2">
            <h3 className="text-muted-foreground/70 text-[10px] font-bold tracking-[0.1em] uppercase">
              Historial
            </h3>
            {eventsQuery.isLoading ? (
              <div className="text-muted-foreground flex items-center gap-2 text-sm">
                <Loader2 className="size-4 animate-spin" /> Cargando historial...
              </div>
            ) : eventsQuery.isError ? (
              <p className="text-destructive text-sm">
                No se pudo cargar el historial de la alerta.
              </p>
            ) : (
              <ol className="space-y-2">
                {events.map((event) => (
                  <li key={event.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">
                        {eventMeta(event.eventType).label}
                      </p>
                      <span className="text-muted-foreground text-xs">
                        {formatHistoricalDate(event.createdAt)}
                      </span>
                    </div>
                    {event.description && (
                      <p className="text-muted-foreground mt-1 text-sm">
                        {event.description}
                      </p>
                    )}
                    <p className="text-muted-foreground/80 mt-1 text-[11px]">
                      {event.actorName ?? "El sistema"}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {closed ? (
            <p className="text-muted-foreground rounded-lg border border-dashed p-3 text-sm">
              La alerta está resuelta: ya no admite más avances. Si el reporte
              tiene un error, corrígelo desde “Editar” o elimina la alerta y
              vuelve a cargarla.
            </p>
          ) : (
            <section className="space-y-4 rounded-xl border p-3">
              <h3 className="text-sm font-semibold">Registrar avance</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <SelectField
                  label="Acción"
                  value={currentAction}
                  placeholder="Seleccionar acción"
                  items={actionItems}
                  onChange={(value) => {
                    setAction(value as Action)
                    setError(null)
                  }}
                />
                <Field
                  label="Fecha del avance *"
                  hint="Cada avance es del mismo día que el anterior o posterior."
                >
                  <Input
                    type="date"
                    value={date}
                    min={minDate}
                    max={todayInLima()}
                    onChange={(event) => setOccurredOn(event.target.value)}
                    className="bg-card border"
                  />
                </Field>
                {currentAction === "DERIVE" && (
                  <div className="md:col-span-2">
                    <Field label="Entidad *">
                      <CatalogSelect
                        kind="alert_derivation_entity"
                        value={entityCode}
                        onValueChange={(code) => setEntityCode(code ?? "")}
                        placeholder="Elegir entidad"
                        triggerClassName="bg-card w-full border"
                      />
                    </Field>
                  </div>
                )}
                {currentAction !== "REVIEW" && (
                  <div className="md:col-span-2">
                    <Field label={NOTES_COPY[currentAction].label}>
                      <Textarea
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder={NOTES_COPY[currentAction].placeholder}
                        className="min-h-16 resize-y"
                      />
                    </Field>
                  </div>
                )}
              </div>
              {error && <p className="text-destructive text-sm">{error}</p>}
              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={register.isPending}
                  className="gap-1.5"
                  onClick={() => {
                    setError(null)
                    register.mutate()
                  }}
                >
                  {register.isPending && (
                    <Loader2 className="size-3.5 animate-spin" />
                  )}
                  {ACTION_LABELS[currentAction]}
                </Button>
              </div>
            </section>
          )}
        </div>

        <DialogFooter className="shrink-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
