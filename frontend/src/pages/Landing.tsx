import { Link } from "react-router-dom";
import { Button } from "../components/ui";
import { StatusBadge } from "../components/StatusBadge";

const FEATURES = [
  { title: "Report in seconds", body: "Describe the issue in your own words — in English or Hindi — add a photo and pin the location." },
  { title: "AI-assisted categorization", body: "Complaints are automatically routed to the right category, with the confidence and method always shown." },
  { title: "Track every step", body: "A transparent status timeline from submission to resolution, with no silent changes." },
  { title: "Duplicate aware", body: "If others nearby reported the same issue, you'll see it — you always decide whether to confirm it." },
];

export function Landing() {
  return (
    <div className="space-y-20">
      <section className="grid items-center gap-10 py-6 md:grid-cols-2">
        <div>
          <h1 className="font-display text-4xl font-semibold leading-tight text-ink md:text-5xl">
            Report civic issues.
            <br />
            Watch them get resolved.
          </h1>
          <p className="mt-5 max-w-md text-slatewick">
            JanSamadhan AI is a demo civic grievance platform for India — garbage, potholes,
            drainage, water, streetlights, electricity and sanitation, tracked from report to resolution.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/register"><Button variant="primary">Report an issue</Button></Link>
            <Link to="/login"><Button variant="ghost">I already have an account</Button></Link>
          </div>
          <p className="mt-6 text-xs text-slatewick">
            This is a demonstration deployment with sample data. It does not represent any government department.
          </p>
        </div>

        {/* A real complaint "ticket" mock instead of a generic gradient hero image */}
        <div className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3">
            <span className="font-mono text-xs text-slatewick">JS-2026-7A31C0</span>
            <StatusBadge status="in_progress" />
          </div>
          <h3 className="mt-3 font-display text-lg text-ink">Streetlight not working near Ward 7</h3>
          <p className="mt-1 text-sm text-slatewick">
            The pole light outside the community hall has been off for 10 nights — unsafe for evening walkers.
          </p>
          <ol className="mt-5 space-y-3 border-l border-slate-200 pl-4 text-sm">
            <li className="relative">
              <span className="absolute -left-[21px] h-2.5 w-2.5 rounded-full bg-banyan" />
              <span className="font-medium text-ink">Submitted</span>
              <span className="block text-xs text-slatewick">by citizen · AI category: streetlight (0.82 confidence)</span>
            </li>
            <li className="relative">
              <span className="absolute -left-[21px] h-2.5 w-2.5 rounded-full bg-banyan" />
              <span className="font-medium text-ink">Assigned</span>
              <span className="block text-xs text-slatewick">to Electrical Maintenance team</span>
            </li>
            <li className="relative">
              <span className="absolute -left-[21px] h-2.5 w-2.5 rounded-full bg-marigold" />
              <span className="font-medium text-ink">In progress</span>
              <span className="block text-xs text-slatewick">replacement part ordered</span>
            </li>
          </ol>
        </div>
      </section>

      <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-xl border border-slate-200 bg-surface p-5">
            <h3 className="font-display text-base font-semibold text-ink">{f.title}</h3>
            <p className="mt-2 text-sm text-slatewick">{f.body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl bg-ink px-8 py-10 text-center text-white">
        <h2 className="font-display text-2xl font-semibold">Try it with the demo account</h2>
        <p className="mx-auto mt-2 max-w-xl text-white/80">
          demo.citizen@jansamadhan.example / DemoCitizen#2026 — or ask your administrator
          for the demo admin login to see the assignment and analytics dashboard.
        </p>
        <Link to="/login" className="mt-5 inline-block">
          <Button variant="secondary">Log in to the demo</Button>
        </Link>
      </section>
    </div>
  );
}
