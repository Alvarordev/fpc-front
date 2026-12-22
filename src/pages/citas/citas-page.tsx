import { useState } from "react"
import { AddButton } from "@/components/ds/button"
import { FilterToggles } from "@/components/ds/filter-toggles"
import { InlineAlert } from "@/components/ds/inline-alert"
import { SlidingTabs } from "@/components/ds/sliding-tabs"
import type { MedicalAppointment } from "@/api/medical-appointments"
import { useMedicalAppointments } from "./_hooks/use-medical-appointments"
import { CreateAppointmentDialog } from "./_components/create-appointment-dialog"
import { EditAppointmentDialog } from "./_components/edit-appointment-dialog"
import { AppointmentCalendar } from "./_components/appointment-calendar"
import { AppointmentTable } from "./_components/appointment-table"

type ViewMode = "calendar" | "table"
type KpiFilter = "ALL" | "REFERRAL_YES" | "REFERRAL_NO"

export default function CitasPage() {
  const [viewMode, setViewMode] = useState<ViewMode>("calendar")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingAppt, setEditingAppt] = useState<MedicalAppointment | null>(null)
  const [activeKpiFilter, setActiveKpiFilter] = useState<KpiFilter>("ALL")

  const { data: appointments = [], isLoading, error } = useMedicalAppointments()

  const withReferralCount = appointments.filter((a) => a.hasReferralSheet === true).length
  const withoutReferralCount = appointments.filter((a) => !a.hasReferralSheet).length

  const filteredAppointments = appointments.filter((appt) => {
    if (activeKpiFilter === "REFERRAL_YES") return appt.hasReferralSheet === true
    if (activeKpiFilter === "REFERRAL_NO") return !appt.hasReferralSheet
    return true
  })

  return (
    <div className="font-ds space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Citas médicas</h1>
          <p className="mt-0.5 text-[13px] text-zinc-500">
            {filteredAppointments.length === appointments.length
              ? `${appointments.length} citas de 30 minutos`
              : `${filteredAppointments.length} de ${appointments.length} citas`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SlidingTabs
            label="Vista de citas"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { id: "calendar", label: "Calendario" },
              { id: "table", label: "Tabla" },
            ]}
          />
          <AddButton onClick={() => setIsCreateOpen(true)}>Agendar cita</AddButton>
        </div>
      </header>

      <FilterToggles
        value={activeKpiFilter}
        onChange={setActiveKpiFilter}
        options={[
          { id: "ALL", label: "Todas", count: appointments.length },
          { id: "REFERRAL_YES", label: "Con hoja de referencia", count: withReferralCount },
          { id: "REFERRAL_NO", label: "Sin hoja de referencia", count: withoutReferralCount },
        ]}
      />

      {error ? (
        <InlineAlert>No se pudieron cargar las citas médicas. Revisa la conexión e inténtalo de nuevo.</InlineAlert>
      ) : viewMode === "calendar" ? (
        <AppointmentCalendar appointments={filteredAppointments} isLoading={isLoading} onEditAppointment={setEditingAppt} />
      ) : (
        <AppointmentTable
          appointments={filteredAppointments}
          isLoading={isLoading}
          onEditAppointment={setEditingAppt}
          onCreateAppointment={() => setIsCreateOpen(true)}
        />
      )}

      <CreateAppointmentDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />

      {editingAppt && (
        <EditAppointmentDialog
          key={editingAppt.id}
          appointment={editingAppt}
          open
          onOpenChange={(open) => {
            if (!open) setEditingAppt(null)
          }}
        />
      )}
    </div>
  )
}
