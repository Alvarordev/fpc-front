import { useQueryClient } from "@tanstack/react-query"
import type { HealthCenter } from "@/api/health-centers"
import { HospitalFormModal } from "@/pages/hospitales/_components/hospital-form-modal"

export function CreateHealthCenterDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (center: HealthCenter) => void
}) {
  const queryClient = useQueryClient()
  return (
    <HospitalFormModal
      open={open}
      onClose={() => onOpenChange(false)}
      onSaved={(center) => {
        queryClient.setQueryData<HealthCenter[]>(["healthCenters"], (old) =>
          old && !old.some((item) => item.id === center.id)
            ? [...old, center]
            : old,
        )
        onCreated?.(center)
      }}
    />
  )
}
