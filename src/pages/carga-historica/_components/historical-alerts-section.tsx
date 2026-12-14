import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { alertsApi, type Alert } from "@/api/alerts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { HistoricalAlertDialog } from "./historical-alert-dialog"
import { HistoricalAlertUpdatesDialog } from "./historical-alert-updates-dialog"
import {
  ALERT_STATUS_OPTIONS,
  formatHistoricalDate,
  optionLabel,
  type SelectOption,
} from "./historical-record-options"

type Target =
  | { kind: "CREATE" }
  | { kind: "EDIT"; alertId: string }
  | { kind: "UPDATES"; alertId: string }

export function HistoricalAlertsSection({
  patientId,
  followUpItems,
  defaultFollowUpId,
}: {
  patientId: string
  followUpItems: SelectOption[]
  defaultFollowUpId?: string
}) {
  const queryClient = useQueryClient()
  // `token` changes on every open so the next dialog remounts with fresh state.
  const [dialog, setDialog] = useState<{
    target: Target
    open: boolean
    token: number
  } | null>(null)
  const [deleteAlert, setDeleteAlert] = useState<Alert | null>(null)

  const alertsQuery = useQuery({
    queryKey: ["patient-alerts", patientId],
    queryFn: () => alertsApi.list({ patientId }),
    enabled: Boolean(patientId),
  })
  const alerts = [...(alertsQuery.data ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )

  const remove = useMutation({
    mutationFn: (alertId: string) => alertsApi.delete(alertId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patient-alerts", patientId] }),
        queryClient.invalidateQueries({ queryKey: ["alerts"] }),
      ])
      setDeleteAlert(null)
      toast.success("Alerta histórica eliminada")
    },
    onError: (cause: Error) =>
      toast.error("No se pudo eliminar la alerta", {
        description: cause.message,
      }),
  })

  function open(target: Target) {
    setDialog((current) => ({ target, open: true, token: (current?.token ?? 0) + 1 }))
  }
  function close() {
    setDialog((current) => (current ? { ...current, open: false } : null))
  }

  const targetAlertId =
    dialog && dialog.target.kind !== "CREATE" ? dialog.target.alertId : null
  const targetAlert = targetAlertId
    ? alerts.find((alert) => alert.id === targetAlertId)
    : undefined

  return (
    <>
      <Card>
        <CardHeader className="gap-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <TriangleAlert className="text-primary size-4" />
                Alertas
              </CardTitle>
              <CardDescription>
                Las alertas cargadas aquí aparecen en la pestaña Alertas con su
                fecha original. Las que siguen abiertas se continúan desde allí.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              className="shrink-0 gap-1.5"
              onClick={() => open({ kind: "CREATE" })}
            >
              <Plus className="size-4" />
              Agregar alerta
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {alertsQuery.isLoading && (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" /> Cargando alertas...
            </div>
          )}
          {alertsQuery.isError && (
            <p className="text-destructive text-sm">
              No se pudieron cargar las alertas del paciente.
            </p>
          )}
          {!alertsQuery.isLoading &&
            !alertsQuery.isError &&
            alerts.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Este paciente todavía no tiene alertas.
              </p>
            )}
          {alerts.length > 0 && (
            <ul className="space-y-2">
              {alerts.map((alert) => (
                <li key={alert.id} className="rounded-xl border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{alert.title}</p>
                      <p className="text-muted-foreground text-xs">
                        {alert.healthCenterName} · Ticket{" "}
                        {alert.ticketNumber ?? "—"} · Reportada el{" "}
                        {formatHistoricalDate(alert.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline">
                        {optionLabel(ALERT_STATUS_OPTIONS, alert.status)}
                      </Badge>
                      {!alert.isHistorical && (
                        <Badge variant="secondary">Registrada en el CRM</Badge>
                      )}
                    </div>
                  </div>
                  <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">
                    {alert.description}
                  </p>
                  {alert.isHistorical && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => open({ kind: "UPDATES", alertId: alert.id })}
                      >
                        {alert.status === "RESOLVED"
                          ? "Ver historial"
                          : "Historial y avances"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 text-xs"
                        onClick={() => open({ kind: "EDIT", alertId: alert.id })}
                      >
                        <Pencil className="size-3.5" />
                        Editar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive h-7 gap-1 text-xs"
                        onClick={() => setDeleteAlert(alert)}
                      >
                        <Trash2 className="size-3.5" />
                        Eliminar
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {dialog?.target.kind === "CREATE" && (
        <HistoricalAlertDialog
          key={`alert-create-${dialog.token}`}
          open={dialog.open}
          onOpenChange={(next) => !next && close()}
          patientId={patientId}
          followUpItems={followUpItems}
          defaultFollowUpId={defaultFollowUpId}
          onCreated={(created) => open({ kind: "UPDATES", alertId: created.id })}
        />
      )}
      {dialog?.target.kind === "EDIT" && targetAlert && (
        <HistoricalAlertDialog
          key={`alert-edit-${dialog.token}`}
          open={dialog.open}
          onOpenChange={(next) => !next && close()}
          patientId={patientId}
          alert={targetAlert}
          followUpItems={followUpItems}
        />
      )}
      {dialog?.target.kind === "UPDATES" && targetAlert && (
        <HistoricalAlertUpdatesDialog
          key={`alert-updates-${dialog.token}`}
          open={dialog.open}
          onOpenChange={(next) => !next && close()}
          patientId={patientId}
          alert={targetAlert}
        />
      )}

      <Dialog
        open={Boolean(deleteAlert)}
        onOpenChange={(next) => {
          if (!next && !remove.isPending) setDeleteAlert(null)
        }}
      >
        <DialogContent showCloseButton={!remove.isPending} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-8">
              <Trash2 className="text-destructive size-5" />
              ¿Eliminar esta alerta?
            </DialogTitle>
            <DialogDescription>
              Se borrará la alerta “{deleteAlert?.title}” con todo su historial
              de avances. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteAlert(null)}
              disabled={remove.isPending}
            >
              Conservar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => deleteAlert && remove.mutate(deleteAlert.id)}
            >
              {remove.isPending ? "Eliminando..." : "Eliminar alerta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
