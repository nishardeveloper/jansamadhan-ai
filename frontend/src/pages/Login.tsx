import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../api/client";
import { Button, Card, FieldError, Label, TextField } from "../components/ui";

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) setError(typeof err.detail === "string" ? err.detail : "Could not log in.");
      else setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="font-display text-2xl font-semibold text-ink">Log in</h1>
      <Card className="mt-6 p-6">
        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4">
            <Label htmlFor="email">Email</Label>
            <TextField id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="mb-2">
            <Label htmlFor="password">Password</Label>
            <TextField id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="mb-5 text-right">
            <Link to="/forgot-password" className="text-xs text-ink underline">Forgot password?</Link>
          </div>
          <FieldError>{error}</FieldError>
          <Button type="submit" className="mt-3 w-full" disabled={submitting}>
            {submitting ? "Logging in…" : "Log in"}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-slatewick">
        New here? <Link to="/register" className="font-medium text-ink underline">Create an account</Link>
      </p>
      <p className="mt-2 text-center text-xs text-slatewick">
        Demo citizen: demo.citizen@jansamadhan.example / DemoCitizen#2026
      </p>
    </div>
  );
}
