import React from "react";
import { parse, statuses } from "../../tasks";
import { reviews } from "../../../shared/dcr";
import ProjectBadge from "../ProjectBadge";
import { deadline, upcoming } from "./utils";
export default function RemindersPanel({
  tasks,
  me,
  days,
  setDays,
  go,
  projects,
}) {
  return (
    <section className="surface feature-section">
      <h2>Mes rappels avant échéance</h2>
      <label>
        M’avertir
        <select
          aria-label="M’avertir"
          value={days}
          onChange={(e) => {
            const n = Number(e.target.value);
            setDays(n);
            localStorage.setItem("hug-reminders-" + me.id, JSON.stringify(n));
          }}
        >
          <option value={-1}>Désactivé</option>
          <option value={0}>Le jour même</option>
          <option value={1}>À J−1 et le jour même</option>
          <option value={3}>À partir de J−3</option>
          <option value={7}>À partir de J−7</option>
        </select>
      </label>
      <p className="muted">
        Rappels dans l’application, lorsqu’elle est ouverte. Ils concernent vos
        tâches et vos relectures assignées. Les retards restent affichés
        séparément.
      </p>
      {(days < 0 ? [] : upcoming(tasks, me, days)).map((t) => (
        <div className="feature-row" key={t.id}>
          <button className="task-name" onClick={() => go("task/" + t.id)}>
            {t.name}
          </button>
          <ProjectBadge id={t.project} projects={projects} />
          <b>{deadline(t)}</b>
          <span>
            {t.status === "review" ? reviews[t.dcr?.round] : statuses[t.status]}
          </span>
        </div>
      ))}
    </section>
  );
}
