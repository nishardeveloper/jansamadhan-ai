import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as api from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../api/client";
import { Button, Card, FieldError, Label, TextField } from "../components/ui";

export function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "Enter a valid email address.";
    if (password.length < 8) next.password = "Password must be at least 8 characters.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await api.register({ full_name: fullName.trim(), email: email.trim(), phone: phone || undefined, password });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: "An account with this email already exists. Please sign in instead." });
      } else if (err instanceof ApiError) {
        const detail = typeof err.detail === "string" ? err.detail : "The server rejected the registration request.";
        setErrors({ form: "Registration failed (HTTP " + err.status + "): " + detail });
      } else {
        setErrors({ form: "Could not reach the server. Check the connection and try again." });
      }
      setSubmitting(false);
      return;
    }

    // Registration succeeded. Keep account creation distinct from automatic sign-in.
    try {
      await login(email.trim(), password);
      navigate("/dashboard");
    } catch {
      setErrors({ form: "Your account was created, but automatic sign-in failed. Please use Sign in." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="font-display text-2xl font-semibold text-ink">Create your account</h1>
      <Card className="mt-6 p-6">
        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4">
            <Label htmlFor="fullName">Full name</Label>
            <TextField id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <FieldError>{errors.fullName}</FieldError>
          </div>
          <div className="mb-4">
            <Label htmlFor="email">Email</Label>
            <TextField id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <FieldError>{errors.email}</FieldError>
          </div>
          <div className="mb-4">
            <Label htmlFor="phone">Phone (optional)</Label>
            <TextField id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="mb-5">
            <Label htmlFor="password">Password</Label>
            <TextField id="password" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <FieldError>{errors.password}</FieldError>
            <p className="mt-1 text-xs text-slatewick">At least 8 characters.</p>
          </div>
          <FieldError>{errors.form}</FieldError>
          <Button type="submit" className="mt-3 w-full" disabled={submitting}>
            {submitting ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-slatewick">
        Already have an account? <Link to="/login" className="font-medium text-ink underline">Log in</Link>
      </p>
    </div>
  );
}
