import { categoryAccent } from "../../../shared/category-colors";
import CategoryLabel from "./CategoryLabel";
import React, { useState } from "react";
import { Plus, Trash2, ArrowUpRight, ChevronDown } from "lucide-react";
import Avatar from "../Avatar";

function MeetingTask({
  row,
  index,
  person,
  editable,
  busy,
  available,
  projects,
  categories,
  tasks,
  update,
  remove,
  openTask,
}) {
  const [expanded, setExpanded] = useState(false);
  const label = `${person.name}, tâche ${index + 1}`;
  const category = projects.find(
    (p) => p.id === tasks.find((task) => task.id === row.task)?.project,
  )?.category;
  return (
    <div
      className={"meeting-task" + (category ? " meeting-task-categorized" : "")}
      style={
        category
          ? { "--category-accent": categoryAccent(category, categories) }
          : undefined
      }
    >
      <div className="meeting-task-line">
        <label>
          Tâche {index + 1}
          <select
            aria-label={label}
            value={row.task}
            disabled={busy || !editable}
            onChange={(e) => update(row.id, "task", e.target.value)}
          >
            <option value="">Hors tâche / activité libre</option>
            {available.map((t) => (
              <option key={t.id} value={t.id}>
                {projects.find((p) => p.id === t.project)?.name} · {t.name}
              </option>
            ))}
            {row.task && !available.some((t) => t.id === row.task) && (
              <option value={row.task}>
                {row.projectName} · {row.taskName} (historique)
              </option>
            )}
          </select>
        </label>
        {row.task && tasks.some((t) => t.id === row.task) && (
          <button
            className="secondary"
            aria-label={`Ouvrir ${label}`}
            disabled={busy}
            onClick={() => openTask(row.task)}
          >
            <ArrowUpRight size={16} />
          </button>
        )}
        {editable && (
          <button
            className="delete-control delete-subtle delete-icon secondary"
            aria-label={`Retirer ${label}`}
            disabled={busy}
            onClick={() => remove(row.id)}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
      <CategoryLabel category={category} categories={categories} />
      <button
        className="link meeting-detail-toggle"
        aria-expanded={expanded}
        aria-controls={`details-${row.id}`}
        onClick={() => setExpanded(!expanded)}
      >
        <ChevronDown size={15} className={expanded ? "expanded" : ""} />
        Activité et blocage
        {(row.activity || row.blocker) && (
          <small>{row.blocker ? "Blocage renseigné" : "Note renseignée"}</small>
        )}
      </button>
      {expanded && (
        <fieldset id={`details-${row.id}`} disabled={busy || !editable}>
          <label>
            Activité prévue ou réalisée
            <textarea
              aria-label={`Activité de ${label}`}
              maxLength={2000}
              value={row.activity}
              placeholder="Facultatif"
              onChange={(e) => update(row.id, "activity", e.target.value)}
            />
          </label>
          <label>
            Blocage / aide nécessaire
            <input
              aria-label={`Blocage de ${label}`}
              maxLength={1000}
              value={row.blocker}
              placeholder="Facultatif"
              onChange={(e) => update(row.id, "blocker", e.target.value)}
            />
          </label>
        </fieldset>
      )}
      {row.taskName && (
        <small className="muted">
          Lors de l’enregistrement : {row.projectName} · {row.taskName}
        </small>
      )}
    </div>
  );
}

export default function MeetingPersonSection({
  person,
  people,
  entries,
  admin,
  me,
  busy,
  limitReached,
  add,
  toggleVacation,
  ...props
}) {
  const editable = admin || person.id === me.id;
  return (
    <article
      className={
        "meeting-person" + (person.vacation ? " meeting-person-vacation" : "")
      }
      aria-label={`Activités de ${person.name}`}
    >
      <div className="meeting-entry-head">
        <div className="meeting-person-name">
          {person.vacation ? (
            <span
              className="meeting-vacation-avatar"
              role="img"
              aria-label="En vacances"
            >
              🧑‍🌴
            </span>
          ) : (
            <Avatar p={person} people={people} />
          )}
          <div>
            <h3>
              {person.name}
              {person.vacation && (
                <small className="meeting-vacation-label">En vacances</small>
              )}
            </h3>
            <small className="muted">
              {entries.length
                ? `${entries.length} tâche${entries.length > 1 ? "s" : ""} / activité${entries.length > 1 ? "s" : ""}`
                : "Aucune tâche prévue"}
            </small>
          </div>
        </div>
        {editable && (
          <div className="meeting-person-actions">
            <button
              className="secondary"
              aria-pressed={Boolean(person.vacation)}
              disabled={busy}
              onClick={() => toggleVacation(person)}
            >
              {person.vacation ? "De retour" : "🌴 Vacances"}
            </button>
          </div>
        )}
        {editable && !person.vacation && (
          <button
            className="secondary"
            disabled={busy || limitReached}
            onClick={() => add(person.id)}
          >
            <Plus size={15} />
            Ajouter une tâche
          </button>
        )}
      </div>
      {entries.map((row, index) => (
        <MeetingTask
          key={row.id}
          {...props}
          row={row}
          index={index}
          person={person}
          editable={editable}
          busy={busy}
        />
      ))}
    </article>
  );
}
