import React, { useState } from "react";
import { Archive, ArchiveRestore } from "lucide-react";
import { accountRequest } from "../api";
export default function ArchiveControl({ project, me, refresh }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (
    me.role !== "admin" ||
    (!project.archivedAt && project.status !== "completed")
  )
    return null;
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest("projects/" + project.id + "/archive", {
        archived: !project.archivedAt,
      });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="archive-control">
      <button
        className="secondary"
        disabled={busy}
        onClick={submit}
        aria-label={
          (project.archivedAt ? "Restaurer " : "Archiver ") + project.name
        }
      >
        {project.archivedAt ? (
          <ArchiveRestore size={16} />
        ) : (
          <Archive size={16} />
        )}{" "}
        {busy
          ? "Enregistrement…"
          : project.archivedAt
            ? "Restaurer"
            : "Archiver"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
