import React, { useState } from "react";
import { CalendarDays } from "lucide-react";
import { accountRequest } from "../api";
import { ModalFrame } from "./DcrDialog";
export default function ProjectDeadlineControl({ project, me, refresh }) {
  const [open, setOpen] = useState(false),
    [deadline, setDeadline] = useState(""),
    [startDate, setStartDate] = useState(""),
    [previousStart, setPreviousStart] = useState(""),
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
        {
          deadline,
          startDate,
          previousStartDate: previousStart,
          previousDeadline: previous,
        },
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
          setStartDate(project.startDate || "");
          setPreviousStart(project.startDate || "");
          setPrevious(project.deadline || "");
          setError("");
          setOpen(true);
        }}
      >
        <CalendarDays size={16} />
        Dates du projet
      </button>
      {open && (
        <ModalFrame
          title="Dates du projet"
          close={() => !busy && setOpen(false)}
        >
          <form onSubmit={submit}>
            <label>
              Date de début du projet
              <input
                type="date"
                aria-label="Date de début du projet"
                value={startDate}
                max={deadline || undefined}
                disabled={busy}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <label>
              Date de fin prévue
              <input
                type="date"
                value={deadline}
                min={startDate || undefined}
                disabled={busy}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </label>
            <p className="muted">
              Ces dates définissent la période du projet dans le planning. Elles
              sont indépendantes des échéances des tâches. Un champ vide retire
              la date correspondante.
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
