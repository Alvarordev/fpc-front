import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function HistoricalFollowUpDeleteDialog({
  open,
  isPending,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  isPending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen)
      }}
    >
      <DialogContent showCloseButton={!isPending} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-8">
            <Trash2 className="text-destructive size-5" />
            ¿Eliminar este seguimiento?
          </DialogTitle>
          <DialogDescription>
            Se borrará el seguimiento y los datos clínicos cargados en él
            (diagnósticos, tratamientos, síntomas y el resto de la ficha). Esta
            acción no se puede deshacer. Los demás seguimientos del paciente no
            se modifican.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Conservar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? "Eliminando..." : "Eliminar seguimiento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
