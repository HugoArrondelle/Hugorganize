import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { ModalFrame } from "./DcrDialog";
import { accountRequest } from "../api";
export default function DeleteControl({ me, path, label = "Supprimer", description, refresh, after, iconOnly = false, subtle = false }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  if (me.role !== "admin") return null;
  async function remove() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await accountRequest(path, {}, "DELETE");
      after?.();
      await refresh?.();
      setOpen(false);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <>
    <button type="button" className={"secondary delete-control" + (iconOnly ? " delete-icon" : "") + (subtle ? " delete-subtle" : "")} aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); setError(""); setOpen(true); }}><Trash2 size={16} aria-hidden="true"/>{!iconOnly && label}</button>
    {open && <ModalFrame title={label} close={() => !busy && setOpen(false)}>
      <p>{description}</p>
      {error && <p role="alert">{error}</p>}
      <div className="delete-actions">
        <button type="button" className="secondary" disabled={busy} onClick={() => setOpen(false)}>Annuler</button>
        <button type="button" className="primary danger-button" disabled={busy} onClick={remove}>{busy ? "Suppression…" : "Confirmer la suppression"}</button>
      </div>
    </ModalFrame>}
  </>;
}
