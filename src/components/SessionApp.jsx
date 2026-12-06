import React, { useEffect, useState } from "react";
import App from "../App";
import { accountRequest } from "../api";
export default function SessionApp() {
  const [info, setInfo] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  async function reload() {
    try {
      setInfo(await accountRequest("auth/status"));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    reload();
    const reset = () => reload();
    window.addEventListener("hug-unauthorized", reset);
    return () => window.removeEventListener("hug-unauthorized", reset);
  }, []);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await accountRequest(info.setup ? "auth/setup" : "auth/login", form);
      await reload();
      setForm({ name: "", email: "", password: "" });
      history.replaceState(null, "", location.pathname + "#dashboard");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setForm({ name: "", email: "", password: "" });
    await accountRequest("auth/logout", {});
    await reload();
  }
  const oauthError = new URLSearchParams(location.search).get("authError");
  if (!info)
    return (
      <main className="loading">{error || "Connexion à votre espace…"}</main>
    );
  if (info.user) return <App providers={info.providers} logout={logout} />;
  return (
    <main className="login-page">
      <section className="surface login-card">
        <img src="/mark.svg" alt="" width="44" />
        <h1>{info.setup ? "Bienvenue dans Hugorganize" : "Se connecter"}</h1>
        <p className="muted">
          {info.setup
            ? "Créez le compte administrateur de cet espace."
            : "Retrouvez vos projets et votre équipe."}
        </p>
        <form onSubmit={submit}>
          {info.setup && (
            <label>
              Nom
              <input
                autoComplete="name"
                required
                maxLength={60}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
          )}
          <label>
            Adresse e-mail
            <input
              type="email"
              autoComplete="username"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label>
            Mot de passe
            <input
              type="password"
              autoComplete={info.setup ? "new-password" : "current-password"}
              minLength={info.setup ? 10 : undefined}
              maxLength={256}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          {(error || oauthError) && <p role="alert">{error || oauthError}</p>}
          <button disabled={busy} className="primary">
            {busy
              ? "Connexion…"
              : info.setup
                ? "Créer mon compte admin"
                : "Se connecter"}
          </button>
        </form>
        {!info.setup && (
          <div className="oauth-buttons">
            {["google", "microsoft"].map((name) => (
              <button
                key={name}
                className="secondary"
                disabled={!info.providers[name]}
                onClick={() => location.assign("/api/auth/oauth/" + name)}
              >
                Continuer avec {name === "google" ? "Google" : "Microsoft"}
              </button>
            ))}
            {Object.values(info.providers).some((v) => !v) && (
              <p className="muted">
                Les connexions externes s’activent après configuration par
                l’admin.
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
