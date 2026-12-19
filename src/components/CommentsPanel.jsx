import React, { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { accountRequest } from "../api";
import { canModifyTask } from "../../shared/permissions";
import TaskDisclosure from "./TaskDisclosure";
import { ModalFrame } from "./DcrDialog";
export default function CommentsPanel({ task, me, refresh }) {
  const [body, setBody] = useState(""),
    [editing, setEditing] = useState(null),
    [draft, setDraft] = useState(""),
    [removing, setRemoving] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [editRevision, setEditRevision] = useState(null),
    [removeRevision, setRemoveRevision] = useState(null);
  const comments = task.comments || [];
  async function submit(event, id) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "tasks/" + task.id + "/comments" + (id ? "/" + id : ""),
        {
          revision: id ? editRevision : task.revision,
          body: id ? draft : body,
        },
        id ? "PUT" : "POST",
      );
      if (id) setEditing(null);
      else setBody("");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "tasks/" + task.id + "/comments/" + removing,
        { revision: removeRevision },
        "DELETE",
      );
      if (editing === removing) setEditing(null);
      setRemoving(null);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <TaskDisclosure
      title="Commentaires"
      description={`${comments.length} commentaire${comments.length > 1 ? "s" : ""}`}
    >
      {!comments.length && <p className="muted">Aucun commentaire.</p>}
      {comments.map((c) => (
        <article key={c.id} className="comment">
          <div className="comment-heading">
            <div>
              <b>{c.name}</b>
              <small className="muted">
                {new Date(c.at).toLocaleString("fr-FR")}
                {c.editedAt &&
                  " · modifié le " +
                    new Date(c.editedAt).toLocaleString("fr-FR")}
              </small>
            </div>
            {!task.projectArchived &&
              (me.role === "admin" || c.actor === me.id) && (
                <div className="comment-actions">
                  <button
                    type="button"
                    aria-label={"Modifier le commentaire de " + c.name}
                    title="Modifier"
                    disabled={busy}
                    onClick={() => {
                      setEditing(c.id);
                      setEditRevision(task.revision);
                      setDraft(c.body);
                      setError("");
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={"Supprimer le commentaire de " + c.name}
                    title="Supprimer"
                    disabled={busy}
                    onClick={() => {
                      setRemoving(c.id);
                      setRemoveRevision(task.revision);
                      setError("");
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
          </div>
          {editing === c.id ? (
            <form onSubmit={(event) => submit(event, c.id)}>
              <label>
                Modifier le commentaire
                <textarea
                  aria-label="Modifier le commentaire"
                  required
                  maxLength={4000}
                  value={draft}
                  disabled={busy}
                  onChange={(event) => setDraft(event.target.value)}
                />
              </label>
              <div className="comment-edit-actions">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setEditing(null)}
                >
                  Annuler
                </button>
                <button className="primary" disabled={busy || !draft.trim()}>
                  Enregistrer le commentaire
                </button>
              </div>
            </form>
          ) : (
            <p style={{ whiteSpace: "pre-wrap" }}>
              {c.body || "Ancien commentaire sans texte"}
            </p>
          )}
        </article>
      ))}
      {canModifyTask(me, task) && (
        <form onSubmit={(event) => submit(event)}>
          <label>
            Commentaire
            <textarea
              aria-label="Commentaire"
              maxLength={4000}
              value={body}
              disabled={busy}
              onChange={(event) => setBody(event.target.value)}
            />
          </label>
          <button className="primary" disabled={busy || !body.trim()}>
            Ajouter
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {removing && (
        <ModalFrame
          title="Supprimer le commentaire"
          close={() => !busy && setRemoving(null)}
        >
          <p>
            Supprimer ce commentaire ? Cette action sera conservée dans
            l’historique des modifications.
          </p>
          <div className="delete-actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setRemoving(null)}
            >
              Annuler
            </button>
            <button
              type="button"
              className="primary danger-button"
              disabled={busy}
              onClick={remove}
            >
              {busy ? "Suppression…" : "Supprimer le commentaire"}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </ModalFrame>
      )}
    </TaskDisclosure>
  );
}
