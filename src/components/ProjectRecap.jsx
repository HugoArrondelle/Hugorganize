import React from "react";
import { Check, Circle } from "lucide-react";
import { reviews, firstReview, lastReview } from "../../shared/dcr";
import { statuses, due, fmt, parse } from "../tasks";

export default function ProjectRecap({ tasks, people, edit }) {
  const name = (id) => people.find((p) => p.id === id)?.name || "Non assignée";
  return (
    <div className="table-box recap-table">
      <table>
        <thead>
          <tr>
            <th>Tâche</th>
            <th>Responsable</th>
            <th>Étapes et suivi</th>
            <th>Échéance</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id}>
              <td>
                <button className="task-name" onClick={() => edit(task)}>
                  {task.name}
                </button>
              </td>
              <td>{name(task.person)}</td>
              <td>
                <div className="recap-steps">
                  {task.steps.map((step, i) => (
                    <div key={i} className={step.done ? "finished" : ""}>
                      {step.done ? <Check size={14} /> : <Circle size={13} />}
                      <span>{step.name}</span>
                      <small
                        title={
                          step.date
                            ? "Échéance de l’étape"
                            : "Échéance de la tâche"
                        }
                      >
                        {fmt(parse(step.date || task.date), {
                          day: "numeric",
                          month: "short",
                        })}
                      </small>
                    </div>
                  ))}
                  {task.dcr &&
                    reviews.map((label, round) =>
                      round < firstReview(task) ||
                      round > lastReview(task) ? null : (
                        <div
                          key={label}
                          className={
                            task.status === "done" || task.dcr.round > round
                              ? "finished"
                              : task.status === "review" &&
                                  task.dcr.round === round
                                ? "current"
                                : ""
                          }
                        >
                          {task.status === "done" || task.dcr.round > round ? (
                            <Check size={14} />
                          ) : (
                            <Circle size={13} />
                          )}
                          <span>{label}</span>
                          {task.status === "review" &&
                            task.dcr.round === round && <small>En cours</small>}
                        </div>
                      ),
                    )}
                  {!task.steps.length && !task.dcr && (
                    <span className="muted">Aucune étape</span>
                  )}
                </div>
              </td>
              <td className={due(task)}>
                {fmt(parse(task.date), {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </td>
              <td>
                <span className={"pill " + task.status}>
                  {statuses[task.status]}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!tasks.length && <p className="empty">Aucune tâche dans ce projet.</p>}
    </div>
  );
}
