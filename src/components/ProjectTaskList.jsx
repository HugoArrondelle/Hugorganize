import DeleteControl from "./DeleteControl";
import React from "react";
import { ChevronRight, CalendarDays } from "lucide-react";
import { nextAction, labels, reviews, historyLabel } from "../../shared/dcr";
import { statuses, due, fmt, parse } from "../tasks";
import Avatar from "./Avatar";

export default function ProjectTaskList({
  tasks,
  people,
  edit,
  mosaic = false,
  me,
  refresh,
}) {
  const person = (id) => people.find((member) => member.id === id)?.name || id;
  return (
    <div className={"project-list" + (mosaic ? " mosaic-list" : "")}>
      {!tasks.length && <p className="empty">Aucune tâche à afficher.</p>}
      {tasks.map((task) => (
        <article
          className={
            due(task) === "late"
              ? "task-overdue"
              : ["soon", "today"].includes(due(task))
                ? "task-soon"
                : ""
          }
          key={task.id}
        >
          <div
            className={
              "list-task-head" +
              (me.role === "admin" ? " has-task-actions" : "")
            }
          >
            <button className="list-task-title" onClick={() => edit(task)}>
              <ChevronRight size={17} />
              <span>
                <b>{task.name}</b>
                {task.blocked && <span className="overdue-badge">Bloquée</span>}
                <small>
                  {task.dcr
                    ? nextAction(task)
                    : task.steps.filter((step) => step.done).length +
                      "/" +
                      task.steps.length +
                      " étapes terminées"}
                </small>
              </span>
            </button>
            <span className="inline">
              <Avatar
                people={people}
                p={people.find((member) => member.id === task.person)}
              />
              {person(task.person) || "Non assignée"}
            </span>
            <span className={"inline date " + due(task)}>
              <CalendarDays size={14} />
              {fmt(parse(task.date), {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
            <span className={"pill " + task.status}>
              {statuses[task.status]}
            </span>
            <DeleteControl
              iconOnly
              subtle
              me={me}
              path={"tasks/" + task.id}
              label="Supprimer la tâche"
              description={
                "Déplacer dans la corbeille « " +
                task.name +
                " » et son suivi ?"
              }
              refresh={refresh}
            />
          </div>
          {(task.steps.length > 0 || task.dcr) && (
            <details>
              <summary>Détails et suivi</summary>
              {task.steps.length > 0 && (
                <ul>
                  {task.steps.map((step, index) => (
                    <li key={index}>
                      {step.done ? "✓" : "○"} {step.name}
                    </li>
                  ))}
                </ul>
              )}
              {task.dcr && (
                <>
                  <p>
                    Responsable · {person(task.dcr.manager)}
                    <br />
                    Échéance d’envoi au client · {task.date}
                  </p>
                  {task.dcr.sentAt && (
                    <p>
                      Mail envoyé ·{" "}
                      {new Date(task.dcr.sentAt).toLocaleString("fr-FR")}
                    </p>
                  )}
                  <ol>
                    {task.dcr.history.map((event, index) => (
                      <li key={index}>
                        <b>{historyLabel(event)}</b> · {person(event.actor)} ·{" "}
                        {new Date(event.at).toLocaleString("fr-FR")}
                        {event.reviewer && (
                          <>
                            {" "}
                            · {reviews[event.round]} · {person(event.reviewer)}
                          </>
                        )}
                        {event.note && <p>{event.note}</p>}
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <button className="link" onClick={() => edit(task)}>
                Ouvrir la fiche
              </button>
            </details>
          )}
        </article>
      ))}
    </div>
  );
}
