import { due } from "../tasks";
import React, { useState } from "react";
import { progressOptions, progressValue } from "../../shared/dcr";
import { canModifyTask } from "../../shared/permissions";
import { accountRequest } from "../api";
export default function TaskStatusSelect({ task, me, refresh }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function change(value) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await accountRequest("tasks/" + task.id + "/progress", {
        revision: task.revision,
        value,
      });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="inline-status"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {["soon", "today"].includes(due(task)) && (
        <span className="soon-badge">
          {due(task) === "today" ? "Échéance aujourd’hui" : "Échéance bientôt"}
        </span>
      )}
      {task.blocked && (
        <span
          className="overdue-badge"
          title={task.details?.blockedReason || "En attente des dépendances"}
        >
          Bloquée
        </span>
      )}
      <select
        aria-label={"Statut de " + task.name}
        value={progressValue(task)}
        disabled={busy || !canModifyTask(me, task)}
        onChange={(e) => change(e.target.value)}
      >
        {progressOptions(task).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
