import { Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth-store";
import type { UserRole } from "@/types";

interface RoleGuardProps {
  allowedRoles: UserRole[];
  redirectTo?: string;
  children: React.ReactNode;
}

export function RoleGuard({
  allowedRoles,
  redirectTo,
  children,
}: RoleGuardProps) {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const fallback = user.role === "VOLUNTEER" ? "/agenda" : "/";
    return <Navigate to={redirectTo ?? fallback} replace />;
  }

  return <>{children}</>;
}
