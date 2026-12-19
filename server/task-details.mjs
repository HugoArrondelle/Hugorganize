import { Router } from "express";
import { randomUUID } from "node:crypto";
import {
  list,
  findTask,
  findItem,
  updateTask,
  transaction,
} from "./database.mjs";
import { canEditTask, canSeeProject, canAssign } from "./permissions.mjs";
import { reviewRounds } from "../shared/dcr.js";
const router = Router();
const text = (v, max) => typeof v === "string" && v.length <= max;
export const dateValid = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export function blocked(task) {
  return Boolean(
    task.details?.blockedReason ||
    task.details?.dependencies?.some((id) => findTask(id)?.status !== "done"),
  );
}
function editable(req, res) {
  const task = findTask(req.params.id);
  if (!task || !canSeeProject(req.user, findItem("projects", task.project))) {
    res.sendStatus(404);
    return;
  }
  if (!canEditTask(req.user, task)) {
    res.status(403).json({ error: "Cette tâche est en lecture seule." });
    return;
  }
  if (task.revision !== req.body?.revision) {
    res
      .status(409)
      .json({ error: "La tâche a changé. Actualisez avant d’enregistrer." });
    return;
  }
  return task;
}
router.put("/api/tasks/:id/details", (req, res) => {
  const task = editable(req, res);
  if (!task) return;
  const d = req.body.details,
    project = findItem("projects", task.project);
  if (
    !d ||
    !text(d.blockedReason, 1000) ||
    !Array.isArray(d.dependencies) ||
    d.dependencies.length > 100 ||
    !Number.isFinite(d.estimate) ||
    d.estimate < 0 ||
    d.estimate > 10000 ||
    !d.reviews ||
    typeof d.reviews !== "object" ||
    Array.isArray(d.reviews)
  )
    return res
      .status(400)
      .json({ error: "Vérifiez les informations de suivi." });
  const dependencies = [...new Set(d.dependencies)];
  const reaches = (id, seen = new Set()) => {
    if (id === task.id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return (findTask(id)?.details?.dependencies || []).some((next) =>
      reaches(next, seen),
    );
  };
  if (
    dependencies.some((id) => {
      const other = findTask(id);
      return !other || other.project !== task.project || reaches(id);
    })
  )
    return res.status(400).json({
      error:
        "Dépendance invalide ou circulaire : choisissez une autre tâche du projet.",
    });
  const rounds = reviewRounds(task.reviewCycle || (task.dcr ? "full" : "none")),
    reviews = {};
  for (const [round, plan] of Object.entries(d.reviews)) {
    if (
      !rounds.includes(Number(round)) ||
      !plan ||
      !text(plan.person, 100) ||
      !canAssign(plan.person, project) ||
      !text(plan.contact, 120) ||
      (plan.date && !dateValid(plan.date))
    )
      return res
        .status(400)
        .json({ error: "Relecteur ou échéance de relecture invalide." });
    reviews[round] = {
      person: plan.person,
      contact: plan.contact,
      date: plan.date || "",
    };
  }
  const next = {
    ...task,
    details: {
      blockedReason: d.blockedReason.trim(),
      dependencies,
      estimate: d.estimate,
      reviews,
    },
    revision: task.revision + 1,
  };
  if (next.status === "done" && blocked(next))
    return res
      .status(409)
      .json({ error: "Rouvrez la tâche avant de la déclarer bloquée." });
  updateTask(next);
  res.json(next);
});
router.post("/api/tasks/:id/comments", (req, res) => {
  const task = editable(req, res);
  if (!task) return;
  const { body, url } = req.body;
  if (!text(body, 4000) || !body.trim() || (url !== undefined && url !== ""))
    return res
      .status(400)
      .json({
        error:
          "Ajoutez un commentaire texte. Les liens documentaires ne sont plus proposés.",
      });
  const next = {
    ...task,
    comments: [
      ...(task.comments || []),
      {
        id: randomUUID(),
        actor: req.user.id,
        name: req.user.name,
        at: new Date().toISOString(),
        body: body.trim(),
        url: "",
      },
    ],
    revision: task.revision + 1,
  };
  updateTask(next);
  res.json(next);
});
function editableComment(req, res) {
  const task = findTask(req.params.id),
    project = task && findItem("projects", task.project);
  if (!task || !canSeeProject(req.user, project)) {
    res.sendStatus(404);
    return;
  }
  const comment = task.comments?.find((c) => c.id === req.params.comment);
  if (!comment) {
    res.sendStatus(404);
    return;
  }
  if (
    project.archivedAt ||
    (req.user.role !== "admin" && comment.actor !== req.user.id)
  ) {
    res
      .status(403)
      .json({
        error:
          "Seuls l’auteur du commentaire et les admins peuvent le modifier ou le supprimer, sur un projet actif.",
      });
    return;
  }
  if (task.revision !== req.body?.revision) {
    res
      .status(409)
      .json({
        error:
          "La tâche a changé. Actualisez avant de modifier ce commentaire.",
      });
    return;
  }
  return { task, comment };
}
router.put("/api/tasks/:id/comments/:comment", (req, res) => {
  const found = editableComment(req, res);
  if (!found) return;
  if (
    !text(req.body.body, 4000) ||
    !req.body.body.trim() ||
    (req.body.url !== undefined && req.body.url !== "")
  )
    return res
      .status(400)
      .json({
        error: "Saisissez un commentaire texte de 1 à 4000 caractères.",
      });
  const { task, comment } = found;
  const next = {
    ...task,
    comments: task.comments.map((c) =>
      c.id === comment.id
        ? {
            ...c,
            body: req.body.body.trim(),
            url: "",
            editedAt: new Date().toISOString(),
            editedBy: req.user.id,
          }
        : c,
    ),
    revision: task.revision + 1,
  };
  updateTask(next);
  res.json(next);
});
router.delete("/api/tasks/:id/comments/:comment", (req, res) => {
  const found = editableComment(req, res);
  if (!found) return;
  const { task, comment } = found;
  const next = {
    ...task,
    comments: task.comments.filter((c) => c.id !== comment.id),
    revision: task.revision + 1,
  };
  updateTask(next);
  res.sendStatus(204);
});
router.post("/api/tasks/bulk", (req, res) => {
  const { items, operation, value } = req.body || {};
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 100 ||
    new Set(items.map((i) => i.id)).size !== items.length ||
    !["assign", "deadline", "project"].includes(operation)
  )
    return res
      .status(400)
      .json({ error: "Sélectionnez de 1 à 100 tâches et une action." });
  const tasks = items.map((i) => findTask(i.id));
  if (tasks.some((t) => !t || !canEditTask(req.user, t)))
    return res
      .status(403)
      .json({ error: "Vous ne pouvez modifier que vos tâches actives." });
  if (tasks.some((t, i) => t.revision !== items[i].revision))
    return res
      .status(409)
      .json({ error: "Certaines tâches ont changé. Actualisez la sélection." });
  if (operation !== "deadline" && req.user.role !== "admin")
    return res.sendStatus(403);
  if (operation === "deadline" && !dateValid(value))
    return res.status(400).json({ error: "Date invalide." });
  if (
    operation === "assign" &&
    tasks.some((t) => !canAssign(value, findItem("projects", t.project)))
  )
    return res.status(400).json({
      error: "Le responsable doit appartenir aux équipes concernées.",
    });
  const target = operation === "project" ? findItem("projects", value) : null;
  if (
    operation === "project" &&
    (!target ||
      target.archivedAt ||
      tasks.some(
        (t) =>
          t.dcrId ||
          t.details?.dependencies?.length ||
          list("tasks").some((x) => x.details?.dependencies?.includes(t.id)) ||
          !canAssign(t.person, target),
      ))
  )
    return res.status(400).json({
      error:
        "Déplacement impossible : vérifiez l’équipe, les responsables, les dépendances et les tâches DCR.",
    });
  transaction(() => {
    for (const t of tasks)
      updateTask({
        ...t,
        [{ assign: "person", deadline: "date", project: "project" }[operation]]:
          value,
        revision: t.revision + 1,
      });
  });
  res.json({ count: tasks.length });
});
export default router;
