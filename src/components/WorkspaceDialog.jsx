import { reviewCycles } from "../../shared/dcr";
import { projectColors } from "../../shared/colors";
import React, { useEffect, useState, useRef } from "react";
import { Plus, Check, X } from "lucide-react";
import Avatar from "./Avatar";
import { key, statuses } from "../tasks";
import { saveItem } from "../api";
export default function WorkspaceDialog({
  modal,
  db,
  me,
  close,
  pick,
  saved,
  inline = false,
}) {
  const { type, item } = modal,
    [form, setForm] = useState(
      item || {
        name: "",
        category: db.categories?.[0]?.name || "",
        color: "coral",
        teamId: db.teams[0]?.id,
      },
    ),
    [showSteps, setShowSteps] = useState(false),
    [step, setStep] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    if (inline) return;
    el.showModal();
    return () => el.close();
  }, [inline]);
  const field = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const addStep = () => {
    if (step.trim()) {
      field("steps", [...form.steps, { name: step.trim(), done: false }]);
      setStep("");
    }
  };
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const data =
        type === "task" && showSteps && step.trim()
          ? {
              ...form,
              steps: [...form.steps, { name: step.trim(), done: false }],
            }
          : form;
      await saveItem(
        type,
        item?.id,
        type === "task" ? { ...data, manager: me.id } : data,
      );
      await saved();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  const Container = inline ? "section" : "dialog";
  return (
    <Container
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className={inline ? "task-detail" : "dialog-inner"}>
        <div className="dialog-title">
          <h2>
            {type === "profile"
              ? "Choisir mon profil"
              : type === "member"
                ? "Ajouter un membre"
                : type === "project"
                  ? "Nouveau projet"
                  : item.id
                    ? "Modifier la tâche"
                    : "Nouvelle tâche"}
          </h2>
          <button aria-label="Fermer" onClick={close}>
            {inline ? "← Retour au projet" : <X size={20} />}
          </button>
        </div>
        {type === "profile" ? (
          <div className="profiles">
            {db.people.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  pick(p.id);
                  close();
                }}
              >
                <Avatar p={p} people={db.people} />
                {p.name}
                {p.id === me.id && <Check size={16} />}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              {type === "member"
                ? "Nom du membre"
                : type === "project"
                  ? "Nom du projet"
                  : "Nom de la tâche"}
              <input
                autoFocus
                required
                maxLength={type === "member" ? 60 : 120}
                value={form.name}
                onChange={(e) => field("name", e.target.value)}
              />
            </label>
            {type === "project" && (
              <>
                <label>
                  Équipe
                  <select
                    required
                    aria-label="Équipe"
                    value={form.teamId || db.teams[0]?.id || ""}
                    onChange={(e) => field("teamId", e.target.value)}
                  >
                    {db.teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Date de début du projet (facultative)
                  <input
                    type="date"
                    aria-label="Date de début du projet"
                    value={form.startDate || ""}
                    max={form.deadline || undefined}
                    onChange={(event) => field("startDate", event.target.value)}
                  />
                </label>
                <label>
                  Échéance du projet (facultative)
                  <input
                    type="date"
                    value={form.deadline || ""}
                    min={form.startDate || undefined}
                    onChange={(event) => field("deadline", event.target.value)}
                  />
                </label>
                <label>
                  Alerter avant l’échéance des tâches (jours)
                  <input
                    type="number"
                    min="0"
                    max="365"
                    step="1"
                    value={form.warningDays ?? 3}
                    onChange={(e) =>
                      field("warningDays", Number(e.target.value))
                    }
                  />
                </label>
                <label>
                  Catégorie
                  <select
                    required
                    aria-label="Catégorie"
                    value={form.category}
                    onChange={(e) => field("category", e.target.value)}
                  >
                    <option value="" disabled>
                      Choisir une catégorie…
                    </option>
                    {db.categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Couleur
                  <select
                    aria-label="Couleur"
                    value={form.color}
                    onChange={(e) => field("color", e.target.value)}
                  >
                    {Object.entries(projectColors).map(([id, [label]]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {type === "task" && (
              <>
                <label>
                  Cycle de relecture
                  <select
                    aria-label="Cycle de relecture"
                    value={form.reviewCycle || "none"}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        reviewCycle: e.target.value,
                        status:
                          f.status === "review" || f.status === "done"
                            ? "doing"
                            : f.status,
                      }))
                    }
                  >
                    {Object.entries(reviewCycles).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Projet
                  <select
                    aria-label="Projet"
                    value={form.project}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        project: e.target.value,
                        date:
                          db.projects.find((p) => p.id === e.target.value)
                            ?.deadline || key(new Date()),
                      }))
                    }
                  >
                    {db.projects
                      .filter((p) => !p.archivedAt)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="form-grid">
                  <label>
                    Assignée à
                    <select
                      aria-label="Assignée à"
                      value={form.person}
                      onChange={(e) => field("person", e.target.value)}
                    >
                      {me.role === "admin" && (
                        <option value="">Non assignée</option>
                      )}
                      {db.people
                        .filter((p) => me.role === "admin" || p.id === me.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Échéance
                    <input
                      required
                      type="date"
                      value={form.date}
                      onChange={(e) => field("date", e.target.value)}
                    />
                  </label>
                </div>
                {form.person !== me.id && (
                  <button
                    type="button"
                    className="assign"
                    onClick={() => field("person", me.id)}
                  >
                    Me l’assigner
                  </button>
                )}
                <label>
                  Statut
                  <select
                    aria-label="Statut"
                    value={form.status}
                    onChange={(e) => field("status", e.target.value)}
                  >
                    {Object.entries(statuses)
                      .filter(
                        ([value]) =>
                          value !== "review" ||
                          (form.reviewCycle && form.reviewCycle !== "none") ||
                          form.status === "review",
                      )
                      .filter(
                        ([value]) =>
                          value !== "done" ||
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
                <label className="check-label steps-option">
                  <input
                    type="checkbox"
                    aria-label="Plusieurs étapes"
                    checked={showSteps}
                    onChange={(event) => setShowSteps(event.target.checked)}
                  />
                  Plusieurs étapes
                </label>
                {showSteps && (
                  <div className="step-list">
                    <b>Étapes</b>
                    {form.steps.map((s, i) => (
                      <div key={i}>
                        <label>
                          <input
                            type="checkbox"
                            checked={s.done}
                            onChange={() =>
                              field(
                                "steps",
                                form.steps.map((v, j) =>
                                  j === i ? { ...v, done: !v.done } : v,
                                ),
                              )
                            }
                          />
                          {s.name}
                        </label>
                        <button
                          aria-label={"Supprimer l’étape " + s.name}
                          type="button"
                          onClick={() =>
                            field(
                              "steps",
                              form.steps.filter((_, j) => i !== j),
                            )
                          }
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))}
                    <div>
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
                      <button
                        type="button"
                        onClick={addStep}
                        aria-label="Ajouter l’étape"
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
            {err && <p role="alert">{err}</p>}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={close}>
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Container>
  );
}
