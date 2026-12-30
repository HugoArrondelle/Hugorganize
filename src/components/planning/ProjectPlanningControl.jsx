import React, { useState } from "react";
import { CalendarClock, ArrowRight } from "lucide-react";
import { ModalFrame } from "../DcrDialog";
import { accountRequest } from "../../api";
import {
  planningChanges,
  planningExpected,
  shiftPlanningDate,
} from "../../../shared/planning";
import { parse } from "../../tasks";
export const planningDelta = (days) =>
  (days > 0 ? "+" : "") + days + " jour" + (Math.abs(days) > 1 ? "s" : "");
const dateLabel = (value) =>
  value
    ? parse(value).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Non définie";
function PlanningShiftDialog({ project, tasks, refresh, close }) {
  const [baseline, setBaseline] = useState(() =>
    structuredClone({ project, tasks }),
  );
  const [days, setDays] = useState("7"),
    [reason, setReason] = useState(""),
    [scope, setScope] = useState({
      project: Boolean(project.deadline),
      tasks: true,
      reviews: true,
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const amount = Number(days),
    valid =
      days !== "" &&
      Number.isInteger(amount) &&
      amount !== 0 &&
      Math.abs(amount) <= 365;
  let changes = [],
    previewError = "";
  try {
    if (valid)
      changes = planningChanges(
        baseline.project,
        baseline.tasks,
        amount,
        scope,
      );
  } catch (e) {
    previewError = e.message;
  }
  const count = (kind) => changes.filter((c) => c.kind === kind).length;
  async function reload() {
    setBusy(true);
    setError("");
    try {
      const workspace = await accountRequest("workspace"),
        current = workspace.projects.find((p) => p.id === project.id);
      if (!current) throw Error("Ce projet n’est plus disponible.");
      setBaseline({
        project: current,
        tasks: workspace.tasks.filter((t) => t.project === project.id),
      });
      if (!current.deadline) setScope((s) => ({ ...s, project: false }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function save(e) {
    e.preventDefault();
    if (busy || !valid || !changes.length || previewError || !reason.trim())
      return;
    setBusy(true);
    setError("");
    try {
      await accountRequest(
        "projects/" + encodeURIComponent(project.id) + "/planning-shifts",
        {
          days: amount,
          reason,
          scope,
          expected: planningExpected(baseline.project, baseline.tasks),
        },
      );
      await refresh();
      close();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const changeScope = (key, value) => setScope((s) => ({ ...s, [key]: value }));
  return (
    <ModalFrame
      title="Décalage du planning"
      className="planning-dialog"
      close={() => !busy && close()}
    >
      <form onSubmit={save}>
        <p className="muted planning-project-name">{baseline.project.name}</p>
        <div className="planning-date-summary">
          <div>
            <small>Échéance actuelle</small>
            <b>{dateLabel(baseline.project.deadline)}</b>
          </div>
          <ArrowRight size={16} />
          <div>
            <small>Nouvelle échéance</small>
            <b className="planning-new-date">
              {dateLabel(
                scope.project && valid
                  ? shiftPlanningDate(baseline.project.deadline, amount)
                  : baseline.project.deadline,
              )}
            </b>
          </div>
          {valid && <span className="pill todo">{planningDelta(amount)}</span>}
        </div>
        <div className="form-grid">
          <label>
            Décalage (jours calendaires)
            <input
              type="number"
              aria-label="Décalage (jours calendaires)"
              min={-365}
              max={365}
              required
              value={days}
              disabled={busy}
              onChange={(e) => setDays(e.target.value)}
            />
          </label>
          <label>
            Nouvelle échéance projet
            <input
              type="date"
              aria-label="Nouvelle échéance projet"
              required={scope.project}
              disabled={busy || !scope.project || !baseline.project.deadline}
              value={
                valid
                  ? shiftPlanningDate(baseline.project.deadline, amount) || ""
                  : ""
              }
              onChange={(e) => {
                if (e.target.value)
                  setDays(
                    String(
                      Math.round(
                        (Date.parse(e.target.value) -
                          Date.parse(baseline.project.deadline)) /
                          86400000,
                      ),
                    ),
                  );
              }}
            />
          </label>
        </div>
        <fieldset className="planning-scope" disabled={busy}>
          <legend>Quelles échéances décaler ?</legend>
          <label>
            <span>
              <input
                type="checkbox"
                checked={scope.project}
                disabled={!baseline.project.deadline}
                onChange={(e) => changeScope("project", e.target.checked)}
              />
              Échéance du projet
            </span>
            {!baseline.project.deadline && <small>Non définie</small>}
          </label>
          <label>
            <span>
              <input
                type="checkbox"
                checked={scope.tasks}
                onChange={(e) => changeScope("tasks", e.target.checked)}
              />
              Tâches et étapes non terminées
            </span>
            <small>
              {count("task")} tâches · {count("step")} étapes
            </small>
          </label>
          <label>
            <span>
              <input
                type="checkbox"
                checked={scope.reviews}
                onChange={(e) => changeScope("reviews", e.target.checked)}
              />
              Relectures non terminées
            </span>
            <small>{count("review")} échéances</small>
          </label>
        </fieldset>
        <p className="muted planning-hint">
          Les tâches closes, les étapes terminées et les relectures déjà
          validées conservent leurs dates. Une valeur négative avance les
          échéances.
        </p>
        <label>
          Motif du décalage
          <textarea
            aria-label="Motif du décalage"
            required
            maxLength={2000}
            value={reason}
            disabled={busy}
            placeholder="Pourquoi le planning doit-il être décalé ?"
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <div className="planning-preview">
          <div className="planning-preview-heading">
            <b>Aperçu des changements</b>
            <small>{changes.length} échéances</small>
          </div>
          <div className="planning-preview-scroll">
            <table>
              <thead>
                <tr>
                  <th>Élément concerné</th>
                  <th>Avant</th>
                  <th>Après</th>
                </tr>
              </thead>
              <tbody>
                {changes.map((change, index) => (
                  <tr key={index}>
                    <td>{change.name}</td>
                    <td>{dateLabel(change.before)}</td>
                    <td>{dateLabel(change.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!changes.length && (
              <p className="empty">
                {previewError ||
                  "Choisissez un décalage et au moins une échéance disponible."}
              </p>
            )}
          </div>
        </div>
        {error && (
          <div role="alert" className="planning-error">
            <p>{error}</p>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={reload}
            >
              Recharger l’aperçu
            </button>
          </div>
        )}
        <div className="delete-actions">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={close}
          >
            Annuler
          </button>
          <button
            className="primary"
            disabled={
              busy ||
              !valid ||
              !changes.length ||
              Boolean(previewError) ||
              !reason.trim()
            }
          >
            {busy ? "Enregistrement…" : "Confirmer le décalage"}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}
export default function ProjectPlanningControl({
  project,
  tasks,
  me,
  refresh,
}) {
  const [open, setOpen] = useState(false);
  if (me.role !== "admin" || project.archivedAt) return null;
  return (
    <>
      <button className="secondary planning-open" onClick={() => setOpen(true)}>
        <CalendarClock size={17} />
        Décalage planning
      </button>
      {open && (
        <PlanningShiftDialog
          project={project}
          tasks={tasks}
          refresh={refresh}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}
