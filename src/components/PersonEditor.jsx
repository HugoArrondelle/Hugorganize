import React, { useState } from "react";
import Avatar from "./Avatar";
import { accountRequest } from "../api";
async function imageData(file) {
  if (
    !file ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw Error("Choisissez une photo JPEG, PNG ou WebP de moins de 5 Mo.");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 256, 256);
    const size = Math.min(bitmap.width, bitmap.height);
    context.drawImage(
      bitmap,
      (bitmap.width - size) / 2,
      (bitmap.height - size) / 2,
      size,
      size,
      0,
      0,
      256,
      256,
    );
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    bitmap.close();
  }
}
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
  async function photo(e) {
    try {
      change("avatar", await imageData(e.target.files[0]));
      setError("");
    } catch (e) {
      setError(e.message);
    }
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
      <div className="photo-editor">
        <Avatar p={form} people={people} />
        <label className="secondary">
          Choisir une photo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={photo}
          />
        </label>
        {form.avatar && (
          <button
            type="button"
            className="link"
            onClick={() => change("avatar", "")}
          >
            Retirer la photo
          </button>
        )}
      </div>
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
