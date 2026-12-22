import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "./_components/login-form";

export function LoginPage() {
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}
