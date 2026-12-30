import React, { useState } from "react";
import { Copy } from "lucide-react";
import { ModalFrame } from "./DcrDialog";
import { accountRequest } from "../api";
import { key } from "../tasks";
export default function CopyProjectControl({
  project,
  teams,
  me,
  refresh,
  go,
}) {
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [date, setDate] = useState(key(new Date())),
    [team, setTeam] = useState(project.teamId),
    [keep, setKeep] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (me.role !== "admin") return null;
  function show() {
    setName(project.name.slice(0, 112) + " (copie)");
    setTeam(project.teamId);
    setDate(key(new Date()));
    setError("");
    setOpen(true);
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const copy = await accountRequest("projects/" + project.id + "/copy", {
        name,
        startDate: date,
        teamId: team,
        keepPeople: keep,
      });
      await refresh();
      setOpen(false);
      go(copy.id);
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
        aria-label={"Copier " + project.name}
        onClick={show}
      >
        <Copy size={16} />
        Copier le projet
      </button>
      {open && (
        <ModalFrame
          title="Copier le projet"
          close={() => !busy && setOpen(false)}
        >
          <form onSubmit={submit}>
            <label>
              Nom du nouveau projet
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Équipe
              <select
                aria-label="Équipe de la copie"
                value={team}
                onChange={(e) => setTeam(e.target.value)}
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Date de départ
              <input
                required
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <p className="muted">
              Les dates gardent leur espacement à partir du début du projet, ou
              de la première échéance si aucun début n’est défini. Les tâches,
              étapes et relectures repartent à faire.
            </p>
            <label className="check-label">
              <input
                type="checkbox"
                checked={keep}
                onChange={(e) => setKeep(e.target.checked)}
              />
              Conserver les responsables compatibles avec l’équipe
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="primary">
              {busy ? "Copie en cours…" : "Créer la copie"}
            </button>
          </form>
        </ModalFrame>
      )}
    </>
  );
}
