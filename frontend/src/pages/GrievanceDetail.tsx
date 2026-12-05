import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import * as api from "../api/endpoints";
import type { GrievanceDetail as GrievanceDetailType } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { Button, Card, ErrorState, Spinner } from "../components/ui";
import { GrievanceMapView } from "../components/LocationMap";

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <div className="flex gap-1" role={onChange ? "radiogroup" : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={`text-xl ${n <= value ? "text-marigold" : "text-slate-300"} ${onChange ? "cursor-pointer" : "cursor-default"}`}
        >★</button>
      ))}
    </div>
  );
}

export function GrievanceDetail() {
  const { id } = useParams<{ id: string }>();
  const [grievance, setGrievance] = useState<GrievanceDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  async function load() {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setGrievance(await api.getGrievance(id));
    } catch {
      setError("Couldn't load this complaint.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function handleFeedbackSubmit() {
    if (!id || rating === 0) return;
    setSubmittingFeedback(true);
    try {
      await api.submitFeedback(id, rating, comment || undefined);
      await load();
    } finally {
      setSubmittingFeedback(false);
    }
  }

  if (loading) return <Spinner />;
  if (error || !grievance) return <ErrorState message={error ?? "Complaint not found."} onRetry={load} />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-slatewick">{grievance.complaint_id}</span>
          <StatusBadge status={grievance.status} />
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slatewick">
            {grievance.priority} priority
          </span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink">{grievance.title}</h1>
        <p className="mt-2 whitespace-pre-wrap text-sm text-ink/90">{grievance.description}</p>
        <p className="mt-2 text-xs text-slatewick">
          Category: {grievance.category.replace("_", " ")}
          {grievance.category_confidence != null && ` · ${grievance.category_source} (${(grievance.category_confidence * 100).toFixed(0)}% confidence)`}
          {" · "}Language: {grievance.language_detected === "hi" ? "Hindi" : grievance.language_detected === "mixed" ? "Mixed" : "English"}
        </p>
      </div>

      {grievance.image_path && (
        <img src={api.uploadUrl(grievance.image_path)} alt="Photo submitted with this complaint" className="max-h-80 rounded-xl border border-slate-200 object-cover" />
      )}

      {grievance.latitude != null && grievance.longitude != null && (
        <GrievanceMapView points={[{ id: grievance.id, lat: grievance.latitude, lng: grievance.longitude, title: grievance.title }]} />
      )}

      <Card className="p-5">
        <h2 className="font-display text-lg font-semibold text-ink">Status timeline</h2>
        <ol className="mt-4 space-y-4 border-l border-slate-200 pl-4">
          {grievance.history.map((h, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute -left-[21px] h-2.5 w-2.5 rounded-full bg-ink" />
              <span className="font-medium capitalize text-ink">{h.new_status.replace("_", " ")}</span>
              <span className="block text-xs text-slatewick">{new Date(h.created_at).toLocaleString()}</span>
              {h.note && <span className="block text-xs text-slatewick">{h.note}</span>}
            </li>
          ))}
        </ol>
      </Card>

      {grievance.status === "resolved" && (
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold text-ink">Resolution feedback</h2>
          {grievance.feedback ? (
            <div className="mt-3">
              <Stars value={grievance.feedback.rating} />
              {grievance.feedback.comment && <p className="mt-2 text-sm text-slatewick">{grievance.feedback.comment}</p>}
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-slatewick">Was this resolved to your satisfaction?</p>
              <Stars value={rating} onChange={setRating} />
              <textarea
                value={comment} onChange={(e) => setComment(e.target.value)}
                placeholder="Optional comment…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                rows={3}
              />
              <Button onClick={handleFeedbackSubmit} disabled={rating === 0 || submittingFeedback}>
                {submittingFeedback ? "Submitting…" : "Submit feedback"}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
