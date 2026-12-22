import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export function BackToLogin() {
  return (
    <Link
      to="/login"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
    >
      <ArrowLeft className="size-4" />
      Volver a iniciar sesión
    </Link>
  );
}
