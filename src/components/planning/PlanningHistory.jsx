import React from "react";
import { History, ArrowRight } from "lucide-react";
import { parse } from "../../tasks";
import { planningDelta } from "./ProjectPlanningControl";
const label = (date) =>
  parse(date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export function PlanningSummary({ project }) {
  const history = project.planningHistory || [];
  if (!history.length) return null;
  const total = history.reduce(
    (sum, entry) =>
      sum + (entry.changes.some((c) => c.kind === "project") ? entry.days : 0),
    0,
  );
  return (
    <div className="planning-summary">
      <span>
        <History size={16} />
        <b>
          {history.length} décalage{history.length > 1 ? "s" : ""} enregistré
          {history.length > 1 ? "s" : ""}
          {total !== 0
            ? " · " + planningDelta(total) + " sur l’échéance du projet"
            : ""}
        </b>
      </span>
      <button
        type="button"
        className="link"
        onClick={() =>
          document
            .getElementById("project-planning-history")
            ?.scrollIntoView({ behavior: "smooth" })
        }
      >
        Voir l’historique →
      </button>
    </div>
  );
}
export default function PlanningHistory({ project }) {
  const history = [...(project.planningHistory || [])].reverse();
  return (
    <section className="surface planning-history" id="project-planning-history">
      <div className="section-head">
        <div>
          <h2>
            <History size={19} />
            Historique des décalages
          </h2>
          <p className="muted">
            Les échéances précédentes restent consultables après chaque
            changement.
          </p>
        </div>
        <span className="pill todo">
          {history.length} décalage{history.length > 1 ? "s" : ""}
        </span>
      </div>
      {!history.length && (
        <p className="muted">Aucun décalage de planning enregistré.</p>
      )}
      {history.map((entry) => {
        const projectChange = entry.changes.find((c) => c.kind === "project"),
          counts = ["task", "step", "review"].map((kind) => [
            kind,
            entry.changes.filter((c) => c.kind === kind).length,
          ]);
        return (
          <article className="planning-history-entry" key={entry.id}>
            <div className="planning-entry-head">
              <b>
                {projectChange ? "Échéance projet" : "Échéances sélectionnées"}{" "}
                <span className="pill todo">{planningDelta(entry.days)}</span>
              </b>
              <small>
                {new Date(entry.at).toLocaleString("fr-FR")} · {entry.actorName}
              </small>
            </div>
            {projectChange && (
              <div className="planning-history-dates">
                <s>{label(projectChange.before)}</s>
                <ArrowRight size={15} />
                <b>{label(projectChange.after)}</b>
              </div>
            )}
            <p className="planning-history-reason">{entry.reason}</p>
            <p className="muted planning-hint">
              {[
                ...(projectChange ? ["Projet"] : []),
                ...counts
                  .filter(([, n]) => n > 0)
                  .map(
                    ([kind, n]) =>
                      n +
                      " " +
                      { task: "tâche", step: "étape", review: "relecture" }[
                        kind
                      ] +
                      (n > 1 ? "s" : ""),
                  ),
              ].join(" · ")}
            </p>
            <details>
              <summary>
                Voir les échéances modifiées ({entry.changes.length})
              </summary>
              <div className="planning-history-table">
                <table>
                  <thead>
                    <tr>
                      <th>Élément</th>
                      <th>Avant</th>
                      <th>Après</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entry.changes.map((c, index) => (
                      <tr key={index}>
                        <td>{c.name}</td>
                        <td>{label(c.before)}</td>
                        <td>{label(c.after)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </article>
        );
      })}
    </section>
  );
}
