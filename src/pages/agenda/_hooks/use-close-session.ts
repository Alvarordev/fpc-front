import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { psychooncologyAppointmentsApi } from "@/api/psychooncology-appointments"

function useRefreshSessions() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: ["agenda"] })
    queryClient.invalidateQueries({ queryKey: ["psychooncology-appointments"] })
    queryClient.invalidateQueries({ queryKey: ["patient-timeline"] })
  }
}

export function useCancelSession(onDone: () => void) {
  const refresh = useRefreshSessions()
  return useMutation({
    mutationFn: (id: string) => psychooncologyAppointmentsApi.cancel(id),
    onSuccess: () => {
      toast.success("Sesión cancelada")
      refresh()
      onDone()
    },
    onError: (error: Error) => toast.error("No se pudo cancelar la sesión", { description: error.message }),
  })
}

export function useMarkNoShow(onDone: () => void) {
  const refresh = useRefreshSessions()
  return useMutation({
    mutationFn: (id: string) => psychooncologyAppointmentsApi.update(id, { status: "NO_SHOW" }),
    onSuccess: () => {
      toast.success("Sesión marcada como no se presentó")
      refresh()
      onDone()
    },
    onError: (error: Error) => toast.error("No se pudo registrar la inasistencia", { description: error.message }),
  })
}
