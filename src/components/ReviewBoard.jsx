import React, { useState } from "react";
import { actions, nextAction, reviews } from "../../shared/dcr";
import Avatar from "./Avatar";
import { due, fmt, parse } from "../tasks";

const columns = ["Préparation", ...reviews, "Clos"];
const position = (task) =>
  task.status === "done"
    ? 5
    : task.status === "review"
      ? task.dcr.round + 1
      : 0;

export default function ReviewBoard({ tasks, people, me, edit }) {
  const [error, setError] = useState("");
  const documents = tasks.filter((task) => task.dcr);
  function drop(event, target) {
    event.preventDefault();
    const task = documents.find(
      (task) => task.id === event.dataTransfer.getData("text/plain"),
    );
    if (!task || target === position(task)) return;
    setError("");
    if (target !== position(task) + 1) {
      setError(
        "Déplacez le document vers la prochaine relecture pour respecter l’ordre des validations.",
      );
      return;
    }
    const action = target === 1 ? "submit" : target === 5 ? "close" : "approve";
    if (!actions(task).includes(action)) {
      setError(
        "Ouvrez le document pour terminer sa préparation, soumettre son tag ou valider ses corrections avant de poursuivre.",
      );
      return;
    }
    if (
      action === "close" &&
      ![task.person, task.dcr.manager].includes(me.id)
    ) {
      setError(
        "Le responsable ou le rédacteur doit enregistrer l’accord final.",
      );
      return;
    }
    edit(task, action);
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!documents.length && (
        <p className="empty">
          Créez une DCR pour suivre les relectures des documents de ce projet.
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
                    className="ticket"
                    draggable={task.status !== "done"}
                    onDragStart={(event) =>
                      event.dataTransfer.setData("text/plain", task.id)
                    }
                    onClick={() => edit(task)}
                  >
                    <b>{task.name}</b>
                    <span>{nextAction(task)}</span>
                    {task.dcr.tag && <span>Tag · {task.dcr.tag}</span>}
                    {task.dcr.phase === "reading" &&
                      task.status === "review" && (
                        <span>
                          Relecteur ·{" "}
                          {people.find(
                            (person) => person.id === task.dcr.reviewer,
                          )?.name || task.dcr.reviewer}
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
