import React, { useState } from "react";
import { Pencil } from "lucide-react";
import { ModalFrame } from "./DcrDialog";
import { accountRequest } from "../api";

export default function RenameProjectControl({ project, me, refresh }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (me.role !== "admin" || project.archivedAt) return null;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest("projects/" + encodeURIComponent(project.id) + "/name", { name }, "PUT");
      await refresh();
      setOpen(false);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="secondary" onClick={() => {
        setName(project.name);
        setError("");
        setOpen(true);
      }}>
        <Pencil size={16} /> Renommer le projet
      </button>
      {open && (
        <ModalFrame title="Renommer le projet" close={() => !busy && setOpen(false)}>
          <form onSubmit={submit}>
            <label>
              Nom du projet
              <input autoFocus required maxLength={120} value={name}
                disabled={busy} onChange={(event) => setName(event.target.value)} />
            </label>
            {error && <p role="alert">{error}</p>}
            <button type="button" className="secondary" disabled={busy} onClick={() => setOpen(false)}>Annuler</button>
            <button className="primary" disabled={busy || !name.trim()}>
              {busy ? "Enregistrement…" : "Enregistrer"}
            </button>
          </form>
        </ModalFrame>
      )}
    </>
  );
}
