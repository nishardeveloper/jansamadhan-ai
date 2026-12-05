import { useEffect, useState } from "react";
import * as api from "../api/endpoints";
import type { Grievance, GrievanceCategory, GrievancePriority, GrievanceStatus, User } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { Button, Card, EmptyState, ErrorState, Spinner, TextField } from "../components/ui";
import { ApiError } from "../api/client";

const STATUS_OPTIONS: GrievanceStatus[] = ["submitted", "assigned", "in_progress", "resolved", "rejected", "reopened"];
const CATEGORY_OPTIONS: GrievanceCategory[] = ["garbage", "pothole", "drainage", "water_supply", "streetlight", "electricity", "sanitation", "other"];
const PRIORITY_OPTIONS: GrievancePriority[] = ["low", "medium", "high", "critical"];

const NEXT_ALLOWED: Record<GrievanceStatus, GrievanceStatus[]> = {
  submitted: ["assigned", "rejected"],
  assigned: ["in_progress", "rejected"],
  in_progress: ["resolved", "rejected"],
  resolved: ["reopened"],
  rejected: ["reopened"],
  reopened: ["assigned", "in_progress"],
};

function Row({ g, admins, onChanged }: { g: Grievance; admins: User[]; onChanged: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setRowError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setRowError(err instanceof ApiError ? String(err.detail) : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-4">
      <button className="flex w-full items-center justify-between gap-4 text-left" onClick={() => setExpanded((v) => !v)}>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-slatewick">{g.complaint_id}</span>
            <StatusBadge status={g.status} />
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slatewick">{g.priority}</span>
          </div>
          <h3 className="mt-1 font-medium text-ink">{g.title}</h3>
          <p className="text-xs text-slatewick">{g.category.replace("_", " ")} {g.area_name ? `· ${g.area_name}` : ""}</p>
        </div>
        <span className="text-slatewick">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <p className="text-sm text-ink/80">{g.description}</p>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slatewick">Move to:</span>
            {NEXT_ALLOWED[g.status].map((next) => (
              <Button key={next} variant="ghost" disabled={busy}
                      onClick={() => run(() => api.adminUpdateStatus(g.id, next))}
                      className="!px-2 !py-1 text-xs">
                {next.replace("_", " ")}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slatewick">Priority:</span>
            {PRIORITY_OPTIONS.map((p) => (
              <button key={p} disabled={busy} onClick={() => run(() => api.adminUpdatePriority(g.id, p))}
                      className={`rounded-full px-2.5 py-0.5 text-xs ${p === g.priority ? "bg-ink text-white" : "bg-slate-100 text-slatewick"}`}>
                {p}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slatewick">Assign to:</span>
            <select disabled={busy} defaultValue="" onChange={(e) => e.target.value && run(() => api.adminAssign(g.id, e.target.value))}
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs">
              <option value="" disabled>Choose admin…</option>
              {admins.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
            </select>
          </div>

          {rowError && <p className="text-xs text-brick">{rowError}</p>}
        </div>
      )}
    </Card>
  );
}

export function AdminDashboard() {
  const [items, setItems] = useState<Grievance[]>([]);
  const [admins, setAdmins] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<GrievanceStatus | "">("");
  const [category, setCategory] = useState<GrievanceCategory | "">("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [grievancesResp, adminsResp] = await Promise.all([
        api.adminListGrievances({ status: status || undefined, category: category || undefined, search: search || undefined, page_size: 50 }),
        api.adminListAdmins(),
      ]);
      setItems(grievancesResp.items);
      setTotal(grievancesResp.total);
      setAdmins(adminsResp);
    } catch {
      setError("Couldn't load the admin dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [status, category]);

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold text-ink">Admin dashboard</h1>
      <p className="mt-1 text-sm text-slatewick">{total} total complaints</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <TextField placeholder="Search complaints…" value={search} onChange={(e) => setSearch(e.target.value)}
                   onKeyDown={(e) => e.key === "Enter" && load()} className="max-w-xs" />
        <select value={status} onChange={(e) => setStatus(e.target.value as GrievanceStatus | "")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value as GrievanceCategory | "")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All categories</option>
          {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}
        </select>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : items.length === 0 ? (
          <EmptyState title="No complaints match these filters" />
        ) : (
          items.map((g) => <Row key={g.id} g={g} admins={admins} onChanged={load} />)
        )}
      </div>
    </div>
  );
}
