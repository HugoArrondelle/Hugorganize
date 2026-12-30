import { findCategory } from "./categories.mjs";
import { dateValid } from "./task-details.mjs";
import { moveToTrash } from "./safety-routes.mjs";
import { projectColors } from "../shared/colors.js";
import { randomUUID } from "node:crypto";
import { createReviewState } from "../shared/dcr.js";
import { canAssign } from "./permissions.mjs";
import { Router } from "express";
import { list, findItem, saveItem, transaction, put, db } from "./database.mjs";
import { requireAdmin } from "./auth.mjs";
import { projectStatus } from "../shared/projects.js";
const router = Router();
router.put("/api/projects/:id/settings", requireAdmin, (req, res) => {
  const p = findItem("projects", req.params.id),
    b = req.body || {};
  if (!p) return res.sendStatus(404);
  if (p.archivedAt)
    return res
      .status(409)
      .json({ error: "Restaurez le projet avant de modifier ses paramètres." });
  if (
    typeof b.category !== "string" ||
    !b.category.trim() ||
    !findCategory(b.category) ||
    b.category.length > 30 ||
    !Number.isInteger(b.warningDays) ||
    b.warningDays < 0 ||
    b.warningDays > 365
  )
    return res.status(400).json({
      error:
        "Indiquez une catégorie et un délai d’alerte entre 0 et 365 jours.",
    });
  if (
    b.previous &&
    (b.previous.category !== p.category ||
      b.previous.warningDays !== (p.warningDays ?? 3))
  )
    return res
      .status(409)
      .json({ error: "Les paramètres ont changé. Rouvrez ce formulaire." });
  const next = {
    ...p,
    category: findCategory(b.category).name,
    warningDays: b.warningDays,
  };
  saveItem("projects", next);
  res.json(next);
});
router.put("/api/projects/:id/deadline", requireAdmin, (req, res) => {
  const project = findItem("projects", req.params.id);
  if (!project) return res.sendStatus(404);
  if (project.archivedAt)
    return res
      .status(409)
      .json({ error: "Restaurez le projet avant de modifier son échéance." });
  const b = req.body || {};
  const startDate =
    b.startDate === undefined ? project.startDate || "" : b.startDate;
  if (
    (b.deadline !== "" && !dateValid(b.deadline)) ||
    (startDate !== "" && !dateValid(startDate)) ||
    (startDate && b.deadline && startDate > b.deadline)
  )
    return res
      .status(400)
      .json({
        error:
          "Vérifiez les dates : le début doit précéder ou être égal à l’échéance du projet.",
      });
  if (
    (b.previousDeadline !== undefined &&
      b.previousDeadline !== (project.deadline || "")) ||
    (b.previousStartDate !== undefined &&
      b.previousStartDate !== (project.startDate || ""))
  )
    return res.status(409).json({
      error: "L’échéance a changé. Fermez puis rouvrez ce formulaire.",
    });
  const next = { ...project, deadline: b.deadline, startDate };
  saveItem("projects", next);
  res.json(next);
});
router.delete("/api/tasks/:id", requireAdmin, (req, res) => {
  const task = findItem("tasks", req.params.id);
  if (!task) return res.sendStatus(404);
  moveToTrash("tasks", task, req.user);
  res.sendStatus(204);
});
router.delete("/api/projects/:id", requireAdmin, (req, res) => {
  const project = findItem("projects", req.params.id);
  if (!project) return res.sendStatus(404);
  moveToTrash("projects", project, req.user);
  res.sendStatus(204);
});
router.put("/api/projects/:id/color", requireAdmin, (req, res) => {
  const project = findItem("projects", req.params.id);
  if (!project) return res.sendStatus(404);
  if (!Object.hasOwn(projectColors, req.body?.color))
    return res.status(400).json({ error: "Couleur invalide." });
  saveItem("projects", { ...project, color: req.body.color });
  res.sendStatus(204);
});
router.put("/api/projects/:id/name", requireAdmin, (req, res) => {
  const project = findItem("projects", req.params.id);
  if (!project) return res.sendStatus(404);
  if (project.archivedAt)
    return res
      .status(409)
      .json({ error: "Restaurez le projet avant de le renommer." });
  const name = req.body?.name;
  if (typeof name !== "string" || !name.trim() || name.length > 120)
    return res
      .status(400)
      .json({ error: "Saisissez un nom de projet de 1 à 120 caractères." });
  const next = { ...project, name: name.trim() };
  saveItem("projects", next);
  res.json({ ...next, status: projectStatus(next, list("tasks")) });
});
router.post("/api/projects/archive-completed", requireAdmin, (req, res) => {
  let count = 0;
  transaction(() => {
    const tasks = list("tasks");
    for (const project of list("projects")) {
      if (projectStatus(project, tasks) !== "completed") continue;
      saveItem("projects", {
        ...project,
        archivedAt: new Date().toISOString(),
        archivedBy: req.user.id,
      });
      count++;
    }
  });
  res.json({ count });
});
router.post("/api/projects/:id/archive", requireAdmin, (req, res) => {
  const project = findItem("projects", req.params.id);
  if (!project) return res.sendStatus(404);
  if (typeof req.body?.archived !== "boolean")
    return res
      .status(400)
      .json({ error: "Indiquez si le projet doit être archivé ou restauré." });
  let next;
  transaction(() => {
    if (req.body.archived) {
      if (project.archivedAt) {
        next = project;
        return;
      }
      if (projectStatus(project, list("tasks")) !== "completed") return;
      next = {
        ...project,
        archivedAt: new Date().toISOString(),
        archivedBy: req.user.id,
      };
    } else {
      next = { ...project };
      delete next.archivedAt;
      delete next.archivedBy;
    }
    saveItem("projects", next);
  });
  if (!next)
    return res.status(409).json({
      error:
        "Toutes les tâches du projet doivent être closes avant l’archivage.",
    });
  res.json({ ...next, status: projectStatus(next, list("tasks")) });
});
router.post("/api/projects/:id/copy", requireAdmin, (req, res) => {
  const source = findItem("projects", req.params.id),
    b = req.body || {};
  if (!source) return res.sendStatus(404);
  if (
    typeof b.name !== "string" ||
    !b.name.trim() ||
    b.name.length > 120 ||
    !findItem("teams", b.teamId) ||
    typeof b.startDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(b.startDate) ||
    !Number.isFinite(Date.parse(b.startDate)) ||
    new Date(b.startDate).toISOString().slice(0, 10) !== b.startDate ||
    typeof b.keepPeople !== "boolean"
  )
    return res
      .status(400)
      .json({ error: "Vérifiez le nom, l’équipe et la date de départ." });
  const items = list("tasks").filter((t) => t.project === source.id);
  const first =
    source.startDate || items.map((t) => t.date).sort()[0] || b.startDate;
  const offset = Date.parse(b.startDate) - Date.parse(first);
  function shift(date) {
    return new Date(Date.parse(date) + offset).toISOString().slice(0, 10);
  }
  const project = {
    id: randomUUID(),
    name: b.name.trim(),
    category: source.category,
    warningDays: source.warningDays ?? 3,
    color: source.color,
    teamId: b.teamId,
    deadline: source.deadline ? shift(source.deadline) : "",
    startDate: source.startDate ? shift(source.startDate) : "",
  };
  const isDcr = (t) => Boolean(t.dcrId || (t.dcr && !t.reviewCycle));
  const dcrId = "dcr-" + project.id;
  transaction(() => {
    put("projects", project);
    if (list("dcr").some((d) => d.project === source.id) || items.some(isDcr))
      put("dcr", { id: dcrId, project: project.id });
    for (const old of items) {
      const cycle = old.reviewCycle || (old.dcr ? "full" : "none");
      const person =
        b.keepPeople && canAssign(old.person, project) ? old.person : "";
      const manager =
        b.keepPeople && old.dcr?.manager && canAssign(old.dcr.manager, project)
          ? old.dcr.manager
          : req.user.id;
      put("tasks", {
        id: randomUUID(),
        project: project.id,
        name: old.name,
        person,
        date: shift(old.date),
        status: "todo",
        steps: old.steps.map((step) => ({
          name: step.name,
          done: false,
          ...(step.date ? { date: shift(step.date) } : {}),
        })),
        reviewCycle: cycle,
        revision: 1,
        ...(isDcr(old) ? { dcrId } : {}),
        ...(cycle !== "none" ? { dcr: createReviewState(cycle, manager) } : {}),
      });
    }
  });
  res
    .status(201)
    .json({ ...project, status: projectStatus(project, list("tasks")) });
});
export default router;
