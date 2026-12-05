import { useAuth } from "../context/AuthContext";
import { Button, Card } from "../components/ui";

export function Privacy() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Privacy &amp; Terms</h1>
        <p className="mt-2 text-sm text-slatewick">
          This is a demo deployment. The text below is illustrative, not a substitute for legal advice,
          and should be reviewed by a qualified professional before any real-world launch.
        </p>
      </div>

      <Card className="p-6">
        <h2 className="font-display text-lg font-semibold text-ink">What we collect</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink/80">
          <li>Account details you provide: full name, email, optional phone number.</li>
          <li>Complaint content you submit: title, description, category.</li>
          <li>Photo and precise location — only if you explicitly opt in when submitting a complaint.</li>
          <li>Status and assignment history for complaints you file.</li>
        </ul>
      </Card>

      <Card className="p-6">
        <h2 className="font-display text-lg font-semibold text-ink">How it's used</h2>
        <p className="mt-3 text-sm text-ink/80">
          Your complaint content is used to categorize, route, and track your report, and to compute
          aggregate area-level analytics for administrators. Photos and location are never shared
          publicly, and are only visible to you and platform administrators.
        </p>
      </Card>

      <Card className="p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Your data, your choice</h2>
        <p className="mt-3 text-sm text-ink/80">
          You can request a copy of your data or request deletion of your account at any time.
          In this demo deployment, these requests are handled manually by the platform
          administrator rather than through an automated self-service tool.
        </p>
        {user && (
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={`mailto:admin@example.com?subject=Data export request&body=Please export the data associated with ${user.email}`}>
              <Button variant="ghost">Request data export</Button>
            </a>
            <a href={`mailto:admin@example.com?subject=Account deletion request&body=Please delete the account for ${user.email}`}>
              <Button variant="ghost">Request account deletion</Button>
            </a>
          </div>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Terms of use</h2>
        <p className="mt-3 text-sm text-ink/80">
          By using this demo, you agree not to submit false reports, personal data of others without
          consent, or content containing abuse, hate speech, or illegal material. This platform does
          not guarantee that any report will be actioned by a real government body, and does not
          claim affiliation with any such body.
        </p>
      </Card>
    </div>
  );
}
