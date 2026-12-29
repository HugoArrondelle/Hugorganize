import { canModifyTask } from "../../shared/permissions";
import { accountRequest } from "../api";
import React, { useState } from "react";
import {
  nextAction,
  reviews,
  nextReviewPosition,
  reviewCycles,
  reviewRounds,
} from "../../shared/dcr";
import TaskStatusSelect from "./TaskStatusSelect";
import Avatar from "./Avatar";
import { due, fmt, parse } from "../tasks";
const position = (task) =>
  task.status === "done"
    ? 5
    : task.status === "review"
      ? task.dcr.round + 1
      : 0;
const columnName = (position) =>
  position === 0
    ? "Préparation"
    : position === 5
      ? "Clos"
      : reviews[position - 1];
export default function ReviewBoard({
  tasks,
  people,
  me,
  edit,
  refresh,
  focusId,
}) {
  const documents = tasks.filter((t) => t.dcr);
  const [error, setError] = useState(""),
    [filter, setFilter] = useState(
      documents.find((t) => t.id === focusId)?.reviewCycle || "all",
    );
  const cycles = ["internal", "client", "full"].filter((c) =>
    documents.some((t) => (t.reviewCycle || "full") === c),
  );
  const visibleFilter = cycles.includes(filter) ? filter : "all";
  async function drop(e, target) {
    e.preventDefault();
    const task = documents.find(
      (t) => t.id === e.dataTransfer.getData("text/plain"),
    );
    if (!task || target === position(task) || !canModifyTask(me, task)) return;
    setError("");
    if (target > position(task) && target !== nextReviewPosition(task)) {
      setError(
        "Avancez vers la prochaine relecture. Vous pouvez revenir sur une étape précédente pour corriger une erreur.",
      );
      return;
    }
    try {
      await accountRequest("tasks/" + task.id + "/progress", {
        revision: task.revision,
        value:
          target === 0
            ? "doing"
            : target === 5
              ? "done"
              : "review:" + (target - 1),
      });
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <div className="review-cycle-filter">
        <label>
          Cycle affiché
          <select
            aria-label="Filtrer les cycles de relecture"
            value={visibleFilter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Tous les cycles</option>
            {cycles.map((c) => (
              <option key={c} value={c}>
                {reviewCycles[c]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {!documents.length && (
        <p className="empty">
          Choisissez un cycle de relecture pour retrouver vos tâches ici.
        </p>
      )}
      {cycles
        .filter((c) => visibleFilter === "all" || visibleFilter === c)
        .map((cycle) => {
          const group = documents.filter(
            (t) => (t.reviewCycle || "full") === cycle,
          );
          const columns = [0, ...reviewRounds(cycle).map((r) => r + 1), 5];
          return (
            <section
              className="review-cycle-group"
              key={cycle}
              aria-label={reviewCycles[cycle]}
            >
              <div className="section-head">
                <h2>{reviewCycles[cycle]}</h2>
                <span className="muted">{group.length} documents</span>
              </div>
              <div className="review-scroll">
                <div
                  className="review-board"
                  style={{
                    gridTemplateColumns:
                      "repeat(" + columns.length + ", minmax(220px, 1fr))",
                    minWidth: columns.length * 232 + "px",
                  }}
                >
                  {columns.map((column) => (
                    <section
                      key={column}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => drop(e, column)}
                      aria-label={columnName(column)}
                    >
                      <div className="column-head">
                        <h3>{columnName(column)}</h3>
                        <small>
                          {group.filter((t) => position(t) === column).length}
                        </small>
                      </div>
                      {group
                        .filter((t) => position(t) === column)
                        .map((task) => (
                          <article
                            key={task.id}
                            className={
                              "ticket" +
                              (task.id === focusId ? " focused-task" : "") +
                              (due(task) === "late"
                                ? " task-overdue"
                                : ["soon", "today"].includes(due(task))
                                  ? " task-soon"
                                  : "")
                            }
                            draggable={canModifyTask(me, task)}
                            onDragStart={(e) => {
                              if (e.target.closest(".inline-status")) {
                                e.preventDefault();
                                return;
                              }
                              e.dataTransfer.setData("text/plain", task.id);
                            }}
                          >
                            <button
                              className="review-card-open"
                              onClick={() => edit(task)}
                            >
                              <b>{task.name}</b>
                              {task.blocked && (
                                <span className="overdue-badge">Bloquée</span>
                              )}
                              {task.status === "review" &&
                                task.details?.reviews?.[task.dcr?.round] && (
                                  <small>
                                    Retour attendu :{" "}
                                    {task.details.reviews[task.dcr.round]
                                      .date || "À définir"}{" "}
                                    ·{" "}
                                    {people.find(
                                      (p) =>
                                        p.id ===
                                        task.details.reviews[task.dcr.round]
                                          .person,
                                    )?.name ||
                                      task.details.reviews[task.dcr.round]
                                        .contact ||
                                      "Non assignée"}
                                  </small>
                                )}
                              <span>{nextAction(task)}</span>
                              <div>
                                <Avatar
                                  people={people}
                                  p={people.find((p) => p.id === task.person)}
                                />
                                <small>
                                  {fmt(parse(task.date), {
                                    day: "numeric",
                                    month: "short",
                                  })}
                                </small>
                              </div>
                            </button>
                            <TaskStatusSelect
                              task={task}
                              me={me}
                              refresh={refresh}
                            />
                          </article>
                        ))}
                    </section>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
    </>
  );
}
