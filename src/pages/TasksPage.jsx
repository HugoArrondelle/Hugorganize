import ReviewBoard from "../components/ReviewBoard";
import ProjectTaskList from "../components/ProjectTaskList";
import { nextAction, actions } from "../../shared/dcr";
import { saveItem, postDcr } from "../api";
import React, { useState } from "react";
import { ListTodo, Search } from "lucide-react";
import TaskTable from "../components/TaskTable";
import Avatar from "../components/Avatar";
import { statuses, fmt, parse, due, inWeek } from "../tasks";
export default function TasksPage({
  project,
  refresh,
  newDcr,
  projects,
  tasks,
  people,
  page,
  me,
  edit,
}) {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all");
  const preferenceKey = "hug-project-view-" + me.id;
  const [view, setView] = useState(() => {
    const saved = localStorage.getItem(preferenceKey);
    return ["board", "list", "reviews"].includes(saved) ? saved : "board";
  });
  function chooseView(value) {
    localStorage.setItem(preferenceKey, value);
    setView(value);
  }
  const [boardError, setBoardError] = useState("");
  async function drop(e, status) {
    e.preventDefault();
    const task = rows.find(
      (t) => t.id === e.dataTransfer.getData("text/plain"),
    );
    if (!task || task.status === status) return;
    setBoardError("");
    try {
      if (task.dcr) {
        const action = {
          todo: "reset",
          doing: "start",
          review: "submit",
          done: "close",
        }[status];
        if (!actions(task).includes(action))
          throw Error(
            "Terminez d’abord la phase en cours dans la fiche de l’étape.",
          );
        if (
          action === "close" &&
          ![task.person, task.dcr.manager].includes(me.id)
        )
          throw Error("Clôture réservée au responsable et au rédacteur.");
        if (action === "submit" || action === "close") {
          edit(task, action);
          return;
        }
        await postDcr("tasks/" + task.id + "/review", {
          revision: task.revision,
          action,
          actor: me.id,
        });
      } else await saveItem("task", task.id, { ...task, status });
      await refresh();
    } catch (error) {
      setBoardError(error.message);
    }
  }
  let rows = tasks
    .filter((t) =>
      project
        ? t.project === project.id
        : page === "tasks"
          ? t.person === me.id
          : page === "late"
            ? due(t) === "late"
            : page === "week"
              ? inWeek(t)
              : page === "doing"
                ? t.status === "doing"
                : true,
    )
    .filter(
      (t) =>
        (filter === "all" || t.status === filter) &&
        t.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      {project && (
        <div
          className="view-tabs"
          role="group"
          aria-label="Affichage du projet"
        >
          {[
            ["board", "Tableau des tâches"],
            ["list", "Liste des tâches"],
            ["reviews", "Tableau des relectures"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={view === value}
              onClick={() => chooseView(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {boardError && <p role="alert">{boardError}</p>}
      <div className="controls">
        {project && !tasks.some((t) => t.project === project.id && t.dcr) && (
          <button className="secondary" onClick={newDcr}>
            Nouvelle DCR
          </button>
        )}
        <div>
          <Search size={16} />
          <input
            aria-label="Rechercher une tâche"
            placeholder="Rechercher une tâche…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Filtrer par statut"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">Tous les statuts</option>
          {Object.entries(statuses).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </div>
      {project && view === "reviews" ? (
        <ReviewBoard
          key={project.id}
          tasks={rows}
          people={people}
          me={me}
          edit={edit}
        />
      ) : project && view === "list" ? (
        <ProjectTaskList tasks={rows} people={people} edit={edit} />
      ) : project ? (
        <div className="board">
          {Object.entries(statuses).map(([v, n]) => (
            <section
              key={v}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => drop(e, v)}
            >
              <div className="column-head">
                <span className={"pill " + v}>
                  <i />
                  {n}
                </span>
                <small>{rows.filter((t) => t.status === v).length}</small>
              </div>
              {rows
                .filter((t) => t.status === v)
                .map((t) => (
                  <button
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/plain", t.id)
                    }
                    className="ticket"
                    key={t.id}
                    onClick={() => edit(t)}
                  >
                    <b>{t.name}</b>
                    {t.dcr ? (
                      <span>
                        {nextAction(t)}
                        {t.dcr.phase === "reading" && t.status !== "done"
                          ? " · " +
                            (people.find((p) => p.id === t.dcr.reviewer)
                              ?.name || t.dcr.reviewer)
                          : ""}
                      </span>
                    ) : (
                      <span>
                        <ListTodo size={14} />
                        {t.steps.filter((s) => s.done).length}/{t.steps.length}{" "}
                        étapes
                      </span>
                    )}
                    <div>
                      <Avatar
                        p={people.find((p) => p.id === t.person)}
                        people={people}
                      />
                      <small className={due(t)}>
                        {due(t) === "late" ? "En retard · " : ""}
                        {fmt(parse(t.date), {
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
      ) : (
        <TaskTable
          rows={rows}
          projects={projects}
          people={people}
          edit={edit}
        />
      )}
    </>
  );
}
