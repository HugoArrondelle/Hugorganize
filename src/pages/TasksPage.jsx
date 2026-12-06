import React, { useState } from "react";
import { ListTodo, Search } from "lucide-react";
import TaskTable from "../components/TaskTable";
import Avatar from "../components/Avatar";
import { statuses, fmt, parse, due, inWeek } from "../tasks";
export default function TasksPage({
  project,
  projects,
  tasks,
  people,
  page,
  me,
  edit,
}) {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all");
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
      <div className="controls">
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
      {project ? (
        <div className="board">
          {Object.entries(statuses).map(([v, n]) => (
            <section key={v}>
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
                  <button className="ticket" key={t.id} onClick={() => edit(t)}>
                    <b>{t.name}</b>
                    <span>
                      <ListTodo size={14} />
                      {t.steps.filter((s) => s.done).length}/{t.steps.length}{" "}
                      étapes
                    </span>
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
