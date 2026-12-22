import { EnrollmentShell } from "./_components/enrollment-shell";
import { EnrollmentModeGate } from "./_components/discard-draft";

export default function EnrolamientoPage() {
  return (
    <EnrollmentModeGate mode="OPERATIONAL">
      <div className="-m-4 flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden md:-m-6">
        <EnrollmentShell />
      </div>
    </EnrollmentModeGate>
  );
}
