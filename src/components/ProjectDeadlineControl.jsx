import React, { useState } from "react";
import { CalendarDays } from "lucide-react";
import { accountRequest } from "../api";
import { ModalFrame } from "./DcrDialog";
export default function ProjectDeadlineControl({ project, me, refresh }) {
  const [open, setOpen] = useState(false),
    [deadline, setDeadline] = useState(""),
    [previous, setPrevious] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (me.role !== "admin" || project.archivedAt) return null;
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "projects/" + project.id + "/deadline",
        { deadline, previousDeadline: previous },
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
          setDeadline(project.deadline || "");
          setPrevious(project.deadline || "");
          setError("");
          setOpen(true);
        }}
      >
        <CalendarDays size={16} />
        Échéance du projet
      </button>
      {open && (
        <ModalFrame
          title="Échéance du projet"
          close={() => !busy && setOpen(false)}
        >
          <form onSubmit={submit}>
            <label>
              Date de fin prévue
              <input
                type="date"
                value={deadline}
                disabled={busy}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </label>
            <p className="muted">
              Cette échéance est indépendante de celles des tâches. Laissez le
              champ vide pour la retirer.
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
                {busy ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </form>
        </ModalFrame>
      )}
    </>
  );
}
