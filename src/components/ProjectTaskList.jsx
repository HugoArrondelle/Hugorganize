import React from "react";
import { ChevronRight, CalendarDays } from "lucide-react";
import { nextAction, labels, reviews } from "../../shared/dcr";
import { statuses, due, fmt, parse } from "../tasks";
import Avatar from "./Avatar";

export default function ProjectTaskList({ tasks, people, edit }) {
  const person = (id) => people.find((member) => member.id === id)?.name || id;
  return (
    <div className="project-list">
      {!tasks.length && <p className="empty">Aucune tâche à afficher.</p>}
      {tasks.map((task) => (
        <article key={task.id}>
          <div className="list-task-head">
            <button className="list-task-title" onClick={() => edit(task)}>
              <ChevronRight size={17} />
              <span>
                <b>{task.name}</b>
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
                    Tag · {task.dcr.tag || "À définir"}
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
                        <b>{labels[event.action]}</b> · {person(event.actor)} ·{" "}
                        {new Date(event.at).toLocaleString("fr-FR")}
                        {event.tag && (
                          <>
                            {" "}
                            · {reviews[event.round]} · {event.tag} ·{" "}
                            {person(event.reviewer)}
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
