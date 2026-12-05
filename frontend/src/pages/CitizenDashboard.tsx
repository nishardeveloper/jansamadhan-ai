import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as api from "../api/endpoints";
import type { Grievance, GrievanceCategory, GrievanceStatus } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { Button, Card, EmptyState, ErrorState, Spinner, TextField } from "../components/ui";

const STATUS_OPTIONS: GrievanceStatus[] = ["submitted", "assigned", "in_progress", "resolved", "rejected", "reopened"];
const CATEGORY_OPTIONS: GrievanceCategory[] = ["garbage", "pothole", "drainage", "water_supply", "streetlight", "electricity", "sanitation", "other"];

export function CitizenDashboard() {
  const [items, setItems] = useState<Grievance[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<GrievanceStatus | "">("");
  const [category, setCategory] = useState<GrievanceCategory | "">("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const resp = await api.listMyGrievances({
        status: status || undefined, category: category || undefined, search: search || undefined, page, page_size: 10,
      });
      setItems(resp.items);
      setTotal(resp.total);
    } catch {
      setError("Couldn't load your complaints right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, category, page]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold text-ink">My complaints</h1>
        <Link to="/submit"><Button>Report a new issue</Button></Link>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <TextField
          placeholder="Search your complaints…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); load(); } }}
          className="max-w-xs"
        />
        <select value={status} onChange={(e) => { setStatus(e.target.value as GrievanceStatus | ""); setPage(1); }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <select value={category} onChange={(e) => { setCategory(e.target.value as GrievanceCategory | ""); setPage(1); }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All categories</option>
          {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}
        </select>
      </div>

      <div className="mt-6">
        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No complaints yet"
            description="Once you report an issue, you'll be able to track its status here."
            action={<Link to="/submit"><Button>Report your first issue</Button></Link>}
          />
        ) : (
          <div className="space-y-3">
            {items.map((g) => (
              <Link to={`/grievances/${g.id}`} key={g.id}>
                <Card className="flex items-center justify-between gap-4 p-4 transition hover:border-ink/30">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slatewick">{g.complaint_id}</span>
                      <StatusBadge status={g.status} />
                    </div>
                    <h3 className="mt-1 font-medium text-ink">{g.title}</h3>
                    <p className="text-xs text-slatewick">
                      {g.category.replace("_", " ")} · {new Date(g.created_at).toLocaleDateString()}
                      {g.area_name ? ` · ${g.area_name}` : ""}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>

      {total > 10 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="ghost" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span className="text-sm text-slatewick">Page {page} of {Math.ceil(total / 10)}</span>
          <Button variant="ghost" disabled={page >= Math.ceil(total / 10)} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
