import { ProspectList } from "@/pages/prospectos/_components/prospects-content"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarClock,
  Clock,
  Headset,
  Phone,
  RefreshCw,
  UserRound,
} from "lucide-react"
import { callCenterApi, type CallCenterWorkload } from "@/api/call-center"
import { CallCenterLoadTable } from "./_components/call-center-load-table"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { patientTabUrl } from "@/pages/pacientes/[id]/_lib/patient-tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  followUpPurposeLabels,
  followUpTypeLabels,
} from "@/lib/follow-up-labels"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type WorkloadGroup = {
  id: string
  name: string
  followUps: CallCenterWorkload["scheduledFollowUps"]
  reminders: CallCenterWorkload["pendingReminders"]
}

function formatDate(date: string | null): string {
  if (!date) return "Sin fecha"
  return new Date(date.length === 10 ? `${date}T00:00:00` : date).toLocaleDateString("es-PE", {
    weekday: "short",
    day: "numeric",
    month: "short",
  })
}

function formatTime(datetime: string | null): string {
  return datetime
    ? new Date(datetime).toLocaleTimeString("es-PE", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Sin hora"
}

export default function CallcenterPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [targetAgentId, setTargetAgentId] = useState("")
  const [confirming, setConfirming] = useState(false)
  const workloadQuery = useQuery({
    queryKey: ["callcenter-workload"],
    queryFn: callCenterApi.workload,
    staleTime: 30_000,
  })
  const reassignMutation = useMutation({
    mutationFn: () =>
      callCenterApi.reassign({
        followUpIds: selectedIds,
        agentId: targetAgentId,
      }),
    onSuccess: async (result) => {
      setSelectedIds([])
      setTargetAgentId("")
      setConfirming(false)
      await queryClient.invalidateQueries({ queryKey: ["callcenter-workload"] })
      toast.success(
        result.reassigned === 1
          ? "Se reasignó 1 seguimiento"
          : `Se reasignaron ${result.reassigned} seguimientos`,
      )
    },
    onError: (error: Error) =>
      toast.error("No se pudo reasignar", { description: error.message }),
  })

  if (workloadQuery.isLoading) {
    return (
      <div className="text-muted-foreground flex h-64 items-center justify-center text-sm">
        Cargando la carga del call center...
      </div>
    )
  }
  if (workloadQuery.isError || !workloadQuery.data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No se pudo cargar la carga del call center</CardTitle>
          <CardDescription>
            {workloadQuery.error instanceof Error
              ? workloadQuery.error.message
              : "Verifica la conexión con el servidor y vuelve a intentar."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => workloadQuery.refetch()}>
            <RefreshCw className="size-4" />
            Reintentar
          </Button>
        </CardContent>
      </Card>
    )
  }

  const { agents, scheduledFollowUps, pendingReminders } = workloadQuery.data
  const groups = new Map<string, WorkloadGroup>(
    agents.map((agent) => [
      agent.id,
      { id: agent.id, name: agent.fullName, followUps: [], reminders: [] },
    ]),
  )
  const unassigned: WorkloadGroup = {
    id: "unassigned",
    name: "Sin agente asignado",
    followUps: [],
    reminders: [],
  }
  scheduledFollowUps.forEach((followUp) =>
    (groups.get(followUp.agentId) ?? unassigned).followUps.push(followUp),
  )
  pendingReminders.forEach((reminder) =>
    (groups.get(reminder.assignedAgentId) ?? unassigned).reminders.push(
      reminder,
    ),
  )
  const workloadGroups = [
    ...groups.values(),
    ...(unassigned.followUps.length || unassigned.reminders.length
      ? [unassigned]
      : []),
  ]
  const assignedAgents = workloadGroups.filter(
    (group) =>
      group.id !== "unassigned" &&
      (group.followUps.length || group.reminders.length),
  ).length
  const selectedOriginIds = new Set(
    scheduledFollowUps
      .filter((followUp) => selectedIds.includes(followUp.id))
      .map((followUp) => followUp.agentId),
  )
  const singleOriginId =
    selectedOriginIds.size === 1 ? [...selectedOriginIds][0] : undefined
  const agentItems = agents
    .filter((agent) => agent.id !== singleOriginId)
    .map((agent) => ({
      value: agent.id,
      label: agent.fullName,
    }))
  const targetAgent = agentItems.some((item) => item.value === targetAgentId)
    ? agents.find((agent) => agent.id === targetAgentId)
    : undefined

  function toggleFollowUp(id: string) {
    setConfirming(false)
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Call center</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Carga de trabajo pendiente, organizada por agente. Puedes reasignar
          seguimientos programados o vencidos.
        </p>
      </div>
      <ProspectList pending="all" />
      <CallCenterLoadTable load={workloadQuery.data.load} />
      {selectedIds.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Reasignar {selectedIds.length} seguimiento
              {selectedIds.length === 1 ? "" : "s"}
            </CardTitle>
            <CardDescription>
              Los seguimientos pendientes pasan al agente que elijas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select
              items={agentItems}
              value={targetAgentId}
              onValueChange={(value) => {
                setTargetAgentId(value ?? "")
                setConfirming(false)
              }}
            >
              <SelectTrigger className="max-w-sm" aria-label="Agente destino">
                <SelectValue placeholder="Seleccionar agente" />
              </SelectTrigger>
              <SelectContent>
                {agentItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {singleOriginId && (
              <p className="text-muted-foreground text-xs">
                Los seguimientos elegidos ya son de{" "}
                {agents.find((agent) => agent.id === singleOriginId)?.fullName ??
                  "ese agente"}
                ; elige a otro agente.
              </p>
            )}
            {confirming && targetAgent && (
              <p className="bg-muted/40 rounded-md border px-3 py-2 text-sm">
                Vas a pasar {selectedIds.length} seguimiento
                {selectedIds.length === 1 ? "" : "s"} pendiente
                {selectedIds.length === 1 ? "" : "s"} a {targetAgent.fullName}.
                La carga de los agentes se actualiza al confirmar.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {confirming ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirming(false)}
                    disabled={reassignMutation.isPending}
                  >
                    Volver
                  </Button>
                  <Button
                    type="button"
                    onClick={() => reassignMutation.mutate()}
                    disabled={reassignMutation.isPending || !targetAgent}
                  >
                    {reassignMutation.isPending
                      ? "Reasignando..."
                      : "Confirmar reasignación"}
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  onClick={() => setConfirming(true)}
                  disabled={!targetAgent}
                >
                  Reasignar
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      <section className="grid gap-4 sm:grid-cols-3">
        <Metric
          icon={Phone}
          color="bg-amber-50 text-amber-600"
          value={scheduledFollowUps.length}
          label="Seguimientos pendientes"
        />
        <Metric
          icon={CalendarClock}
          color="bg-blue-50 text-blue-600"
          value={pendingReminders.length}
          label="Recordatorios pendientes"
        />
        <Metric
          icon={Headset}
          color="bg-violet-50 text-violet-600"
          value={assignedAgents}
          label="Agentes con carga"
        />
      </section>
      <section className="space-y-4">
        {workloadGroups.map((group) => {
          const items = group.followUps.length + group.reminders.length
          return (
            <Card key={group.id} className="overflow-hidden">
              <CardHeader className="bg-muted/20 border-b pb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-full">
                      {group.id === "unassigned" ? (
                        <AlertCircle className="size-4" />
                      ) : (
                        <UserRound className="size-4" />
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-base">{group.name}</CardTitle>
                      <CardDescription>
                        {items === 0
                          ? "Sin tareas pendientes"
                          : `${items} tarea${items === 1 ? "" : "s"} pendiente${items === 1 ? "" : "s"}`}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">
                      {group.followUps.length} seguimientos
                    </Badge>
                    <Badge variant="secondary">
                      {group.reminders.length} recordatorios
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              {items > 0 && (
                <CardContent className="grid p-0 xl:grid-cols-2">
                  <TaskColumn
                    title="Seguimientos programados"
                    count={group.followUps.length}
                    empty="No hay seguimientos pendientes."
                  >
                    {group.followUps
                      .sort((a, b) =>
                        (a.scheduledOn ?? a.scheduledAt ?? "").localeCompare(
                          b.scheduledOn ?? b.scheduledAt ?? "",
                        ),
                      )
                      .map((followUp) => (
                        <div
                          key={followUp.id}
                          className="hover:bg-muted/30 flex w-full items-center gap-3 px-5 py-3"
                        >
                          <Checkbox
                            checked={selectedIds.includes(followUp.id)}
                            onCheckedChange={() => toggleFollowUp(followUp.id)}
                            aria-label={`Seleccionar seguimiento de ${followUp.subjectPatientName}`}
                          />
                          <button
                            type="button"
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                            onClick={() =>
                              navigate(
                                `/pacientes/${followUp.subjectPatientId}/seguimientos/${followUp.id}`,
                              )
                            }
                          >
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                            <Phone className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {followUp.subjectPatientName}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                              {followUpTypeLabels[followUp.type]} ·{" "}
                              {followUpPurposeLabels[followUp.purpose]}
                            </p>
                            <p className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
                              <Calendar className="size-3" />
                              {formatDate(followUp.scheduledOn ?? followUp.scheduledAt)}
                              <Clock className="ml-1 size-3" />
                              {formatTime(followUp.scheduledAt)}
                            </p>
                          </div>
                          <ArrowRight className="text-muted-foreground size-4 shrink-0" />
                          </button>
                        </div>
                      ))}
                  </TaskColumn>
                  <TaskColumn
                    title="Recordatorios"
                    count={group.reminders.length}
                    empty="No hay recordatorios pendientes."
                  >
                    {group.reminders
                      .sort((a, b) => (a.dueOn ?? a.dueAt ?? "").localeCompare(b.dueOn ?? b.dueAt ?? ""))
                      .map((reminder) => (
                        <button
                          key={reminder.id}
                          className="hover:bg-muted/30 flex w-full items-center gap-3 px-5 py-3 text-left transition-colors"
                          onClick={() =>
                            navigate(
                              patientTabUrl(
                                reminder.subjectPatientId,
                                "recordatorios",
                              ),
                            )
                          }
                        >
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                            <CalendarClock className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {reminder.subjectPatientName}
                            </p>
                            <p className="text-muted-foreground mt-0.5 truncate text-xs">
                              {reminder.description}
                            </p>
                            <p className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
                              <Calendar className="size-3" />
                              {formatDate(reminder.dueOn ?? reminder.dueAt)}
                            </p>
                          </div>
                          <ArrowRight className="text-muted-foreground size-4 shrink-0" />
                        </button>
                      ))}
                  </TaskColumn>
                </CardContent>
              )}
            </Card>
          )
        })}
      </section>
    </div>
  )
}

function Metric({
  icon: Icon,
  color,
  value,
  label,
}: {
  icon: typeof Phone
  color: string
  value: number
  label: string
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div
          className={`flex size-10 items-center justify-center rounded-full ${color}`}
        >
          <Icon className="size-5" />
        </div>
        <div>
          <p className="text-2xl font-semibold">{value}</p>
          <p className="text-muted-foreground text-sm">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function TaskColumn({
  title,
  count,
  empty,
  children,
}: {
  title: string
  count: number
  empty: string
  children: React.ReactNode
}) {
  return (
    <div className="border-b last:border-b-0 xl:border-r xl:last:border-r-0">
      <div className="flex items-center justify-between border-b px-5 py-3">
        <p className="text-sm font-medium">{title}</p>
        <Badge variant="outline">{count}</Badge>
      </div>
      {count ? (
        <div className="divide-y">{children}</div>
      ) : (
        <p className="text-muted-foreground px-5 py-6 text-sm">{empty}</p>
      )}
    </div>
  )
}
