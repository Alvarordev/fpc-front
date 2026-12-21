import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { historicalRecordsApi } from "@/api/historical-records"

export function useDeleteHistoricalFollowUp(patientId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (followUpId: string) =>
      historicalRecordsApi.deleteFollowUp(followUpId),
    onSuccess: async (_void, followUpId) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["patient-timeline", patientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["patient-profile", patientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["patient-follow-ups", patientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["patient-addresses", patientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["patient-social-notes", patientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["patient-alerts", patientId],
        }),
        queryClient.invalidateQueries({ queryKey: ["alerts"] }),
      ])
      queryClient.removeQueries({ queryKey: ["follow-up", followUpId] })
      toast.success("Seguimiento histórico eliminado")
    },
    onError: (cause: Error) => {
      toast.error("No se pudo eliminar el seguimiento histórico", {
        description: cause.message,
      })
    },
  })
}
