import React, { useEffect, useState } from "react";
import App from "../App";
import { accountRequest } from "../api";
import ProfilePicker from "./ProfilePicker";
import { ModalFrame } from "./DcrDialog";
export default function SessionApp() {
  const [restoreNotice, setRestoreNotice] = useState(() => {
    try {
      const value = JSON.parse(sessionStorage.getItem("hug-restored"));
      return value &&
        ["projects", "tasks", "people"].every(
          (key) => Number.isInteger(value[key]) && value[key] >= 0,
        )
        ? value
        : null;
    } catch {
      return null;
    }
  });
  const [info, setInfo] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [admin, setAdmin] = useState(null),
    [choosing, setChoosing] = useState(false);
  async function reload() {
    const current = await accountRequest("auth/status");
    setInfo(current);
    return current;
  }
  useEffect(() => {
    reload().catch((e) => setError(e.message));
    const reset = () => reload().catch((e) => setError(e.message));
    window.addEventListener("hug-unauthorized", reset);
    return () => window.removeEventListener("hug-unauthorized", reset);
  }, []);
  async function pick(person) {
    if (busy) return;
    setBusy(true);
    setError("");
    setForm({ name: "", email: "", password: "" });
    try {
      if (person.role === "admin") {
        await accountRequest("auth/logout", {});
        await reload();
        setAdmin(person);
      } else {
        await accountRequest("auth/select", { person: person.id });
        setAdmin(null);
        await reload();
      }
      setChoosing(false);
      location.hash = "dashboard";
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(info.setup ? "auth/setup" : "auth/login", {
        ...form,
        person: admin?.id,
      });
      setAdmin(null);
      setChoosing(false);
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
    await accountRequest("auth/logout", {});
    setAdmin(null);
    setForm({ name: "", email: "", password: "" });
    await reload();
  }
  async function openPicker() {
    setError("");
    setBusy(true);
    try {
      await reload();
      setChoosing(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const oauthError = new URLSearchParams(location.search).get("authError");
  if (!info)
    return (
      <main className="loading">{error || "Ouverture de votre espace…"}</main>
    );
  if (info.user && !admin)
    return (
      <>
        <App
          key={info.user.id}
          providers={info.providers}
          logout={logout}
          switchProfile={openPicker}
        />
        {choosing && (
          <ModalFrame
            title="Choisir un profil"
            close={() => setChoosing(false)}
          >
            <ProfilePicker
              people={info.people}
              selected={info.user.id}
              onPick={pick}
              busy={busy}
            />
            {error && <p role="alert">{error}</p>}
            <div className="profile-menu-actions">
              <button
                className="secondary"
                onClick={() => {
                  location.hash = "profile";
                  setChoosing(false);
                }}
              >
                Mon profil
              </button>
              <button className="link" onClick={logout}>
                Fermer la session
              </button>
            </div>
          </ModalFrame>
        )}
      </>
    );
  return (
    <main className="login-page">
      <section className="surface login-card">
        <img src="/mark.svg" alt="" width="44" />
        {restoreNotice && (
          <div className="restore-success" role="status">
            <strong>Restauration réussie</strong>
            <p>
              {restoreNotice.projects} projets, {restoreNotice.tasks} tâches et{" "}
              {restoreNotice.people} profils restaurés.
            </p>
            <p>
              Sélectionnez un profil de la sauvegarde pour retrouver vos
              données. Pour un admin, utilisez ses identifiants enregistrés dans
              la sauvegarde.
            </p>
            <button
              className="link"
              onClick={() => {
                try {
                  sessionStorage.removeItem("hug-restored");
                } catch {}
                setRestoreNotice(null);
              }}
            >
              Fermer ce message
            </button>
          </div>
        )}
        <h1>
          {info.setup
            ? "Bienvenue dans Hugorganize"
            : admin
              ? "Connexion admin"
              : "Choisir un profil"}
        </h1>
        <p className="muted">
          {info.setup
            ? "Créez le compte administrateur de cet espace."
            : admin
              ? "Identifiez-vous pour accéder au profil de " + admin.name + "."
              : "Sélectionnez votre profil pour ouvrir votre espace."}
        </p>
        {!info.setup && !admin ? (
          <>
            <ProfilePicker people={info.people} onPick={pick} busy={busy} />
            {(error || oauthError) && <p role="alert">{error || oauthError}</p>}
          </>
        ) : (
          <>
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
                  autoComplete={
                    info.setup ? "new-password" : "current-password"
                  }
                  minLength={info.setup ? 10 : undefined}
                  maxLength={256}
                  required
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </label>
              {(error || oauthError) && (
                <p role="alert">{error || oauthError}</p>
              )}
              <button disabled={busy} className="primary">
                {busy
                  ? "Connexion…"
                  : info.setup
                    ? "Créer mon compte admin"
                    : "Se connecter"}
              </button>
            </form>
            {admin && (
              <>
                <div className="oauth-buttons">
                  {["google", "microsoft"].map((name) => (
                    <button
                      key={name}
                      className="secondary"
                      disabled={!info.providers[name]}
                      onClick={() => location.assign("/api/auth/oauth/" + name)}
                    >
                      Continuer avec{" "}
                      {name === "google" ? "Google" : "Microsoft"}
                    </button>
                  ))}
                </div>
                <button
                  className="link"
                  onClick={() => {
                    setAdmin(null);
                    setError("");
                    setForm({ name: "", email: "", password: "" });
                  }}
                >
                  ← Choisir un autre profil
                </button>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
