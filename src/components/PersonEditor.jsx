import { avatarPresets } from "../../shared/avatars";
import React, { useState } from "react";
import Avatar from "./Avatar";
import { accountRequest } from "../api";
export default function PersonEditor({ person, me, people, teams, saved }) {
  const [form, setForm] = useState(
    person || {
      name: "",
      email: "",
      role: "user",
      teamIds: [],
      avatar: "",
      password: "",
    },
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(false);
  const admin = me.role === "admin";
  function change(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
    setSuccess(false);
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "people" + (person ? "/" + person.id : ""),
        form,
        person ? "PUT" : "POST",
      );
      await saved();
      change("password", "");
      setSuccess(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="person-editor" onSubmit={submit}>
      <fieldset className="avatar-picker">
        <legend>Choisir un avatar</legend>
        <div className="avatar-preview">
          <Avatar p={form} people={people} />
          <span className="muted">
            Un avatar pour te reconnaître dans l’équipe.
          </span>
        </div>
        <div
          className="avatar-options"
          role="group"
          aria-label="Avatars disponibles"
        >
          <button
            type="button"
            className="avatar-choice"
            aria-label="Utiliser mes initiales"
            aria-pressed={!form.avatar}
            onClick={() => change("avatar", "")}
            disabled={busy}
          >
            <Avatar p={{ ...form, avatar: "" }} people={people} />
            <small>Initiales</small>
          </button>
          {avatarPresets.map((avatar) => (
            <button
              type="button"
              className="avatar-choice"
              key={avatar.id}
              aria-label={"Choisir l’avatar " + avatar.name}
              aria-pressed={form.avatar === avatar.src}
              onClick={() => change("avatar", avatar.src)}
              disabled={busy}
            >
              <img src={avatar.src} alt="" />
              <small>{avatar.name}</small>
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Nom
        <input
          required
          maxLength={60}
          autoComplete="name"
          value={form.name}
          onChange={(e) => change("name", e.target.value)}
        />
      </label>
      <label>
        Adresse e-mail
        <input
          required={form.role === "admin" || person?.hasAccount}
          disabled={!admin}
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => change("email", e.target.value)}
        />
      </label>
      {admin && (
        <>
          <label>
            Rôle
            <select
              aria-label="Rôle"
              value={form.role}
              onChange={(e) => change("role", e.target.value)}
            >
              <option value="user">User · ses propres tâches</option>
              <option value="admin">Admin · toutes les équipes</option>
            </select>
          </label>
          <fieldset>
            <legend>Équipes</legend>
            {teams.map((team) => (
              <label className="check-label" key={team.id}>
                <input
                  type="checkbox"
                  checked={form.teamIds.includes(team.id)}
                  onChange={(e) =>
                    change(
                      "teamIds",
                      e.target.checked
                        ? [...form.teamIds, team.id]
                        : form.teamIds.filter((id) => id !== team.id),
                    )
                  }
                />
                {team.name}
              </label>
            ))}
          </fieldset>
          {form.role === "admin" && person?.id !== me.id && (
            <label>
              {person
                ? "Nouveau mot de passe (facultatif)"
                : "Mot de passe initial"}
              <input
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={256}
                value={form.password || ""}
                onChange={(e) => change("password", e.target.value)}
              />
              <small className="muted">
                10 caractères minimum. Un mot de passe est nécessaire pour
                activer la première connexion.
              </small>
            </label>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {success && <p role="status">Profil enregistré.</p>}
      <button className="primary" disabled={busy}>
        {busy ? "Enregistrement…" : "Enregistrer le profil"}
      </button>
    </form>
  );
}
