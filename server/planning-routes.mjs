import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "./auth.mjs";
import {
  list,
  findItem,
  saveItem,
  updateTask,
  transaction,
} from "./database.mjs";
import { planningChanges, planningExpected } from "../shared/planning.js";
const router = Router();
router.post("/api/projects/:id/planning-shifts", requireAdmin, (req, res) => {
  const project = findItem("projects", req.params.id),
    b = req.body || {};
  if (!project) return res.sendStatus(404);
  if (project.archivedAt)
    return res
      .status(409)
      .json({ error: "Restaurez le projet avant de décaler son planning." });
  if (
    !Number.isInteger(b.days) ||
    !b.days ||
    Math.abs(b.days) > 365 ||
    typeof b.reason !== "string" ||
    !b.reason.trim() ||
    b.reason.length > 2000 ||
    !b.scope ||
    ["project", "tasks", "reviews"].some((k) => typeof b.scope[k] !== "boolean")
  )
    return res.status(400).json({
      error:
        "Indiquez un décalage de 1 à 365 jours, un motif et les échéances concernées.",
    });
  const tasks = list("tasks").filter((t) => t.project === project.id),
    expected = planningExpected(project, tasks);
  if (
    !b.expected ||
    b.expected.deadline !== expected.deadline ||
    (b.expected.startDate || "") !== expected.startDate ||
    b.expected.revision !== expected.revision ||
    JSON.stringify(b.expected.tasks) !== JSON.stringify(expected.tasks)
  )
    return res.status(409).json({
      error:
        "Le planning ou une tâche a changé. Rechargez l’aperçu avant de confirmer.",
    });
  let changes;
  try {
    changes = planningChanges(project, tasks, b.days, b.scope);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  if (!changes.length)
    return res
      .status(400)
      .json({ error: "Aucune échéance à décaler dans cette sélection." });
  const entry = {
    id: randomUUID(),
    days: b.days,
    reason: b.reason.trim(),
    scope: {
      project: b.scope.project,
      tasks: b.scope.tasks,
      reviews: b.scope.reviews,
    },
    at: new Date().toISOString(),
    actorId: req.user.id,
    actorName: req.user.name,
    changes,
  };
  const next = {
    ...project,
    planningRevision: (project.planningRevision || 0) + 1,
    planningHistory: [...(project.planningHistory || []), entry],
  };
  transaction(() => {
    const changed = new Map();
    for (const change of changes) {
      if (change.kind === "project") {
        next.deadline = change.after;
        continue;
      }
      if (!changed.has(change.taskId))
        changed.set(
          change.taskId,
          structuredClone(tasks.find((t) => t.id === change.taskId)),
        );
      const task = changed.get(change.taskId);
      if (change.kind === "task") task.date = change.after;
      if (change.kind === "step") task.steps[change.index].date = change.after;
      if (change.kind === "review")
        task.details.reviews[change.round].date = change.after;
    }
    for (const task of changed.values()) {
      task.revision = (task.revision || 0) + 1;
      updateTask(task);
    }
    saveItem("projects", next);
  });
  res.json({ project: next, entry });
});
export default router;
