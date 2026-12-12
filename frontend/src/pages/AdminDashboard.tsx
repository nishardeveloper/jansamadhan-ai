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
  const [details, setDetails] = useState<api.AdminGrievanceDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [evidenceUrl, setEvidenceUrl] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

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

  useEffect(() => {
    let active = true;
    if (details?.evidence.image_path && !evidenceUrl && !evidenceError) {
      api.adminGetGrievanceEvidence(g.id).then(url => {
        if (active) setEvidenceUrl(url);
        else URL.revokeObjectURL(url);
      }).catch(err => { if (active) setEvidenceError(err instanceof Error ? err.message : "Photo could not be loaded."); });
    }
    return () => { active = false; };
  }, [details, g.id, evidenceUrl, evidenceError]);

  useEffect(() => () => { if (evidenceUrl) URL.revokeObjectURL(evidenceUrl); }, [evidenceUrl]);

  async function toggleDetails() {
    const next = !expanded;
    setExpanded(next);
    if (next && !details) {
      setDetailsLoading(true);
      try { setDetails(await api.adminGetGrievanceDetails(g.id)); }
      catch { setRowError("Could not load private complainant details."); }
      finally { setDetailsLoading(false); }
    }
  }

  return (
    <Card className="p-4">
      <button className="flex w-full items-center justify-between gap-4 text-left" onClick={toggleDetails}>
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
        <div className="mt-4 space-y-3 border-t border-slate-700 pt-4">
          <p className="text-sm text-ink/80">{g.description}</p>
          {detailsLoading && <p className="text-sm text-slatewick">Loading secure complainant details…</p>}
          {details && (
            <section className="grid gap-3 rounded-xl border border-slate-700 bg-slate-900/60 p-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs uppercase tracking-wide text-slatewick">Complainant</p><p className="mt-1 font-semibold text-ink">{details.complainant.full_name}</p><p className="text-slatewick">{details.complainant.email}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-slatewick">Contact phone</p><p className="mt-1 font-semibold text-ink">{details.complainant.phone || "Not available"}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-slatewick">Submission IP</p><p className="mt-1 font-mono text-ink">{details.submission_ip || "Not recorded"}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-slatewick">Submitted</p><p className="mt-1 text-ink">{new Date(details.created_at).toLocaleString()}</p></div>
              <div className="sm:col-span-2"><p className="text-xs uppercase tracking-wide text-slatewick">Location · consent {details.location.consent_given ? "given" : "not given"}</p><p className="mt-1 text-ink">{details.location.address_text || details.location.area_name || "No address supplied"}</p><p className="text-xs text-slatewick">{details.location.latitude != null && details.location.longitude != null ? details.location.latitude + ", " + details.location.longitude : "GPS coordinates not shared"}</p>{details.location.map_url && <a className="mt-1 inline-block text-emerald-400 underline" href={details.location.map_url} target="_blank" rel="noreferrer">Open map</a>}</div>
              {details.evidence.image_path && <div className="sm:col-span-2"><p className="mb-2 text-xs uppercase tracking-wide text-slatewick">Photo evidence</p>{evidenceUrl ? <a href={evidenceUrl} target="_blank" rel="noreferrer"><img src={evidenceUrl} alt="Complaint evidence" className="max-h-80 max-w-full rounded-lg border border-slate-700 object-contain" /></a> : <p className="text-xs text-slatewick">{evidenceError || "Loading complaint photo…"}</p>}</div>}
              <div className="sm:col-span-2"><p className="mb-2 text-xs uppercase tracking-wide text-slatewick">Insights</p><p className="text-ink">Priority: {details.insights.priority} · Category source: {details.insights.category_source} · Possible duplicate: {details.insights.possible_duplicate ? "Yes" : "No"}</p></div>
              <div className="sm:col-span-2"><p className="mb-2 text-xs uppercase tracking-wide text-slatewick">Complaint timeline</p><div className="space-y-2">{details.timeline.map((h, i) => <div key={i} className="border-l-2 border-emerald-500 pl-3"><p className="text-ink">{h.old_status ? h.old_status + " → " : ""}{h.new_status.replace("_", " ")}</p><p className="text-xs text-slatewick">{new Date(h.created_at).toLocaleString()} {h.note ? "· " + h.note : ""}</p></div>)}</div></div>
            </section>
          )}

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
