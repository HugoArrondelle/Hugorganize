import TaskDisclosure from "../components/TaskDisclosure";
import ProjectDeadlineBadge from "../components/ProjectDeadlineBadge";
import CommentsPanel from "../components/CommentsPanel";
import TaskStatusSelect from "../components/TaskStatusSelect";
import { taskProgress } from "../../shared/progress";
import ReviewHistory from "../components/ReviewHistory";
import { canModifyTask } from "../../shared/permissions";
import { accountRequest } from "../api";
import { useState } from "react";
import React from "react";
import { ArrowLeft, CalendarDays, FolderOpen, UserRound } from "lucide-react";
import TaskEditor from "../components/TaskEditor";
import DcrDialog from "../components/DcrDialog";
import Avatar from "../components/Avatar";
import { due, fmt, parse } from "../tasks";
import {
  reviews,
  firstReview,
  lastReview,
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
  const [claimError, setClaimError] = useState("");
  async function claim() {
    try {
      await accountRequest("tasks/" + task.id + "/claim", {
        revision: task.revision,
      });
      await refresh();
    } catch (e) {
      setClaimError(e.message);
    }
  }
  const project = projects.find((p) => p.id === task.project);
  const person = people.find((p) => p.id === task.person);
  return (
    <div key={task.id} className="task-workspace">
      <button className="link back-link" onClick={() => go(task.project)}>
        <ArrowLeft size={16} />
        Retour à {project?.name}
      </button>
      {!canModifyTask(me, task) && (
        <p className="muted">
          {task.projectArchived
            ? "Projet archivé · restaurez le projet pour modifier cette tâche."
            : "Consultation · seul le responsable ou un admin peut modifier cette tâche."}
        </p>
      )}
      {!task.person && !task.projectArchived && (
        <button className="primary" onClick={claim}>
          M’assigner cette tâche
        </button>
      )}
      {claimError && <p role="alert">{claimError}</p>}
      <div className="task-detail-layout">
        <div>
          {task.dcr ? (
            <>
              <TaskEditor
                key={task.id + "-editor"}
                task={task}
                projects={projects}
                people={people}
                me={me}
                saved={refresh}
              />
              <section className="surface review-pipeline">
                <h2>Parcours de relecture</h2>
                <p className="muted">{nextAction(task)}</p>
                <ol>
                  {reviews.map((name, i) =>
                    i < firstReview(task) || i > lastReview(task) ? null : (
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
            <>
              <TaskEditor
                key={task.id}
                task={task}
                projects={projects}
                people={people}
                me={me}
                saved={refresh}
              />
            </>
          )}
        </div>
        <section
          className={
            "surface task-facts" +
            (due(task) === "late"
              ? " task-overdue"
              : ["soon", "today"].includes(due(task))
                ? " task-soon"
                : "")
          }
        >
          <h2>En un coup d’œil</h2>
          <TaskStatusSelect task={task} me={me} refresh={refresh} />
          <div className="task-progress-summary">
            <span>Avancement estimé</span>
            <strong>{taskProgress(task)} %</strong>
            <progress max="100" value={taskProgress(task)} />
          </div>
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
              <small>
                {task.dcr && task.reviewCycle !== "internal"
                  ? "Envoi au client"
                  : "Échéance"}
              </small>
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
            <CalendarDays size={17} />
            <span>
              <small>Échéance du projet</small>
              <ProjectDeadlineBadge project={project} showEmpty />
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
      <CommentsPanel key={task.id} task={task} me={me} refresh={refresh} />
      {!task.dcr && !!task.reviewHistory?.length && (
        <TaskDisclosure
          title="Historique des relectures"
          description={`${task.reviewHistory.length} événement${task.reviewHistory.length > 1 ? "s" : ""}`}
        >
          <ReviewHistory
            history={task.reviewHistory}
            people={people}
            hideTitle
          />
        </TaskDisclosure>
      )}
    </div>
  );
}
