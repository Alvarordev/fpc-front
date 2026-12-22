import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { volunteersApi } from "@/api/volunteers";
import { toast } from "sonner";
import type { CreateRecurringAvailabilityInput } from "@/api/volunteers";


export function useMySlots(volunteerId: string | undefined) {
  return useQuery({
    queryKey: ["myAvailability", volunteerId],
    queryFn: () => volunteersApi.listAvailability(volunteerId!),
    enabled: Boolean(volunteerId),
    staleTime: 30 * 1000,
  });
}

export interface BulkSlotPayload {
  date: string;
  startTime: string;
  endTime: string;
}

function slotCountLabel(count: number) {
  return count === 1 ? "1 horario de 1 hora" : `${count} horarios de 1 hora`;
}

export function useCreateBulkSlots(volunteerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slots: BulkSlotPayload[]) =>
      volunteersApi.createAvailabilityBatch(volunteerId, slots),
    onSuccess: (created) => {
      toast.success(`Se agregaron ${slotCountLabel(created.length)}`);
      queryClient.invalidateQueries({ queryKey: ["myAvailability", volunteerId] });
      queryClient.invalidateQueries({ queryKey: ["allSlots"] });
    },
    onError: (error: Error) => {
      toast.error("No se pudo agregar la disponibilidad", { description: error.message });
    },
  });
}

export function useCreateRecurringSlots(volunteerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateRecurringAvailabilityInput) =>
      volunteersApi.createRecurringAvailability(volunteerId, input),
    onSuccess: (result) => {
      toast.success(
        `Se agregaron ${slotCountLabel(result.created.length)}` +
          (result.skipped
            ? `. ${result.skipped} se omitieron porque ya tenías disponibilidad en ese horario.`
            : ""),
      );
      queryClient.invalidateQueries({ queryKey: ["myAvailability", volunteerId] });
      queryClient.invalidateQueries({ queryKey: ["allSlots"] });
    },
    onError: (error: Error) => {
      toast.error("No se guardó la disponibilidad recurrente", { description: error.message });
    },
  });
}

export function useDeleteSlot(volunteerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slotId: string) =>
      volunteersApi.deleteAvailability(volunteerId, slotId),
    onSuccess: () => {
      toast.success("Disponibilidad eliminada");
      queryClient.invalidateQueries({
        queryKey: ["myAvailability", volunteerId],
      });
      queryClient.invalidateQueries({ queryKey: ["allSlots"] });
    },
    onError: () => {
      toast.error("Error al eliminar disponibilidad");
    },
  });
}
