import { canModifyTask } from "../../shared/permissions";
import ProjectOverview from "./ProjectOverview";
import ProjectRecap from "../components/ProjectRecap";
import ProjectBadge, { projectStyle } from "../components/ProjectBadge";
import ReviewBoard from "../components/ReviewBoard";
import ProjectTaskList from "../components/ProjectTaskList";
import { nextAction, actions, nextReviewPosition } from "../../shared/dcr";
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
  teams,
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
    return ["overview", "recap", "board", "list", "mosaic", "reviews"].includes(
      saved,
    )
      ? saved
      : "overview";
  });
  function chooseView(value) {
    localStorage.setItem(preferenceKey, value);
    setView(value);
  }
  const [teamFilter, setTeamFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [focusId, setFocusId] = useState(null);
  const [boardError, setBoardError] = useState("");
  async function drop(e, status) {
    e.preventDefault();
    const task = rows.find(
      (t) => t.id === e.dataTransfer.getData("text/plain"),
    );
    if (!task || task.status === status || !canModifyTask(me, task)) return;
    setBoardError("");
    try {
      if (task.dcr) {
        if (status === "review") {
          await postDcr("tasks/" + task.id + "/review-position", {
            target: nextReviewPosition(task),
            actor: me.id,
            revision: task.revision,
          });
          await refresh();
          return;
        }
        const action = { todo: "reset", doing: "start", done: "close" }[status];
        if (!actions(task).includes(action))
          throw Error(
            "Faites avancer la relecture depuis le tableau des relectures.",
          );
        if (action === "close") {
          await postDcr("tasks/" + task.id + "/review-position", {
            target: 5,
            actor: me.id,
            revision: task.revision,
          });
          await refresh();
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
    .filter((t) => project || !t.projectArchived)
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
        (teamFilter === "all" ||
          projects.find((p) => p.id === t.project)?.teamId === teamFilter) &&
        (projectFilter === "all" || t.project === projectFilter) &&
        (filter === "all" || t.status === filter) &&
        t.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const canCreateDcr =
    project &&
    me.role === "admin" &&
    !project.archivedAt &&
    !tasks.some(
      (t) => t.project === project.id && (t.dcrId || (t.dcr && !t.reviewCycle)),
    );
  return (
    <>
      {project && (
        <div
          className="view-tabs"
          role="group"
          aria-label="Affichage du projet"
        >
          {[
            ["overview", "Dashboard du projet"],
            ["recap", "Récapitulatif"],
            ["board", "Tableau des tâches"],
            ["list", "Liste des tâches"],
            ["mosaic", "Mosaïque"],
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
      {page === "allboard" && (
        <div className="project-legend" aria-label="Légende des projets">
          {projects
            .filter((p) => !p.archivedAt)
            .map((p) => (
              <button
                aria-pressed={projectFilter === p.id}
                key={p.id}
                onClick={() =>
                  setProjectFilter(projectFilter === p.id ? "all" : p.id)
                }
              >
                <ProjectBadge id={p.id} projects={projects} />
              </button>
            ))}
        </div>
      )}
      {canCreateDcr && view === "overview" && (
        <button className="secondary overview-create" onClick={newDcr}>
          Nouvelle DCR
        </button>
      )}
      {boardError && <p role="alert">{boardError}</p>}
      {!(project && view === "overview") && (
        <div className="controls">
          {page === "allboard" && (
            <select
              aria-label="Filtrer par équipe"
              value={teamFilter}
              onChange={(e) => {
                setTeamFilter(e.target.value);
                setProjectFilter("all");
              }}
            >
              <option value="all">Toutes les équipes</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          {page === "allboard" && (
            <select
              aria-label="Filtrer par projet"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
            >
              <option value="all">Tous les projets</option>
              {projects
                .filter((p) => !p.archivedAt)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          )}
          {canCreateDcr && (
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
      )}
      {project && view === "overview" ? (
        <ProjectOverview
          teams={teams}
          me={me}
          refresh={refresh}
          project={project}
          tasks={tasks.filter((t) => t.project === project.id)}
          people={people}
          edit={edit}
          chooseView={chooseView}
        />
      ) : project && view === "recap" ? (
        <ProjectRecap tasks={rows} people={people} edit={edit} />
      ) : project && view === "reviews" ? (
        <ReviewBoard
          refresh={refresh}
          focusId={focusId}
          key={project.id}
          tasks={rows}
          people={people}
          me={me}
          edit={edit}
        />
      ) : project && (view === "list" || view === "mosaic") ? (
        <ProjectTaskList
          mosaic={view === "mosaic"}
          tasks={rows}
          people={people}
          edit={edit}
        />
      ) : project || page === "allboard" ? (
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
                    draggable={canModifyTask(me, t)}
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/plain", t.id)
                    }
                    style={
                      page === "allboard"
                        ? projectStyle(t.project, projects)
                        : undefined
                    }
                    className={
                      "ticket" + (page === "allboard" ? " global-ticket" : "")
                    }
                    key={t.id}
                    onClick={() => {
                      if (
                        page === "allboard" &&
                        t.status === "review" &&
                        t.dcr
                      ) {
                        localStorage.setItem(preferenceKey, "reviews");
                        location.hash = t.project;
                        return;
                      }
                      if (t.status === "review" && t.dcr) {
                        setFocusId(t.id);
                        chooseView("reviews");
                        setQuery("");
                        setFilter("all");
                      } else edit(t);
                    }}
                  >
                    {page === "allboard" && (
                      <select
                        aria-label="Filtrer par équipe"
                        value={teamFilter}
                        onChange={(e) => {
                          setTeamFilter(e.target.value);
                          setProjectFilter("all");
                        }}
                      >
                        <option value="all">Toutes les équipes</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {page === "allboard" && (
                      <ProjectBadge id={t.project} projects={projects} />
                    )}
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
