import { canModifyTask } from "../../shared/permissions";
import { postDcr } from "../api";
import React, { useState } from "react";
import { nextAction, reviews, nextReviewPosition } from "../../shared/dcr";
import Avatar from "./Avatar";
import { due, fmt, parse } from "../tasks";

const columns = ["Préparation", ...reviews, "Clos"];
const position = (task) =>
  task.status === "done"
    ? 5
    : task.status === "review"
      ? task.dcr.round + 1
      : 0;

export default function ReviewBoard({
  tasks,
  people,
  me,
  edit,
  refresh,
  focusId,
}) {
  const [error, setError] = useState("");
  const documents = tasks.filter((task) => task.dcr);
  async function drop(event, target) {
    event.preventDefault();
    const task = documents.find(
      (task) => task.id === event.dataTransfer.getData("text/plain"),
    );
    if (!task || target === position(task)) return;
    setError("");
    if (target !== nextReviewPosition(task)) {
      setError(
        "Déplacez le document vers la prochaine relecture pour respecter l’ordre des validations.",
      );
      return;
    }
    try {
      await postDcr("tasks/" + task.id + "/review-position", {
        target,
        actor: me.id,
        revision: task.revision,
      });
      await refresh();
    } catch (error) {
      setError(error.message);
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!documents.length && (
        <p className="empty">
          Choisissez un cycle de relecture lors de la création d’une tâche pour
          la retrouver ici.
        </p>
      )}
      <div className="review-scroll">
        <div className="review-board">
          {columns.map((name, index) => (
            <section
              key={name}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => drop(event, index)}
              aria-label={name}
            >
              <div className="column-head">
                <h2>{name}</h2>
                <small>
                  {documents.filter((task) => position(task) === index).length}
                </small>
              </div>
              {documents
                .filter((task) => position(task) === index)
                .map((task) => (
                  <button
                    key={task.id}
                    className={
                      "ticket" + (task.id === focusId ? " focused-task" : "")
                    }
                    draggable={
                      task.status !== "done" && canModifyTask(me, task)
                    }
                    onDragStart={(event) =>
                      event.dataTransfer.setData("text/plain", task.id)
                    }
                    onClick={() => edit(task)}
                  >
                    <b>{task.name}</b>
                    <span>{nextAction(task)}</span>

                    {task.dcr.phase === "reading" &&
                      task.status === "review" && (
                        <span>
                          Relecteur ·{" "}
                          {people.find(
                            (person) => person.id === task.dcr.reviewer,
                          )?.name ||
                            task.dcr.reviewer ||
                            "À désigner"}
                        </span>
                      )}
                    <div>
                      <Avatar
                        people={people}
                        p={people.find((person) => person.id === task.person)}
                      />
                      <small className={due(task)}>
                        {fmt(parse(task.date), {
                          day: "numeric",
                          month: "short",
                        })}
                      </small>
                    </div>
                  </button>
                ))}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
