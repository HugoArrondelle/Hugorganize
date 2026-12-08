import WeekPanel from "../components/planning/WeekPanel";
import RemindersPanel from "../components/planning/RemindersPanel";
import React, { useEffect, useState } from "react";
import { accountRequest } from "../api";
import { canModifyTask } from "../../shared/permissions";
import { reviews, progressValue } from "../../shared/dcr";
import { statuses, key, parse } from "../tasks";
import { ModalFrame } from "../components/DcrDialog";
import TaskStatusSelect from "../components/TaskStatusSelect";
import ProjectBadge from "../components/ProjectBadge";
import TemplatesPanel from "../components/TemplatesPanel";
import { read, deadline, upcoming, csv } from "../components/planning/utils";
export { ReminderBanner } from "../components/planning/utils";
export default function PlanningPage({
  tasks,
  projects,
  people,
  teams,
  me,
  refresh,
  go,
  initialTab = "search",
}) {
  const pref = "hug-search-" + me.id,
    savedKey = "hug-filters-" + me.id;
  const empty = {
    query: "",
    project: "all",
    person: "all",
    status: "all",
    review: "all",
    blocked: false,
    late: false,
    archives: false,
  };
  const [tab, setTab] = useState(initialTab),
    [filters, setFilters] = useState(() => ({ ...empty, ...read(pref, {}) })),
    [saved, setSaved] = useState(() => read(savedKey, [])),
    [filterName, setFilterName] = useState(""),
    [selected, setSelected] = useState([]),
    [operation, setOperation] = useState("deadline"),
    [value, setValue] = useState(""),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [days, setDays] = useState(() => read("hug-reminders-" + me.id, 3)),
    [week, setWeek] = useState(key(new Date())),
    [capacity, setCapacity] = useState(() => read("hug-capacity-" + me.id, 35));
  useEffect(() => {
    localStorage.setItem(pref, JSON.stringify(filters));
    setSelected([]);
  }, [filters, pref]);
  useEffect(() => {
    setSelected((ids) =>
      ids.filter((id) =>
        tasks.some((t) => t.id === id && canModifyTask(me, t)),
      ),
    );
  }, [tasks, me.id]);
  const set = (k, v) => setFilters({ ...filters, [k]: v });
  const isBlocked = (t) =>
    Boolean(
      t.details?.blockedReason ||
      (t.details?.dependencies || []).some(
        (id) => tasks.find((x) => x.id === id)?.status !== "done",
      ),
    );
  const rows = tasks.filter(
    (t) =>
      (filters.archives || !t.projectArchived) &&
      (filters.project === "all" || t.project === filters.project) &&
      (filters.person === "all" || t.person === filters.person) &&
      (filters.status === "all" || t.status === filters.status) &&
      (filters.review === "all" ||
        progressValue(t) === "review:" + filters.review) &&
      (!filters.blocked || isBlocked(t)) &&
      (!filters.late ||
        (t.status !== "done" && deadline(t) < key(new Date()))) &&
      [
        t.name,
        projects.find((p) => p.id === t.project)?.name,
        people.find((p) => p.id === t.person)?.name,
        ...t.steps.map((s) => s.name),
      ]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(filters.query.toLocaleLowerCase("fr")),
  );
  function saveFilter(e) {
    e.preventDefault();
    if (!filterName.trim()) return;
    const next = [
      ...saved.filter((f) => f.name !== filterName.trim()),
      { name: filterName.trim(), filters },
    ];
    localStorage.setItem(savedKey, JSON.stringify(next));
    setSaved(next);
    setFilterName("");
  }
  const selection = rows.filter((t) => selected.includes(t.id));
  async function bulk() {
    setBusy(true);
    setError("");
    try {
      await accountRequest("tasks/bulk", {
        items: selection.map((t) => ({ id: t.id, revision: t.revision })),
        operation,
        value,
      });
      await refresh();
      setSelected([]);
      setConfirm(false);
      setNotice("Modifications enregistrées.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const start = parse(week),
    offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return key(d);
  });
  const weekTasks = tasks.filter(
    (t) =>
      !t.projectArchived &&
      t.status !== "done" &&
      deadline(t) >= dates[0] &&
      deadline(t) <= dates[6],
  );
  return (
    <div className="feature-stack">
      <nav className="view-tabs" aria-label="Vues de pilotage">
        {[
          ["search", "Recherche et actions"],
          ["planning", "Planning et charge"],
          ["alerts", "Mes rappels"],
          ...(me.role === "admin" ? [["templates", "Modèles"]] : []),
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setError("");
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {tab === "search" && (
        <>
          <section className="surface feature-section">
            <h2>Recherche globale</h2>
            <div className="filter-grid">
              <label>
                Rechercher
                <input
                  type="search"
                  value={filters.query}
                  onChange={(e) => set("query", e.target.value)}
                  placeholder="Projet, document, étape, personne…"
                />
              </label>
              <label>
                Projet
                <select
                  value={filters.project}
                  onChange={(e) => set("project", e.target.value)}
                >
                  <option value="all">Tous</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Responsable
                <select
                  value={filters.person}
                  onChange={(e) => set("person", e.target.value)}
                >
                  <option value="all">Tous</option>
                  <option value="">Non assignée</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Statut
                <select
                  value={filters.status}
                  onChange={(e) => set("status", e.target.value)}
                >
                  <option value="all">Tous</option>
                  {Object.entries(statuses).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Relecture
                <select
                  value={filters.review}
                  onChange={(e) => set("review", e.target.value)}
                >
                  <option value="all">Toutes</option>
                  {reviews.map((r, i) => (
                    <option key={i} value={i}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="feature-row">
              {[
                ["blocked", "Bloquées"],
                ["late", "En retard"],
                ["archives", "Inclure les archives"],
              ].map(([id, label]) => (
                <label className="check-label" key={id}>
                  <input
                    type="checkbox"
                    checked={filters[id]}
                    onChange={(e) => set(id, e.target.checked)}
                  />
                  {label}
                </label>
              ))}
              <button className="secondary" onClick={() => setFilters(empty)}>
                Réinitialiser
              </button>
            </div>
            <form className="feature-row" onSubmit={saveFilter}>
              <input
                aria-label="Nom du filtre"
                placeholder="Nom du filtre à mémoriser"
                value={filterName}
                maxLength={60}
                onChange={(e) => setFilterName(e.target.value)}
              />
              <button className="secondary" disabled={!filterName.trim()}>
                Mémoriser ce filtre
              </button>
            </form>
            <div className="saved-filters">
              {saved.map((f) => (
                <span key={f.name}>
                  <button
                    className="secondary"
                    onClick={() => setFilters({ ...empty, ...f.filters })}
                  >
                    {f.name}
                  </button>
                  <button
                    aria-label={"Supprimer le filtre " + f.name}
                    onClick={() => {
                      const next = saved.filter((s) => s.name !== f.name);
                      setSaved(next);
                      localStorage.setItem(savedKey, JSON.stringify(next));
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <p className="muted">
              Filtres et préférences sont mémorisés pour ce profil dans ce
              navigateur.
            </p>
          </section>
          <section className="surface feature-section">
            <div className="feature-row">
              <h2>{rows.length} tâches</h2>
              <button
                className="secondary"
                onClick={() => csv(rows, projects, people)}
              >
                Exporter en CSV (Excel)
              </button>
            </div>
            {selection.length > 0 && (
              <div className="bulk-toolbar">
                <b>{selection.length} sélectionnées</b>
                <select
                  aria-label="Action groupée"
                  value={operation}
                  onChange={(e) => {
                    setOperation(e.target.value);
                    setValue("");
                  }}
                >
                  <option value="deadline">Changer l’échéance</option>
                  {me.role === "admin" && (
                    <>
                      <option value="assign">Réassigner</option>
                      <option value="project">Déplacer vers un projet</option>
                    </>
                  )}
                </select>
                {operation === "deadline" ? (
                  <input
                    aria-label="Nouvelle échéance"
                    type="date"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                ) : (
                  <select
                    aria-label="Valeur de l’action"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  >
                    <option value="">
                      {operation === "assign" ? "Non assignée" : "Choisir…"}
                    </option>
                    {(operation === "assign"
                      ? people
                      : projects.filter((p) => !p.archivedAt)
                    ).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  className="primary"
                  disabled={busy || (operation !== "assign" && !value)}
                  onClick={() => setConfirm(true)}
                >
                  Appliquer…
                </button>
              </div>
            )}
            <div className="table-box">
              <table>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Sélectionner toutes les tâches modifiables"
                        checked={
                          rows.some((t) => canModifyTask(me, t)) &&
                          rows
                            .filter((t) => canModifyTask(me, t))
                            .every((t) => selected.includes(t.id))
                        }
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? rows
                                  .filter((t) => canModifyTask(me, t))
                                  .slice(0, 100)
                                  .map((t) => t.id)
                              : [],
                          )
                        }
                      />
                    </th>
                    <th>Tâche et projet</th>
                    <th>Responsable</th>
                    <th>Échéance</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr
                      key={t.id}
                      className={
                        t.status !== "done" && deadline(t) < key(new Date())
                          ? "task-overdue"
                          : ""
                      }
                    >
                      <td>
                        <input
                          aria-label={"Sélectionner " + t.name}
                          type="checkbox"
                          disabled={!canModifyTask(me, t)}
                          checked={selected.includes(t.id)}
                          onChange={(e) =>
                            setSelected(
                              e.target.checked
                                ? [...selected, t.id].slice(0, 100)
                                : selected.filter((id) => id !== t.id),
                            )
                          }
                        />
                      </td>
                      <td>
                        <button
                          className="task-name"
                          onClick={() => go("task/" + t.id)}
                        >
                          {t.name}
                        </button>
                        <ProjectBadge id={t.project} projects={projects} />
                        {isBlocked(t) && (
                          <span className="overdue-badge">Bloquée</span>
                        )}
                      </td>
                      <td>
                        {people.find((p) => p.id === t.person)?.name ||
                          "Non assignée"}
                      </td>
                      <td>{deadline(t)}</td>
                      <td>
                        <TaskStatusSelect task={t} me={me} refresh={refresh} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && (
                <p className="empty">Aucune tâche ne correspond aux filtres.</p>
              )}
            </div>
          </section>
        </>
      )}
      {tab === "planning" && (
        <WeekPanel
          {...{
            dates,
            weekTasks,
            week,
            setWeek,
            projects,
            go,
            people,
            capacity,
            setCapacity,
            me,
            isBlocked,
          }}
        />
      )}
      {tab === "alerts" && (
        <RemindersPanel {...{ tasks, me, days, setDays, go, projects }} />
      )}
      {tab === "templates" && me.role === "admin" && (
        <TemplatesPanel
          {...{ tasks, projects, people, teams, me, refresh, go }}
        />
      )}
      {confirm && (
        <ModalFrame
          title="Confirmer l’action groupée"
          close={() => !busy && setConfirm(false)}
        >
          <p>
            Modifier {selection.length} tâches :{" "}
            {
              {
                assign: "nouveau responsable",
                deadline: "nouvelle échéance",
                project: "nouveau projet",
              }[operation]
            }{" "}
            ={" "}
            {operation === "assign"
              ? people.find((p) => p.id === value)?.name || "Non assignée"
              : operation === "project"
                ? projects.find((p) => p.id === value)?.name
                : value}
            .
          </p>
          <p className="muted">
            Toutes les modifications seront enregistrées ensemble ou aucune ne
            le sera.
          </p>
          <div className="delete-actions">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Annuler
            </button>
            <button className="primary" disabled={busy} onClick={bulk}>
              {busy ? "Enregistrement…" : "Confirmer"}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </ModalFrame>
      )}
    </div>
  );
}
