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
import AppointmentsPage from "@/pages/citas/page"
import EnrolamientoPage from "@/pages/enrolamiento/page"
import CallcenterPage from "@/pages/callcenter/page"
import CharlasPage from "@/pages/charlas/page"
import HistoricalRecordsPage from "@/pages/carga-historica/page"
import HistoricalEnrollmentPage from "@/pages/carga-historica/new/page"
import TicketsPage from "@/pages/tickets/page"
import HistoricalPatientPage from "@/pages/carga-historica/pacientes/[id]/page"

// Laboratorio de diseño: solo en desarrollo, sin sesión ni roles.
const devRoutes = import.meta.env.DEV
  ? [
      {
        path: "/lab/paciente",
        lazy: async () => ({
          Component: (await import("@/pages/design-lab/page")).default,
        }),
      },
      {
        path: "/lab/seguimiento",
        lazy: async () => ({
          Component: (await import("@/pages/design-lab/seguimiento/page"))
            .default,
        }),
      },
    ]
  : []

export const router = createBrowserRouter([
  ...devRoutes,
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
    // Sin guard: el enlace del correo debe abrir aunque haya una sesión iniciada.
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
              <RoleGuard allowedRoles={["ADMIN", "FOUNDATION"]}>
                <LibraryPage />
              </RoleGuard>
            ),
          }
        },
      },
      {
        path: "agenda",
        element: (
          <RoleGuard allowedRoles={["VOLUNTEER"]}>
            <AgendaPage />
          </RoleGuard>
        ),
      },
      {
        path: "disponibilidad",
        element: (
          <RoleGuard allowedRoles={["VOLUNTEER"]}>
            <DisponibilidadPage />
          </RoleGuard>
        ),
      },
      {
        path: "equipo-sepa",
        element: (
          <RoleGuard allowedRoles={["VOLUNTEER"]}>
            <EquipoSepaPage />
          </RoleGuard>
        ),
      },
      { path: "pacientes", element: <PatientsPage /> },
      {
        path: "prospectos/:id?",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "AGENT", "FOUNDATION"]}>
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
          <RoleGuard allowedRoles={["ADMIN", "AGENT", "FOUNDATION"]}>
            <VolunteersPage />
          </RoleGuard>
        ),
      },
      {
        path: "usuarios",
        element: (
          <RoleGuard allowedRoles={["ADMIN"]}>
            <UsersPage />
          </RoleGuard>
        ),
      },
      {
        path: "callcenter",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "FOUNDATION"]}>
            <CallcenterPage />
          </RoleGuard>
        ),
      },
      {
        path: "hospitales",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "AGENT", "FOUNDATION"]}>
            <HealthCentersPage />
          </RoleGuard>
        ),
      },
      {
        path: "tickets",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "AGENT", "FOUNDATION"]}>
            <TicketsPage />
          </RoleGuard>
        ),
      },
      {
        path: "catalogos",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "FOUNDATION", "AGENT"]}>
            <CatalogsPage />
          </RoleGuard>
        ),
      },
      {
        path: "alertas",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "AGENT", "FOUNDATION"]}>
            <AlertsPage />
          </RoleGuard>
        ),
      },
      {
        path: "citas",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "AGENT"]}>
            <AppointmentsPage />
          </RoleGuard>
        ),
      },
      {
        path: "charlas",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "AGENT", "FOUNDATION"]}>
            <CharlasPage />
          </RoleGuard>
        ),
      },
      {
        path: "enrolamiento",
        element: (
          <RoleGuard allowedRoles={["ADMIN", "AGENT"]}>
            <EnrolamientoPage />
          </RoleGuard>
        ),
      },
      {
        path: "carga-historica",
        element: (
          <RoleGuard allowedRoles={["ADMIN"]}>
            <HistoricalRecordsPage />
          </RoleGuard>
        ),
      },
      {
        path: "carga-historica/nuevo",
        element: (
          <RoleGuard allowedRoles={["ADMIN"]}>
            <HistoricalEnrollmentPage />
          </RoleGuard>
        ),
      },
      {
        path: "carga-historica/pacientes/:id",
        element: (
          <RoleGuard allowedRoles={["ADMIN"]}>
            <HistoricalPatientPage />
          </RoleGuard>
        ),
      },
    ],
  },
])
