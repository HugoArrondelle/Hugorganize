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
  tasks,
  update,
  remove,
  openTask,
}) {
  const [expanded, setExpanded] = useState(false);
  const label = `${person.name}, tâche ${index + 1}`;
  return (
    <div className="meeting-task">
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
  ...props
}) {
  const editable = admin || person.id === me.id;
  return (
    <article
      className="meeting-person"
      aria-label={`Activités de ${person.name}`}
    >
      <div className="meeting-entry-head">
        <div className="meeting-person-name">
          <Avatar p={person} people={people} />
          <div>
            <h3>{person.name}</h3>
            <small className="muted">
              {entries.length
                ? `${entries.length} tâche${entries.length > 1 ? "s" : ""} / activité${entries.length > 1 ? "s" : ""}`
                : "Aucune tâche prévue"}
            </small>
          </div>
        </div>
        {editable && (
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
