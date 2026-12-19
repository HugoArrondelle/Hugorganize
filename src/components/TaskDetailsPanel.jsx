import TaskDisclosure from "./TaskDisclosure";
import React, { useEffect, useState } from "react";
import { accountRequest } from "../api";
import { canModifyTask } from "../../shared/permissions";
import { reviews, reviewRounds } from "../../shared/dcr";
export default function TaskDetailsPanel({
  task,
  tasks,
  people,
  projects,
  me,
  refresh,
}) {
  const initial = () => ({
    blockedReason: "",
    dependencies: [],
    estimate: 0,
    reviews: {},
    ...task.details,
  });
  const [form, setForm] = useState(initial),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [body, setBody] = useState(""),
    [url, setUrl] = useState("");
  useEffect(() => {
    if (!dirty) setForm(initial());
  }, [task.id, task.revision, dirty]);
  const allowed = canModifyTask(me, task),
    project = projects.find((p) => p.id === task.project);
  const members = people.filter(
    (p) => p.role === "admin" || p.teamIds?.includes(project?.teamId),
  );
  const change = (k, v) => {
    setDirty(true);
    setForm({ ...form, [k]: v });
  };
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "tasks/" + task.id + "/details",
        {
          revision: task.revision,
          details: {
            ...form,
            reviews: Object.fromEntries(
              Object.entries(form.reviews).filter(([r]) =>
                reviewRounds(
                  task.reviewCycle || (task.dcr ? "full" : "none"),
                ).includes(Number(r)),
              ),
            ),
          },
        },
        "PUT",
      );
      setDirty(false);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function comment(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await accountRequest("tasks/" + task.id + "/comments", {
        revision: task.revision,
        body,
        url,
      });
      setBody("");
      setUrl("");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const waiting = (task.details?.dependencies || []).filter(
    (id) => tasks.find((t) => t.id === id)?.status !== "done",
  );
  return (
    <div className="feature-stack">
      <TaskDisclosure
        title="Organisation et blocages"
        description={
          task.blocked
            ? "Tâche bloquée · ouvrir le suivi"
            : "Dépendances, charge et échéances de relecture"
        }
      >
        {(task.details?.blockedReason || waiting.length > 0) && (
          <p className="overdue-badge">
            Bloquée ·{" "}
            {task.details?.blockedReason || "En attente d’une autre tâche"}
          </p>
        )}
        <form onSubmit={save}>
          <fieldset disabled={!allowed || busy}>
            <label>
              Motif de blocage
              <input
                value={form.blockedReason}
                maxLength={1000}
                placeholder="Ex. En attente d’un retour client"
                onChange={(e) => change("blockedReason", e.target.value)}
              />
            </label>
            <label>
              Charge estimée (heures)
              <input
                type="number"
                min="0"
                max="10000"
                step="0.5"
                value={form.estimate}
                onChange={(e) => change("estimate", Number(e.target.value))}
              />
            </label>
            <label>
              Dépendances · tâches à terminer avant celle-ci
              <select
                multiple
                value={form.dependencies}
                onChange={(e) =>
                  change(
                    "dependencies",
                    Array.from(e.target.selectedOptions, (o) => o.value),
                  )
                }
              >
                {tasks
                  .filter((t) => t.project === task.project && t.id !== task.id)
                  .map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.status === "done" ? "✓ " : "○ "}
                      {t.name}
                    </option>
                  ))}
              </select>
            </label>
            <p className="muted">
              Ctrl ou Cmd + clic pour sélectionner ou désélectionner plusieurs
              tâches. Une tâche supprimée reste bloquante jusqu’à sa
              restauration ou son retrait de cette liste.
            </p>
            {reviewRounds(task.reviewCycle || (task.dcr ? "full" : "none")).map(
              (round) => {
                const plan = form.reviews[round] || {
                  person: "",
                  contact: "",
                  date: "",
                };
                const update = (k, v) =>
                  change("reviews", {
                    ...form.reviews,
                    [round]: { ...plan, [k]: v },
                  });
                return (
                  <div className="review-plan" key={round}>
                    <h3>{reviews[round]}</h3>
                    <label>
                      Responsable
                      <select
                        value={plan.person}
                        onChange={(e) => update("person", e.target.value)}
                      >
                        <option value="">Non assignée</option>
                        {members.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {round >= 2 && (
                      <label>
                        Contact client
                        <input
                          value={plan.contact}
                          maxLength={120}
                          onChange={(e) => update("contact", e.target.value)}
                          placeholder="Nom du relecteur côté client"
                        />
                      </label>
                    )}
                    <label>
                      Retour attendu
                      <input
                        type="date"
                        value={plan.date}
                        onChange={(e) => update("date", e.target.value)}
                      />
                    </label>
                  </div>
                );
              },
            )}
            {allowed && (
              <button className="primary" disabled={!dirty || busy}>
                {busy ? "Enregistrement…" : "Enregistrer le suivi"}
              </button>
            )}
          </fieldset>
        </form>
        {error && <p role="alert">{error}</p>}
      </TaskDisclosure>
      <TaskDisclosure
        title="Commentaires et documents"
        description={`${(task.comments || []).length} commentaire${(task.comments || []).length > 1 ? "s" : ""}`}
      >
        {!(task.comments || []).length && (
          <p className="muted">Aucun commentaire.</p>
        )}
        {(task.comments || []).map((c) => (
          <article key={c.id} className="comment">
            <b>{c.name}</b> · {new Date(c.at).toLocaleString("fr-FR")}
            <p style={{ whiteSpace: "pre-wrap" }}>{c.body}</p>
            {c.url && (
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.url}
              </a>
            )}
          </article>
        ))}
        {allowed && (
          <form onSubmit={comment}>
            <label>
              Commentaire
              <textarea
                maxLength={4000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            <label>
              Lien vers un document
              <input
                type="url"
                maxLength={2000}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://…"
              />
            </label>
            <button
              className="primary"
              disabled={busy || (!body.trim() && !url.trim())}
            >
              Ajouter
            </button>
          </form>
        )}
      </TaskDisclosure>
    </div>
  );
}
