import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PieLabelRenderProps } from "recharts";
import * as api from "../api/endpoints";
import type { AnalyticsSummary } from "../types";
import { Card, ErrorState, Spinner } from "../components/ui";

const STATUS_COLORS: Record<string, string> = {
  submitted: "#6B7280", assigned: "#D98E2B", in_progress: "#2A6F97",
  resolved: "#2F7A4D", rejected: "#B23B3B", reopened: "#8B5CF6",
};

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slatewick">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold text-ink">{value}</p>
    </Card>
  );
}

export function AdminAnalytics() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setData(await api.analyticsSummary());
    } catch {
      setError("Couldn't load analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Analytics</h1>
        {data.is_demo_data_included && (
          <p className="mt-1 text-xs text-marigold">Includes demo/sample data seeded for this deployment.</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Total complaints" value={data.total_grievances} />
        <MetricCard label="Resolved" value={data.resolved} />
        <MetricCard label="Open" value={data.open} />
        <MetricCard label="Avg. resolution time" value={data.avg_resolution_hours != null ? `${data.avg_resolution_hours}h` : "—"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-display text-base font-semibold text-ink">By category</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.by_category}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#16233E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-base font-semibold text-ink">By status</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.by_status} dataKey="count" nameKey="status" outerRadius={90}
                  label={(props: PieLabelRenderProps) => {
                    const entry = props.payload as { status: string; count: number };
                    return `${entry.status}: ${entry.count}`;
                  }}
                >
                  {data.by_status.map((entry) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "#999"} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="font-display text-base font-semibold text-ink">By area</h2>
        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slatewick">
            <tr>
              <th className="py-2">Area</th>
              <th className="py-2">Total</th>
              <th className="py-2">Resolved</th>
              <th className="py-2">Open</th>
            </tr>
          </thead>
          <tbody>
            {data.by_area.map((a) => (
              <tr key={a.area_name} className="border-t border-slate-100">
                <td className="py-2 font-medium text-ink">{a.area_name}</td>
                <td className="py-2">{a.count}</td>
                <td className="py-2 text-banyan">{a.resolved}</td>
                <td className="py-2 text-marigold">{a.open}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
