import DeleteControl from "./DeleteControl";
import Avatar from "./Avatar";
import TaskStatusSelect from "./TaskStatusSelect";
import { canModifyTask } from "../../shared/permissions";
import { accountRequest, saveItem } from "../api";
import { useState } from "react";
import React from "react";
import { reviews, firstReview, lastReview } from "../../shared/dcr";
import { due, fmt, parse, key } from "../tasks";

export default function ProjectRecap({
  tasks,
  people,
  edit,
  me,
  refresh,
  project,
}) {
  const [busy, setBusy] = useState(null),
    [error, setError] = useState("");
  async function stepChange(task, index, done) {
    if (busy) return;
    setBusy(task.id);
    setError("");
    try {
      await saveItem("task", task.id, {
        ...task,
        steps: task.steps.map((s, i) => (i === index ? { ...s, done } : s)),
      });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }
  async function assign(task, person) {
    if (busy || me.role !== "admin" || task.projectArchived) return;
    setBusy(task.id);
    setError("");
    try {
      await saveItem("task", task.id, { ...task, person });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }
  async function reviewChange(task, round, done) {
    if (busy) return;
    setBusy(task.id);
    setError("");
    const rounds = Array.from(
      { length: lastReview(task) - firstReview(task) + 1 },
      (_, i) => i + firstReview(task),
    );
    const next = rounds.find((r) => r > round);
    const value = done
      ? next === undefined
        ? "done"
        : "review:" + next
      : "review:" + round;
    try {
      await accountRequest("tasks/" + task.id + "/progress", {
        revision: task.revision,
        value,
      });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }
  const name = (id) => people.find((p) => p.id === id)?.name || "Non assignée";
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <div className="table-box recap-table">
        <table>
          <thead>
            <tr>
              <th>Tâche</th>
              <th>Responsable</th>
              <th>Étapes et suivi</th>
              <th>Échéance</th>
              <th>Statut</th>
              {me.role === "admin" && (
                <th className="task-actions-cell">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr
                key={task.id}
                className={
                  due(task) === "late"
                    ? "task-row-overdue task-overdue"
                    : ["soon", "today"].includes(due(task))
                      ? "task-soon"
                      : ""
                }
              >
                <td>
                  <button className="task-name" onClick={() => edit(task)}>
                    {task.name}
                  </button>
                </td>
                <td>
                  <div className="recap-assignee">
                    <Avatar
                      p={people.find((p) => p.id === task.person)}
                      people={people}
                    />
                    {me.role === "admin" ? (
                      <select
                        aria-label={"Responsable de " + task.name}
                        value={task.person || ""}
                        disabled={busy === task.id || task.projectArchived}
                        onChange={(e) => assign(task, e.target.value)}
                      >
                        <option value="">Non assignée</option>
                        {people
                          .filter(
                            (p) =>
                              p.id === task.person ||
                              p.role === "admin" ||
                              p.teamIds?.includes(project.teamId),
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    ) : (
                      <span>{name(task.person)}</span>
                    )}
                  </div>
                </td>
                <td>
                  <div className="recap-steps">
                    {task.steps.map((step, i) => (
                      <div
                        key={i}
                        className={
                          step.done
                            ? "finished"
                            : task.status !== "done" &&
                                (step.date
                                  ? step.date < key(new Date())
                                  : due(task) === "late")
                              ? "step-overdue"
                              : ""
                        }
                      >
                        <input
                          type="checkbox"
                          aria-label={
                            "Valider " + step.name + " · " + task.name
                          }
                          checked={step.done}
                          disabled={
                            busy === task.id || !canModifyTask(me, task)
                          }
                          onChange={(e) =>
                            stepChange(task, i, e.target.checked)
                          }
                        />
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
                            <input
                              type="checkbox"
                              aria-label={
                                "Valider " + label + " · " + task.name
                              }
                              checked={
                                task.status === "done" || task.dcr.round > round
                              }
                              disabled={
                                busy === task.id || !canModifyTask(me, task)
                              }
                              onChange={(e) =>
                                reviewChange(task, round, e.target.checked)
                              }
                            />
                            <span>{label}</span>
                            {task.status === "review" &&
                              task.dcr.round === round && (
                                <small>En cours</small>
                              )}
                          </div>
                        ),
                      )}
                    {!task.steps.length && !task.dcr && (
                      <span className="muted">Aucune étape</span>
                    )}
                  </div>
                </td>
                <td className={due(task)}>
                  {due(task) === "late" && (
                    <strong className="overdue-badge">En retard</strong>
                  )}
                  {fmt(parse(task.date), {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
                <td>
                  <TaskStatusSelect task={task} me={me} refresh={refresh} />
                </td>
                {me.role === "admin" && (
                  <td className="task-actions-cell">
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
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!tasks.length && <p className="empty">Aucune tâche dans ce projet.</p>}
      </div>
    </>
  );
}
