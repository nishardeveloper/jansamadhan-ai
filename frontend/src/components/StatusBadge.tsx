import type { GrievanceStatus } from "../types";

const LABELS: Record<GrievanceStatus, string> = {
  submitted: "Submitted",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
  reopened: "Reopened",
};

const COLOR_CLASSES: Record<GrievanceStatus, string> = {
  submitted: "bg-slate-200 text-slate-700",
  assigned: "bg-amber-100 text-amber-800",
  in_progress: "bg-sky-100 text-sky-800",
  resolved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  reopened: "bg-violet-100 text-violet-800",
};

export function StatusBadge({ status }: { status: GrievanceStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${COLOR_CLASSES[status]}`}>
      {LABELS[status]}
    </span>
  );
}
