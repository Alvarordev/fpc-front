import { createBrowserRouter } from "react-router-dom"
import { AuthGuard, GuestGuard } from "@/components/auth-guard"
import { RoleGuard } from "@/components/role-guard"
import { DashboardLayout } from "@/components/dashboard-layout"
import { LoginPage } from "@/pages/login/page"
import { ForgotPasswordPage } from "@/pages/recuperar-contrasena/page"
import { ResetPasswordPage } from "@/pages/restablecer-contrasena/page"
import { HomePage } from "@/pages/home/page"
import PatientsPage from "@/pages/pacientes/page"
import ProspectsPage from "@/pages/prospectos/page"
import PatientDetailPage from "@/pages/pacientes/[id]/page"
import FollowUpPage from "@/pages/pacientes/[id]/seguimientos/page"
import VolunteersPage from "@/pages/voluntarios/page"
import AgendaPage from "@/pages/agenda/page"
import DisponibilidadPage from "@/pages/disponibilidad/page"
import EquipoSepaPage from "@/pages/equipo-sepa/page"
import UsersPage from "@/pages/usuarios/page"
import HealthCentersPage from "@/pages/hospitales/page"
import CatalogsPage from "@/pages/catalogos/page"
import AlertsPage from "@/pages/alertas/page"
import PatientIncidentsPage from "@/pages/incidencias-pacientes/page"
import AppointmentsPage from "@/pages/citas/page"
import EnrolamientoPage from "@/pages/enrolamiento/page"
import CallcenterPage from "@/pages/callcenter/page"
import CharlasPage from "@/pages/charlas/page"
import HistoricalRecordsPage from "@/pages/carga-historica/page"
import HistoricalEnrollmentPage from "@/pages/carga-historica/new/page"
import TicketsPage from "@/pages/tickets/page"
import { NotFoundPage } from "@/pages/no-encontrada/page"
import HistoricalPatientPage from "@/pages/carga-historica/pacientes/[id]/page"

export const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <GuestGuard>
        <LoginPage />
      </GuestGuard>
    ),
  },
  {
    path: "/recuperar-contrasena",
    element: (
      <GuestGuard>
        <ForgotPasswordPage />
      </GuestGuard>
    ),
  },
  {
    path: "/restablecer-contrasena",
    element: <ResetPasswordPage />,
  },
  {
    path: "/",
    element: (
      <AuthGuard>
        <DashboardLayout />
      </AuthGuard>
    ),
    children: [
      { index: true, element: <HomePage /> },
      {
        path: "biblioteca",
        lazy: async () => {
          const { default: LibraryPage } =
            await import("@/pages/biblioteca/page")
          return {
            Component: () => (
              <RoleGuard area="biblioteca">
                <LibraryPage />
              </RoleGuard>
            ),
          }
        },
      },
      {
        path: "agenda",
        element: (
          <RoleGuard area="agenda">
            <AgendaPage />
          </RoleGuard>
        ),
      },
      {
        path: "disponibilidad",
        element: (
          <RoleGuard area="disponibilidad">
            <DisponibilidadPage />
          </RoleGuard>
        ),
      },
      {
        path: "equipo-sepa",
        element: (
          <RoleGuard area="equipoSepa">
            <EquipoSepaPage />
          </RoleGuard>
        ),
      },
      { path: "pacientes", element: <PatientsPage /> },
      {
        path: "prospectos/:id?",
        element: (
          <RoleGuard area="prospectos">
            <ProspectsPage />
          </RoleGuard>
        ),
      },
      { path: "pacientes/:id", element: <PatientDetailPage /> },
      {
        path: "pacientes/:id/seguimientos/:followUpId",
        element: <FollowUpPage />,
      },
      {
        path: "voluntarios",
        element: (
          <RoleGuard area="voluntarios">
            <VolunteersPage />
          </RoleGuard>
        ),
      },
      {
        path: "usuarios",
        element: (
          <RoleGuard area="usuarios">
            <UsersPage />
          </RoleGuard>
        ),
      },
      {
        path: "callcenter",
        element: (
          <RoleGuard area="callcenter">
            <CallcenterPage />
          </RoleGuard>
        ),
      },
      {
        path: "hospitales",
        element: (
          <RoleGuard area="hospitales">
            <HealthCentersPage />
          </RoleGuard>
        ),
      },
      {
        path: "tickets",
        element: (
          <RoleGuard area="tickets">
            <TicketsPage />
          </RoleGuard>
        ),
      },
      {
        path: "catalogos",
        element: (
          <RoleGuard area="catalogos">
            <CatalogsPage />
          </RoleGuard>
        ),
      },
      {
        path: "alertas",
        element: (
          <RoleGuard area="alertas">
            <AlertsPage />
          </RoleGuard>
        ),
      },
      {
        path: "incidencias-pacientes",
        element: (
          <RoleGuard area="incidenciasPacientes">
            <PatientIncidentsPage />
          </RoleGuard>
        ),
      },
      {
        path: "citas",
        element: (
          <RoleGuard area="citas">
            <AppointmentsPage />
          </RoleGuard>
        ),
      },
      {
        path: "charlas",
        element: (
          <RoleGuard area="charlas">
            <CharlasPage />
          </RoleGuard>
        ),
      },
      {
        path: "enrolamiento",
        element: (
          <RoleGuard area="enrolamiento">
            <EnrolamientoPage />
          </RoleGuard>
        ),
      },
      {
        path: "carga-historica",
        element: (
          <RoleGuard area="cargaHistorica">
            <HistoricalRecordsPage />
          </RoleGuard>
        ),
      },
      {
        path: "carga-historica/nuevo",
        element: (
          <RoleGuard area="cargaHistorica">
            <HistoricalEnrollmentPage />
          </RoleGuard>
        ),
      },
      {
        path: "carga-historica/pacientes/:id",
        element: (
          <RoleGuard area="cargaHistorica">
            <HistoricalPatientPage />
          </RoleGuard>
        ),
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
