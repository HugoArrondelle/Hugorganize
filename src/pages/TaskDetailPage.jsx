import React from "react";
import { ArrowLeft, CalendarDays, FolderOpen, UserRound } from "lucide-react";
import TaskEditor from "../components/TaskEditor";
import DcrDialog from "../components/DcrDialog";
import Avatar from "../components/Avatar";
import { due, statuses, fmt, parse } from "../tasks";
import {
  reviews,
  firstReview,
  reviewCycles,
  nextAction,
} from "../../shared/dcr";

export default function TaskDetailPage({
  task,
  projects,
  people,
  me,
  refresh,
  go,
}) {
  const project = projects.find((p) => p.id === task.project);
  const person = people.find((p) => p.id === task.person);
  return (
    <div className="task-workspace">
      <button className="link back-link" onClick={() => go(task.project)}>
        <ArrowLeft size={16} />
        Retour à {project?.name}
      </button>
      <div className="task-detail-layout">
        <div>
          {task.dcr ? (
            <>
              <section className="surface review-pipeline">
                <h2>Parcours de relecture</h2>
                <p className="muted">{nextAction(task)}</p>
                <ol>
                  {reviews.map((name, i) =>
                    i < firstReview(task) ? null : (
                      <li
                        key={name}
                        className={
                          task.status === "done" || task.dcr.round > i
                            ? "finished"
                            : task.status === "review" && task.dcr.round === i
                              ? "current"
                              : ""
                        }
                      >
                        <span />
                        {name}
                      </li>
                    ),
                  )}
                </ol>
              </section>
              <DcrDialog
                key={task.id + task.revision}
                inline
                task={task}
                people={people}
                me={me}
                close={() => go(task.project)}
                saved={refresh}
                embedded
              />
            </>
          ) : (
            <TaskEditor
              key={task.id}
              task={task}
              projects={projects}
              people={people}
              me={me}
              saved={refresh}
            />
          )}
        </div>
        <section className="surface task-facts">
          <h2>En un coup d’œil</h2>
          <span className={"pill " + task.status}>{statuses[task.status]}</span>
          <div>
            <FolderOpen size={17} />
            <span>
              <small>Projet</small>
              <b>{project?.name}</b>
            </span>
          </div>
          <div>
            <Avatar people={people} p={person} />
            <span>
              <small>Responsable</small>
              <b>{person?.name || "Non assignée"}</b>
            </span>
          </div>
          <div>
            <CalendarDays size={17} />
            <span>
              <small>{task.dcr ? "Envoi au client" : "Échéance"}</small>
              <b className={due(task)}>
                {fmt(parse(task.date), {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </b>
            </span>
          </div>
          <div>
            <UserRound size={17} />
            <span>
              <small>Relectures</small>
              <b>
                {reviewCycles[task.reviewCycle || (task.dcr ? "full" : "none")]}
              </b>
            </span>
          </div>
          {task.dcr?.sentAt && (
            <p className="muted">
              Mail envoyé le {new Date(task.dcr.sentAt).toLocaleString("fr-FR")}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
