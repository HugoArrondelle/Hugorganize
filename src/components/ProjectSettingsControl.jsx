import React, { useState } from "react";
import { Tags } from "lucide-react";
import { ModalFrame } from "./DcrDialog";
import { accountRequest } from "../api";
export default function ProjectSettingsControl({
  project,
  me,
  refresh,
  categories,
}) {
  const [open, setOpen] = useState(false),
    [category, setCategory] = useState(""),
    [days, setDays] = useState(3),
    [previous, setPrevious] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (me.role !== "admin" || project.archivedAt) return null;
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "projects/" + project.id + "/settings",
        { category, warningDays: days, previous },
        "PUT",
      );
      await refresh();
      setOpen(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="secondary"
        onClick={() => {
          setCategory(project.category);
          setDays(project.warningDays ?? 3);
          setPrevious({
            category: project.category,
            warningDays: project.warningDays ?? 3,
          });
          setError("");
          setOpen(true);
        }}
      >
        <Tags size={16} />
        Catégorie et alertes
      </button>
      {open && (
        <ModalFrame
          title="Catégorie et alertes"
          close={() => !busy && setOpen(false)}
        >
          <form onSubmit={submit}>
            <label>
              Catégorie
              <select
                aria-label="Catégorie"
                required
                value={category}
                disabled={busy}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Alerter avant l’échéance des tâches (jours)
              <input
                required
                type="number"
                min="0"
                max="365"
                step="1"
                value={days}
                disabled={busy}
                onChange={(e) =>
                  setDays(e.target.value === "" ? "" : Number(e.target.value))
                }
              />
            </label>
            <p className="muted">
              Les tâches ouvertes passent en orange à partir de J−{days || 0},
              puis en rouge après leur échéance. Ce réglage s’applique aussi aux
              dates de retour de relecture.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="delete-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                Enregistrer
              </button>
            </div>
          </form>
        </ModalFrame>
      )}
    </>
  );
}
