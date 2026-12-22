import { useQuery } from "@tanstack/react-query";
import { psychooncologyAppointmentsApi, type PsychooncologyAppointment } from "@/api/psychooncology-appointments";

export function useAgenda(volunteerId: string | undefined) {
  const appointmentsQuery = useQuery({
    queryKey: ["agenda", volunteerId],
    queryFn: () =>
      psychooncologyAppointmentsApi.listAll({ volunteerId: volunteerId! }),
    enabled: Boolean(volunteerId),
  });

  const appointments: PsychooncologyAppointment[] =
    appointmentsQuery.data ?? [];

  return { appointments, isLoading: appointmentsQuery.isLoading };
}
