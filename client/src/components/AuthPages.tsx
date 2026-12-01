import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthApiError, useAuth } from "../auth/AuthContext";
import AppIcon from "./AppIcon";

type AuthMode = "login" | "register";

function AuthPage({ mode }: { mode: AuthMode }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
  const destination = from?.startsWith("/") ? from : "/dashboard";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      navigate(destination, { replace: true });
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="auth-brand" to="/" aria-label="LifeOS home">
          <span className="app-brand-mark"><span /></span>
          <span>life<span>os</span></span>
        </Link>
        <span className="app-kicker">{isRegister ? "A CLEARER VIEW STARTS HERE" : "WELCOME BACK TO LIFEOS"}</span>
        <h1 id="auth-title">{isRegister ? "Create your account" : "Sign in to LifeOS"}</h1>
        <p className="auth-intro">{isRegister ? "Make a little space for the life you’re building." : "Pick up where you left off, one step at a time."}</p>

        <form className="auth-form" onSubmit={submit}>
          {isRegister && (
            <label className="auth-field">
              <span>Name</span>
              <input autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
          )}
          <label className="auth-field">
            <span>Email</span>
            <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <input type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 8 : undefined} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
            {isRegister && <small>Use at least 8 characters.</small>}
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
            {!submitting && <AppIcon name="arrow" size={15} />}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to LifeOS?"}{" "}
          <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link>
        </p>
        <Link className="auth-home-link" to="/">Back to LifeOS home</Link>
      </section>
    </main>
  );
}

export function LoginPage() {
  return <AuthPage mode="login" />;
}

export function RegisterPage() {
  return <AuthPage mode="register" />;
}

export default AuthPage;
