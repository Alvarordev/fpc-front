import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Clock,
  ClipboardList,
  UserCheck,
  TriangleAlert,
  Building2,
  Headset,
  ShieldUser,
  Calendar,
  UserRound,
  GraduationCap,
  Archive,
  BookMarked,
  MessageSquareWarning,
  Library,
} from "lucide-react"
import type { NavGroup } from "@/types/navigation"
import type { UserRole } from "@/types"

export const navConfig: Record<UserRole, NavGroup[]> = {
  AGENT: [
    {
      label: "Gestión",
      items: [
        { title: "Mi agenda", url: "/", icon: LayoutDashboard },
        { title: "Pacientes", url: "/pacientes", icon: Users },
        { title: "Prospectos", url: "/prospectos", icon: UserRound },
        { title: "Voluntarios", url: "/voluntarios", icon: UserCheck },
      ],
    },
    {
      label: "Seguimiento",
      items: [
        { title: "Alertas", url: "/alertas", icon: TriangleAlert },
        { title: "Incidencias de pacientes", url: "/incidencias-pacientes", icon: ClipboardList },
        { title: "Citas Médicas", url: "/citas", icon: Calendar },
        {
          title: "Charlas de prevención",
          url: "/charlas",
          icon: GraduationCap,
        },
        { title: "Hospitales", url: "/hospitales", icon: Building2 },
        { title: "Catálogos", url: "/catalogos", icon: BookMarked },
        { title: "Mis tickets", url: "/tickets", icon: MessageSquareWarning },
      ],
    },
  ],
  VOLUNTEER: [
    {
      label: "Gestión",
      items: [
        { title: "Mi Agenda", url: "/agenda", icon: CalendarDays },
        { title: "Mis Pacientes", url: "/pacientes", icon: Users },
        { title: "Disponibilidad", url: "/disponibilidad", icon: Clock },
        { title: "Equipo SEPA", url: "/equipo-sepa", icon: Building2 },
      ],
    },
  ],
  ADMIN: [
    {
      label: "Gestión",
      items: [
        { title: "Dashboard", url: "/", icon: LayoutDashboard },
        { title: "Pacientes", url: "/pacientes", icon: Users },
        { title: "Prospectos", url: "/prospectos", icon: UserRound },
        { title: "Voluntarios", url: "/voluntarios", icon: UserCheck },
        { title: "Usuarios", url: "/usuarios", icon: ShieldUser },
        { title: "Carga histórica", url: "/carga-historica", icon: Archive },
        { title: "Biblioteca", url: "/biblioteca", icon: Library },
      ],
    },
    {
      label: "Operaciones",
      items: [
        { title: "Call center", url: "/callcenter", icon: Headset },
        { title: "Alertas", url: "/alertas", icon: TriangleAlert },
        { title: "Incidencias de pacientes", url: "/incidencias-pacientes", icon: ClipboardList },
        { title: "Citas Médicas", url: "/citas", icon: Calendar },
        {
          title: "Charlas de prevención",
          url: "/charlas",
          icon: GraduationCap,
        },
        { title: "Hospitales", url: "/hospitales", icon: Building2 },
        { title: "Catálogos", url: "/catalogos", icon: BookMarked },
        { title: "Tickets", url: "/tickets", icon: MessageSquareWarning },
      ],
    },
  ],
  FOUNDATION: [
    {
      label: "Gestión",
      items: [
        { title: "Dashboard", url: "/", icon: LayoutDashboard },
        { title: "Biblioteca", url: "/biblioteca", icon: Library },
        { title: "Pacientes", url: "/pacientes", icon: Users },
        { title: "Prospectos", url: "/prospectos", icon: UserRound },
        { title: "Voluntarios", url: "/voluntarios", icon: UserCheck },
        { title: "Alertas", url: "/alertas", icon: TriangleAlert },
        { title: "Incidencias de pacientes", url: "/incidencias-pacientes", icon: ClipboardList },
        { title: "Call center", url: "/callcenter", icon: Headset },
        { title: "Catálogos", url: "/catalogos", icon: BookMarked },
        { title: "Hospitales", url: "/hospitales", icon: Building2 },
        {
          title: "Charlas de prevención",
          url: "/charlas",
          icon: GraduationCap,
        },
        { title: "Mis tickets", url: "/tickets", icon: MessageSquareWarning },
      ],
    },
  ],
}

export const pathTitles: Record<string, string> = {
  "/pacientes": "Pacientes",
  "/prospectos": "Prospectos",
  "/enrolamiento": "Enrolamiento",
  "/carga-historica": "Carga histórica",
  "/agenda": "Mi Agenda",
  "/disponibilidad": "Disponibilidad",
  "/equipo-sepa": "Equipo SEPA",
  "/voluntarios": "Voluntarios",
  "/alertas": "Alertas",
  "/incidencias-pacientes": "Incidencias de pacientes",
  "/citas": "Citas Médicas",
  "/charlas": "Charlas de prevención",
  "/hospitales": "Hospitales",
  "/catalogos": "Catálogos",
  "/usuarios": "Usuarios",
  "/callcenter": "Call center",
  "/tickets": "Tickets",
  "/biblioteca": "Biblioteca del programa",
}

export function menuTitleFor(role: UserRole | undefined, url: string): string | undefined {
  if (!role) return undefined
  return navConfig[role].flatMap((group) => group.items).find((item) => item.url === url)?.title
}

export function pageTitle(pathname: string, role: UserRole | undefined): string {
  const base = "/" + (pathname.split("/").filter(Boolean)[0] ?? "")
  return menuTitleFor(role, base) ?? (base === "/" ? "" : (pathTitles[base] ?? ""))
}
