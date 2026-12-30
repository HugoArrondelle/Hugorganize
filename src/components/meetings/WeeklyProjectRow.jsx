import React from "react";
import { ArrowUpRight, ChevronDown, TriangleAlert } from "lucide-react";
import { parse, statuses } from "../../tasks";
export default function WeeklyProjectRow({ project, busy, go }) {
  const progress = Math.max(0, Math.min(100, project.progress));
  return (
    <article className="v1-project">
      <div className="v1-project-line">
        <div className="v1-project-identity">
          <h3>{project.name}</h3>
          <span>
            {project.deadline
              ? "Échéance · " +
                parse(project.deadline).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "Échéance projet non définie"}
          </span>
        </div>
        <div className="v1-project-progress">
          <div>
            <span>Avancement</span>
            <b>{project.progress} %</b>
          </div>
          <div
            className="v1-progress-track"
            role="progressbar"
            aria-label={"Progression de " + project.name}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <i style={{ width: progress + "%" }} />
          </div>
        </div>
        <div className="v1-project-totals">
          <b>
            {project.done}
            <span>/{project.total} tâches closes</span>
          </b>
          <small>{project.review} en relecture</small>
        </div>
        <div className="v1-project-health">
          {project.late > 0 ? (
            <span className="v1-delay">
              <TriangleAlert size={13} />
              {project.late} tâche{project.late > 1 ? "s" : ""} en retard
            </span>
          ) : (
            <span className="v1-no-delay">0 tâche en retard</span>
          )}
        </div>
        <button
          className="v1-open-project"
          aria-label={"Ouvrir le projet " + project.name}
          title="Ouvrir le projet"
          disabled={busy}
          onClick={() => go(project.id)}
        >
          <ArrowUpRight size={17} />
        </button>
      </div>
      <details className="v1-project-tasks">
        <summary>
          <ChevronDown size={14} />
          Voir les tâches ouvertes <span>{project.tasks.length}</span>
        </summary>
        <div className="v1-task-table">
          {!project.tasks.length ? (
            <p className="empty">Aucune tâche ouverte.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Tâche</th>
                  <th>Responsable</th>
                  <th>Statut</th>
                  <th>Échéance</th>
                </tr>
              </thead>
              <tbody>
                {project.tasks.map((task) => (
                  <tr key={task.id} className={task.late ? "task-overdue" : ""}>
                    <td>{task.name}</td>
                    <td>{task.person}</td>
                    <td>
                      <span className={"pill " + task.status}>
                        {statuses[task.status]}
                      </span>
                    </td>
                    <td>
                      {parse(task.date).toLocaleDateString("fr-FR")}
                      {task.late && " · En retard"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </details>
    </article>
  );
}
