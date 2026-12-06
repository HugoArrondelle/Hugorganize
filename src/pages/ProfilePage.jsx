import React, { useState } from "react";
import PersonEditor from "../components/PersonEditor";
import { accountRequest } from "../api";
export default function ProfilePage({
  me,
  people,
  teams,
  refresh,
  providers,
  externalLinks,
  logout,
}) {
  const [password, setPassword] = useState(""),
    [current, setCurrent] = useState(""),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(false),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "auth/password",
        { password, currentPassword: current },
        "PUT",
      );
      setSuccess(true);
      setPassword("");
      setCurrent("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="overview-grid">
      <section className="surface">
        <h2>Mon profil</h2>
        <PersonEditor
          key={me.id}
          person={me}
          me={me}
          people={people}
          teams={teams}
          saved={refresh}
        />
      </section>
      {me.role === "admin" ? (
        <div className="profile-security">
          <section className="surface">
            <h2>Mot de passe</h2>
            <form onSubmit={submit}>
              <label>
                Mot de passe actuel
                <input
                  type="password"
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                />
              </label>
              <label>
                Nouveau mot de passe
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={256}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              {success && <p role="status">Mot de passe enregistré.</p>}
              <button className="primary" disabled={busy}>
                Changer le mot de passe
              </button>
            </form>
          </section>
          <section className="surface">
            <h2>Connexions externes</h2>
            {["google", "microsoft"].map((name) => (
              <div className="provider-link" key={name}>
                <span>
                  {name === "google" ? "Google" : "Microsoft"}
                  {externalLinks.some((issuer) =>
                    issuer.includes(
                      name === "google"
                        ? "accounts.google.com"
                        : "login.microsoftonline.com",
                    ),
                  )
                    ? " · Associé"
                    : ""}
                </span>
                <button
                  className="secondary"
                  disabled={!providers[name]}
                  onClick={() =>
                    location.assign("/api/auth/oauth/" + name + "?link=1")
                  }
                >
                  Associer mon compte
                </button>
              </div>
            ))}
            {Object.values(providers).some((v) => !v) && (
              <p className="muted">
                L’admin doit configurer les identifiants Microsoft ou Google
                dans le fichier .env du serveur.
              </p>
            )}
          </section>
          <button className="secondary" onClick={logout}>
            Se déconnecter
          </button>
        </div>
      ) : (
        <section className="surface">
          <h2>Accès user</h2>
          <p className="muted">
            Ce profil s’ouvre directement depuis le sélecteur. Les identifiants
            et les connexions externes sont gérés par un admin.
          </p>
          <button className="secondary" onClick={logout}>
            Changer de profil
          </button>
        </section>
      )}
    </div>
  );
}
