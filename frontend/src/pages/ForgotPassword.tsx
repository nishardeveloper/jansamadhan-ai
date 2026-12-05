import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as api from "../api/endpoints";
import { Button, Card, FieldError, Label, TextField } from "../components/ui";

export function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState<"request" | "confirm">("request");
  const [email, setEmail] = useState("");
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRequest(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const resp = await api.requestPasswordReset(email);
    setMessage(resp.message);
    if (resp.demo_reset_token) setDemoToken(resp.demo_reset_token);
    setStep("confirm");
  }

  async function handleConfirm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.confirmPasswordReset(token, newPassword);
      navigate("/login");
    } catch {
      setError("That reset code is invalid or has expired.");
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="font-display text-2xl font-semibold text-ink">Reset your password</h1>
      <Card className="mt-6 p-6">
        {step === "request" ? (
          <form onSubmit={handleRequest}>
            <Label htmlFor="email">Account email</Label>
            <TextField id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" className="mt-4 w-full">Send reset code</Button>
          </form>
        ) : (
          <form onSubmit={handleConfirm}>
            {message && <p className="mb-3 text-sm text-slatewick">{message}</p>}
            {demoToken && (
              <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                No email provider is configured for this demo, so your reset code is shown here directly: <br />
                <code className="break-all font-mono">{demoToken}</code>
              </p>
            )}
            <Label htmlFor="token">Reset code</Label>
            <TextField id="token" required value={token} onChange={(e) => setToken(e.target.value)} className="mb-4" />
            <Label htmlFor="newPassword">New password</Label>
            <TextField id="newPassword" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <FieldError>{error}</FieldError>
            <Button type="submit" className="mt-4 w-full">Update password</Button>
          </form>
        )}
      </Card>
      <p className="mt-4 text-center text-sm text-slatewick">
        <Link to="/login" className="underline">Back to login</Link>
      </p>
    </div>
  );
}
