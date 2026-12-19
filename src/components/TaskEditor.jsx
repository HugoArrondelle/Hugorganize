import DeleteControl from "./DeleteControl";
import { canModifyTask } from "../../shared/permissions";
import React, { useState, useEffect } from "react";
import { Plus, Trash2, CheckCheck, Save, CircleCheck } from "lucide-react";
import { saveItem } from "../api";
import { statuses } from "../tasks";
import { reviewCycles } from "../../shared/dcr";

export default function TaskEditor({ task, projects, people, me, saved }) {
  const [form, setForm] = useState({
    ...task,
    steps: task.steps.map((s) => ({ ...s })),
  });
  const [dirty, setDirty] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  useEffect(() => {
    if (!dirty) setForm({ ...task, steps: task.steps.map((s) => ({ ...s })) });
  }, [task.id, task.revision, dirty]);
  const [step, setStep] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(false);
  function change(key, value) {
    setDirty(true);
    setForm((f) => ({ ...f, [key]: value }));
    setSuccess(false);
  }
  function updateStep(i, key, value) {
    change(
      "steps",
      form.steps.map((s, j) => (j === i ? { ...s, [key]: value } : s)),
    );
  }
  function addStep() {
    if (step.trim()) {
      change("steps", [...form.steps, { name: step.trim(), done: false }]);
      setStep("");
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      const data = {
        ...form,
        manager: me.id,
        steps:
          showSteps && step.trim()
            ? [...form.steps, { name: step.trim(), done: false }]
            : form.steps,
      };
      const result = await saveItem("task", task.id, data);
      setForm(result);
      setStep("");
      await saved();
      setDirty(false);
      setSuccess(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="task-editor" onSubmit={submit}>
      <fieldset disabled={!canModifyTask(me, task) || busy} className="surface">
        <h2>Informations de la tâche</h2>
        <label>
          Nom de la tâche
          <input
            required
            maxLength={120}
            value={form.name}
            onChange={(e) => change("name", e.target.value)}
          />
        </label>
        <div className="form-grid">
          <label>
            Projet
            <select
              disabled={me.role !== "admin"}
              value={form.project}
              onChange={(e) => change("project", e.target.value)}
            >
              {projects
                .filter((p) => !p.archivedAt || p.id === task.project)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Assignée à
            <select
              value={form.person}
              onChange={(e) => change("person", e.target.value)}
            >
              {me.role === "admin" && <option value="">Non assignée</option>}
              {people
                .filter((p) => me.role === "admin" || p.id === me.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>
            Statut
            <select
              disabled={
                Boolean(task.dcr) &&
                form.reviewCycle === (task.reviewCycle || "full")
              }
              aria-label="Statut"
              value={form.status}
              onChange={(e) => change("status", e.target.value)}
            >
              {Object.entries(statuses)
                .filter(
                  ([v]) =>
                    v !== "review" ||
                    (form.reviewCycle && form.reviewCycle !== "none") ||
                    form.status === "review",
                )
                .filter(
                  ([v]) =>
                    v !== "done" ||
                    !form.reviewCycle ||
                    form.reviewCycle === "none",
                )
                .map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Échéance de la tâche
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => change("date", e.target.value)}
            />
          </label>
        </div>
        <label>
          Cycle de relecture
          <select
            aria-label="Cycle de relecture"
            value={form.reviewCycle || "none"}
            onChange={(e) => {
              change("reviewCycle", e.target.value);
              if (form.status === "review" || form.status === "done")
                change("status", "doing");
            }}
          >
            {Object.entries(reviewCycles).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <label className="check-label steps-option">
        <input
          type="checkbox"
          aria-label="Plusieurs étapes"
          checked={showSteps}
          aria-controls="task-steps-editor"
          onChange={(event) => setShowSteps(event.target.checked)}
        />
        Plusieurs étapes
        {form.steps.length > 0 && (
          <small className="muted">
            {form.steps.length} étape{form.steps.length > 1 ? "s" : ""}{" "}
            enregistrée{form.steps.length > 1 ? "s" : ""}
          </small>
        )}
      </label>
      {showSteps && (
        <fieldset
          id="task-steps-editor"
          disabled={!canModifyTask(me, task) || busy}
          className="surface"
        >
          <div className="section-head">
            <h2>
              <CheckCheck size={20} /> Étapes
            </h2>
            <span className="muted">
              {form.steps.filter((s) => s.done).length}/{form.steps.length}{" "}
              terminées
            </span>
          </div>
          <div className="editor-steps">
            {form.steps.map((s, i) => (
              <div
                key={i}
                className={"editor-step " + (s.done ? "finished" : "")}
              >
                <input
                  type="checkbox"
                  aria-label={"Terminer " + s.name}
                  checked={s.done}
                  onChange={(e) => updateStep(i, "done", e.target.checked)}
                />
                <input
                  aria-label={"Nom de l’étape " + (i + 1)}
                  required
                  maxLength={120}
                  value={s.name}
                  onChange={(e) => updateStep(i, "name", e.target.value)}
                />
                <input
                  type="date"
                  aria-label={"Échéance de l’étape " + (i + 1)}
                  value={s.date || ""}
                  onChange={(e) => updateStep(i, "date", e.target.value)}
                />
                <button
                  type="button"
                  aria-label={"Supprimer " + s.name}
                  onClick={() =>
                    change(
                      "steps",
                      form.steps.filter((_, j) => i !== j),
                    )
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="add-step">
            <input
              aria-label="Nouvelle étape"
              placeholder="Ajouter une étape…"
              maxLength={120}
              value={step}
              onChange={(e) => setStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addStep();
                }
              }}
            />
            <button type="button" className="secondary" onClick={addStep}>
              <Plus size={16} />
              Ajouter
            </button>
          </div>
        </fieldset>
      )}
      {canModifyTask(me, task) && (
        <div className="editor-footer">
          <DeleteControl
            iconOnly
            subtle
            me={me}
            path={"tasks/" + task.id}
            label="Supprimer la tâche"
            description={
              "Déplacer dans la corbeille « " + task.name + " » et son suivi ?"
            }
            refresh={saved}
            after={() => {
              window.location.hash = task.project;
            }}
          />
          {error && <p role="alert">{error}</p>}
          {success && (
            <span role="status">
              <CircleCheck size={16} />
              Modifications enregistrées
            </span>
          )}
          <button disabled={busy} className="primary">
            <Save size={16} />
            {busy ? "Enregistrement…" : "Enregistrer les modifications"}
          </button>
        </div>
      )}
    </form>
  );
}
