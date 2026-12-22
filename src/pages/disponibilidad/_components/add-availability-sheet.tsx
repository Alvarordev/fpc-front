import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { splitIntoHourSlots } from "@/lib/calendar-helpers";
import {
  useCreateBulkSlots,
  useCreateRecurringSlots,
  type BulkSlotPayload,
} from "../_hooks/use-disponibilidad";
import { recurringBlockError, recurringRequest } from "../_lib/recurring-request";
import { SlotPreviewList } from "./slot-preview-list";
import { compareDateValues, toLocalDateKey } from "@/lib/local-date";
import { WEEKDAYS } from "../_lib/weekdays";


const singleSchema = z
  .object({
    date: z
      .string()
      .min(1, "Requerido")
      .refine((v) => v >= toLocalDateKey(), "La fecha debe ser hoy o futura"),
    startTime: z.string().min(1, "Requerido"),
    endTime: z.string().min(1, "Requerido"),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: "La hora de fin debe ser posterior al inicio",
    path: ["endTime"],
  });

type SingleForm = z.infer<typeof singleSchema>;

const recurringSchema = z
  .object({
    startTime: z.string().min(1, "Requerido"),
    endTime: z.string().min(1, "Requerido"),
    weeks: z
      .string()
      .min(1, "Requerido")
      .refine(
        (v) => Number.isInteger(Number(v)) && Number(v) >= 1,
        "Indica al menos 1 semana",
      ),
  })
  .superRefine((d, context) => {
    const error = recurringBlockError(d.startTime, d.endTime);
    if (error) context.addIssue({ code: "custom", message: error, path: ["endTime"] });
  });

type RecurringForm = z.infer<typeof recurringSchema>;


function computeRecurringSlots(
  weekdays: number[],
  startTime: string,
  endTime: string,
  weeks: number,
): BulkSlotPayload[] {
  const hourSlots = splitIntoHourSlots(startTime, endTime);
  const result: BulkSlotPayload[] = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  for (const day of weekdays) {
    for (let w = 0; w < weeks; w++) {
      const date = new Date(now);
      const currentDay = date.getDay();
      const diff = (day - currentDay + 7) % 7;
      date.setDate(date.getDate() + diff + w * 7);
      date.setHours(0, 0, 0, 0);

      if (date < now) continue;
      const dateStr = toLocalDateKey(date);
      if (dateStr >= toLocalDateKey()) {
        for (const slot of hourSlots) {
          result.push({
            date: dateStr,
            startTime: slot.startTime,
            endTime: slot.endTime,
          });
        }
      }
    }
  }

  return result.sort((a, b) => compareDateValues(a.date, b.date));
}


interface SheetFormProps {
  volunteerId: string;
  defaultDate?: string;
  selectedWeekday?: number;
  onClose: () => void;
}

function SheetForm({
  volunteerId,
  defaultDate,
  selectedWeekday,
  onClose,
}: SheetFormProps) {
  const [tab, setTab] = useState("individual");
  const [selectedDays, setSelectedDays] = useState<number[]>(
    typeof selectedWeekday === "number" ? [selectedWeekday] : [],
  );
  const createBulk = useCreateBulkSlots(volunteerId);
  const createRecurring = useCreateRecurringSlots(volunteerId);

  const singleForm = useForm<SingleForm>({
    resolver: zodResolver(singleSchema),
    defaultValues: {
      date: defaultDate ?? "",
      startTime: "",
      endTime: "",
    },
  });

  const recurringForm = useForm<RecurringForm>({
    resolver: zodResolver(recurringSchema),
    defaultValues: { startTime: "", endTime: "", weeks: "4" },
  });

  const recurringValues = recurringForm.watch();
  const previewSlots =
    selectedDays.length > 0 &&
    recurringValues.startTime &&
    recurringValues.endTime &&
    recurringBlockError(recurringValues.startTime, recurringValues.endTime) === null &&
    Number.isInteger(Number(recurringValues.weeks)) &&
    Number(recurringValues.weeks) >= 1
      ? computeRecurringSlots(
          selectedDays,
          recurringValues.startTime,
          recurringValues.endTime,
          Number(recurringValues.weeks),
        )
      : [];

  function toggleDay(value: number) {
    setSelectedDays((prev) =>
      prev.includes(value)
        ? prev.filter((d) => d !== value)
        : [...prev, value],
    );
  }

  function onSingleSubmit(values: SingleForm) {
    const slots = splitIntoHourSlots(values.startTime, values.endTime).map(
      (slot) => ({ date: values.date, ...slot }),
    );
    if (slots.length === 0) return;
    createBulk.mutate(slots, { onSuccess: onClose });
  }

  function onRecurringSubmit(values: RecurringForm) {
    if (previewSlots.length === 0) return;
    createRecurring.mutate(
      recurringRequest(selectedDays, values.startTime, values.endTime, Number(values.weeks)),
      { onSuccess: onClose },
    );
  }

  return (
    <div className="px-5 pb-5">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full">
          <TabsTrigger value="individual" className="flex-1">
            Fecha individual
          </TabsTrigger>
          <TabsTrigger value="recurrente" className="flex-1">
            Recurrente
          </TabsTrigger>
        </TabsList>

        <TabsContent value="individual" className="mt-5 space-y-4">
          <div className="space-y-2">
            <Label className="text-xs">Fecha</Label>
            <Input
              type="date"
              min={toLocalDateKey()}
              {...singleForm.register("date")}
              className="h-9 text-sm"
            />
            {singleForm.formState.errors.date && (
              <p className="text-xs text-destructive">
                {singleForm.formState.errors.date.message}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-xs">Hora inicio</Label>
              <Input
                type="time"
                {...singleForm.register("startTime")}
                className="h-9 text-sm"
              />
              {singleForm.formState.errors.startTime && (
                <p className="text-xs text-destructive">
                  {singleForm.formState.errors.startTime.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Hora fin</Label>
              <Input
                type="time"
                {...singleForm.register("endTime")}
                className="h-9 text-sm"
              />
              {singleForm.formState.errors.endTime && (
                <p className="text-xs text-destructive">
                  {singleForm.formState.errors.endTime.message}
                </p>
              )}
            </div>
          </div>

          {singleForm.watch("startTime") &&
            singleForm.watch("endTime") &&
            singleForm.watch("endTime") >
              singleForm.watch("startTime") && (
              <p className="text-xs text-muted-foreground">
                {splitIntoHourSlots(
                  singleForm.watch("startTime"),
                  singleForm.watch("endTime"),
                ).length}{" "}
                horario(s) de 1 hora. Si alguno se cruza con otro, no se guarda ninguno.
              </p>
            )}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1"
              onClick={singleForm.handleSubmit(onSingleSubmit)}
              disabled={createBulk.isPending}
            >
              {createBulk.isPending ? "Guardando..." : "Guardar"}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="recurrente" className="mt-5 space-y-4">
          <div className="space-y-2">
            <Label className="text-xs">Días de la semana</Label>
            <div className="flex gap-1.5">
              {WEEKDAYS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  title={d.title}
                  onClick={() => toggleDay(d.value)}
                  className={cn(
                    "flex size-9 items-center justify-center rounded-full text-xs font-semibold border transition-colors",
                    selectedDays.includes(d.value)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
            {selectedDays.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Selecciona al menos un día.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-xs">Hora inicio</Label>
              <Input
                type="time"
                {...recurringForm.register("startTime")}
                className="h-9 text-sm"
              />
              {recurringForm.formState.errors.startTime && (
                <p className="text-xs text-destructive">
                  {recurringForm.formState.errors.startTime.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Hora fin</Label>
              <Input
                type="time"
                {...recurringForm.register("endTime")}
                className="h-9 text-sm"
              />
              {(recurringForm.formState.errors.endTime?.message ?? recurringBlockError(recurringValues.startTime, recurringValues.endTime)) && (
                <p className="text-xs text-destructive">
                  {recurringForm.formState.errors.endTime?.message ?? recurringBlockError(recurringValues.startTime, recurringValues.endTime)}
                </p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Número de semanas</Label>
            <Select
              items={[1, 2, 3, 4, 5, 6, 7, 8].map((weeks) => ({
                value: String(weeks),
                label: `${weeks} ${weeks === 1 ? "semana" : "semanas"}`,
              }))}
              value={recurringForm.watch("weeks")}
              onValueChange={(v) =>
                recurringForm.setValue("weeks", v ?? "4")
              }
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Semanas" />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} {n === 1 ? "semana" : "semanas"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {recurringForm.formState.errors.weeks && (
              <p className="text-xs text-destructive">
                {recurringForm.formState.errors.weeks.message}
              </p>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Se crea una serie que puedes quitar entera desde "Recurrencias". Los horarios que ya tengas se omiten.
          </p>

          {previewSlots.length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs">
                Vista previa — {previewSlots.length} slot
                {previewSlots.length !== 1 ? "s" : ""} de 1 hora
              </Label>
              <SlotPreviewList slots={previewSlots} />
            </div>
          )}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1"
              onClick={recurringForm.handleSubmit(
                onRecurringSubmit,
              )}
              disabled={
                createRecurring.isPending ||
                previewSlots.length === 0 ||
                selectedDays.length === 0
              }
            >
              {createRecurring.isPending
                ? "Guardando..."
                : previewSlots.length === 0
                  ? "Selecciona días y horario"
                  : `Crear ${previewSlots.length} horario${previewSlots.length !== 1 ? "s" : ""}`}
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}


interface AddAvailabilitySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  volunteerId: string;
  defaultDate?: string;
  selectedWeekday?: number;
}

export function AddAvailabilitySheet({
  open,
  onOpenChange,
  volunteerId,
  defaultDate,
  selectedWeekday,
}: AddAvailabilitySheetProps) {
  const isMobile = useIsMobile();

  function handleClose() {
    onOpenChange(false);
  }

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={handleClose}>
        <SheetContent
          side="bottom"
          className="max-h-[90vh] rounded-t-xl"
        >
          <SheetHeader className="border-border/60 border-b px-5 pt-5 pb-4">
            <SheetTitle>Agregar disponibilidad</SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto">
            <SheetForm
              key={`${open ? "open" : "closed"}-${defaultDate ?? "none"}-${selectedWeekday ?? "none"}`}
              volunteerId={volunteerId}
              defaultDate={defaultDate}
              selectedWeekday={selectedWeekday}
              onClose={handleClose}
            />
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-[360px] max-w-[calc(100vw-2rem)] p-0">
        <DialogHeader className="px-5 pt-5 pb-4">
          <DialogTitle>Agregar disponibilidad</DialogTitle>
        </DialogHeader>
        <SheetForm
          key={`${open ? "open" : "closed"}-${defaultDate ?? "none"}-${selectedWeekday ?? "none"}`}
          volunteerId={volunteerId}
          defaultDate={defaultDate}
          selectedWeekday={selectedWeekday}
          onClose={handleClose}
        />
      </DialogContent>
    </Dialog>
  );
}
