"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, UserPlus } from "lucide-react";

type Mode = "login" | "register";

export function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, workspaceName };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Authentication failed.");
        setSubmitting(false);
        return;
      }

      router.push("/workspace");
      router.refresh();
    } catch {
      setError("Could not sign in right now. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-shell">
      <header className="landing-nav">
        <Link className="landing-mark" href="/">
          <span className="brand-sigil" aria-hidden="true" />
          <span className="brand-name">PIXAGENT</span>
        </Link>
        <nav>
          <Link href="/">Overview</Link>
        </nav>
      </header>

      <section className="auth-stage">
        <div className="auth-card">
          <div className="auth-card-chrome">
            <span>{mode === "login" ? <Lock size={15} /> : <UserPlus size={15} />}</span>
            <b>STUDIO ACCESS</b>
            <i />
          </div>

          <div className="auth-card-body">
            <p className="eyebrow">PRIVATE WORKSPACE</p>
            <h1>{mode === "login" ? "Sign in to your studio" : "Create your studio account"}</h1>
            <p className="auth-sub">
              {mode === "login"
                ? "Access your own AI coworkers, assigned tasks, and work plans."
                : "Set up an isolated workspace where only you see your coworkers and tasks."}
            </p>

            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className={mode === "login" ? "selected" : undefined}
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                className={mode === "register" ? "selected" : undefined}
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
              >
                Create account
              </button>
            </div>

            <form className="auth-form" onSubmit={submit}>
              {mode === "register" && (
                <>
                  <label>
                    Your name
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Alex Morgan"
                      autoFocus
                    />
                  </label>
                  <label>
                    Studio name (optional)
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="e.g. Northstar Studio"
                    />
                  </label>
                </>
              )}
              <label>
                Email address
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.dev"
                  autoFocus={mode === "login"}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
                />
              </label>

              {error && <p className="modal-error">{error}</p>}

              <button type="submit" className="primary-btn wide" disabled={submitting}>
                {submitting
                  ? mode === "login"
                    ? "Signing in..."
                    : "Creating workspace..."
                  : mode === "login"
                    ? "Enter studio →"
                    : "Create studio →"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}

