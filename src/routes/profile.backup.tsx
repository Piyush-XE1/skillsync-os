import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { BackupSection } from "@/components/profile/BackupSection";

export const Route = createFileRoute("/profile/backup")({
  component: BackupPage,
});

function BackupPage() {
  const navigate = useNavigate();

  return (
    <AppShell>
      <PageHeader
        title="Backup & Restore"
        subtitle="Keep a portable copy on your device or sync one privately to Google Drive."
        eyebrow={
          <button
            type="button"
            onClick={() => navigate({ to: "/profile" })}
            className="page-back-link"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Profile
          </button>
        }
      />

      <BackupSection />
    </AppShell>
  );
}
