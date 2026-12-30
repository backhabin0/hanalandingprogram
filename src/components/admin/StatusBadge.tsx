import { cn } from "@/lib/utils";
import type { ConsultationStatus, LandingPageStatus } from "@/types/landing";
import { CONSULTATION_STATUS_LABEL } from "@/lib/consultation-requests";

const PAGE_STATUS_LABEL: Record<LandingPageStatus, string> = {
  public: "공개",
  private: "비공개",
};

const PAGE_STATUS_TONE: Record<LandingPageStatus, string> = {
  public: "text-emerald-700",
  private: "text-amber-700",
};

const CONSULTATION_STATUS_TONE: Record<ConsultationStatus, string> = {
  new: "text-blue-700",
  contacted: "text-amber-700",
  completed: "text-slate-600",
  cancelled: "text-rose-600",
};

function StatusText({ label, className }: { label: string; className: string }) {
  return (
    <span className={cn("text-sm font-medium", className)}>{label}</span>
  );
}

export function PageStatusBadge({ status }: { status: LandingPageStatus }) {
  return <StatusText label={PAGE_STATUS_LABEL[status]} className={PAGE_STATUS_TONE[status]} />;
}

export function ConsultationStatusBadge({ status }: { status: ConsultationStatus }) {
  return (
    <StatusText label={CONSULTATION_STATUS_LABEL[status]} className={CONSULTATION_STATUS_TONE[status]} />
  );
}
