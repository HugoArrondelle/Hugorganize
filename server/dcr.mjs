import { blocked } from "./task-details.mjs";
import {
  canEditTask,
  canSeeProject,
  canAssign,
  isAdmin,
} from "./permissions.mjs";
import { findItem } from "./database.mjs";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { findTask, has, put, transaction, updateTask } from "./database.mjs";
import {
  actions,
  lastReview,
  stages,
  nextReviewPosition,
  reviewCycles,
  createReviewState,
} from "../shared/dcr.js";
const router = Router();
const text = (v, max = 120) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const member = (id) => text(id) && has("people", id);
const validDate = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
router.post("/api/projects/:id/dcr", (req, res) => {
  const project = req.params.id,
    { manager, items } = req.body || {};
  const projectData = findItem("projects", project);
  if (!canSeeProject(req.user, projectData)) return res.sendStatus(404);
  if (projectData.archivedAt)
    return res.status(409).json({ error: "Ce projet est archivé." });
  if (!isAdmin(req.user))
    return res.status(403).json({ error: "Seul un admin peut créer une DCR." });
  if (
    !member(manager) ||
    !canAssign(manager, projectData) ||
    !Array.isArray(items) ||
    items.length !== stages.length ||
    !items.every(
      (i) =>
        i &&
        member(i.person) &&
        canAssign(i.person, projectData) &&
        validDate(i.date) &&
        (i.reviewCycle === undefined ||
          Object.hasOwn(reviewCycles, i.reviewCycle)),
    )
  )
    return res.status(400).json({
      error: "Indiquez un rédacteur et une échéance pour chaque étape.",
    });
  const id = "dcr-" + project;
  if (has("dcr", id))
    return res.status(409).json({ error: "Ce projet possède déjà une DCR." });
  transaction(() => {
    put("dcr", { id, project });
    stages.forEach((name, index) =>
      put("tasks", {
        id: randomUUID(),
        project,
        name,
        person: items[index].person,
        date: items[index].date,
        status: "todo",
        steps: [],
        revision: 1,
        dcrId: id,
        reviewCycle: items[index].reviewCycle || "full",
        ...(items[index].reviewCycle === "none"
          ? {}
          : {
              dcr: createReviewState(
                items[index].reviewCycle || "full",
                manager,
              ),
            }),
      }),
    );
  });
  res.sendStatus(201);
});
router.post("/api/tasks/:id/review-position", (req, res) => {
  const task = findTask(req.params.id),
    b = req.body || {};
  if (
    !task?.dcr ||
    !canSeeProject(req.user, findItem("projects", task.project))
  )
    return res.sendStatus(404);
  if (!canEditTask(req.user, task))
    return res
      .status(403)
      .json({ error: "Vous pouvez modifier uniquement vos tâches." });
  b.actor = req.user.id;
  if (task.revision !== b.revision)
    return res
      .status(409)
      .json({ error: "Cette étape a changé. Actualisez le tableau." });
  const current =
    task.status === "done"
      ? 5
      : task.status === "review"
        ? task.dcr.round + 1
        : 0;
  if (
    !member(b.actor) ||
    !Number.isInteger(b.target) ||
    b.target !== nextReviewPosition(task) ||
    b.target > 5
  )
    return res
      .status(400)
      .json({ error: "Déplacez le document vers la prochaine relecture." });
  const d = task.dcr;
  if (
    b.target === 5 &&
    !isAdmin(req.user) &&
    ![d.manager, task.person].includes(b.actor)
  )
    return res
      .status(403)
      .json({ error: "Clôture réservée au responsable et au rédacteur." });
  const at = new Date().toISOString();
  d.history.push({
    action: "move",
    actor: b.actor,
    at,
    from: current,
    to: b.target,
    round: d.round,
    reviewer: d.reviewer,
  });
  task.status = b.target === 5 ? "done" : "review";
  d.round = Math.min(b.target - 1, 3);
  d.phase = "reading";
  d.newTag = false;
  if (b.target === 3 && !d.sentAt) d.sentAt = at;
  d.reviewer = "";
  task.revision++;
  if (blocked(task))
    return res
      .status(409)
      .json({ error: "Levez le blocage avant de faire avancer cette tâche." });
  updateTask(task);
  res.json(task);
});
router.post("/api/tasks/:id/review", (req, res) => {
  const task = findTask(req.params.id),
    b = req.body || {};
  if (
    !task?.dcr ||
    !canSeeProject(req.user, findItem("projects", task.project))
  )
    return res.sendStatus(404);
  if (!canEditTask(req.user, task))
    return res
      .status(403)
      .json({ error: "Vous pouvez modifier uniquement vos tâches." });
  b.actor = req.user.id;
  if (task.revision !== b.revision)
    return res
      .status(409)
      .json({ error: "Cette étape a changé. Rouvrez sa fiche." });
  const d = task.dcr;
  if (!actions(task).includes(b.action) || !member(b.actor))
    return res
      .status(400)
      .json({ error: "Transition indisponible pour cette étape." });
  if (
    b.action === "close" &&
    !isAdmin(req.user) &&
    ![d.manager, task.person].includes(b.actor)
  )
    return res.status(403).json({
      error: "Le responsable ou le rédacteur doit enregistrer l’accord final.",
    });
  const event = {
    action: b.action,
    actor: b.actor,
    at: new Date().toISOString(),
    round: d.round,
    tag: d.tag,
    reviewer: d.reviewer,
  };
  if (b.action === "submit" || b.action === "send") {
    if (
      b.reviewer &&
      (!text(b.reviewer) || (d.round < 2 && !member(b.reviewer)))
    )
      return res.status(400).json({ error: "Indiquez un relecteur valide." });
    d.reviewer = event.reviewer =
      b.reviewer?.trim() || (d.round < 2 ? b.actor : "Client");
    d.phase = "reading";
    d.newTag = false;
    task.status = "review";
    if (b.action === "send") d.sentAt = event.at;
  } else if (b.action === "remarks" || b.action === "resolve") {
    if (!text(b.note, 2000))
      return res
        .status(400)
        .json({ error: "Précisez les remarques ou les corrections validées." });
    event.note = b.note.trim();
    d.phase = b.action === "remarks" ? "corrections" : "ready";
    d.newTag = true;
    if (b.action === "resolve" && d.round < lastReview(task)) {
      d.round++;
      d.reviewer = "";
    }
  } else if (b.action === "approve") {
    d.round++;
    d.phase = "ready";
    d.reviewer = "";
  } else if (b.action === "close") task.status = "done";
  else task.status = b.action === "start" ? "doing" : "todo";
  d.history.push(event);
  task.revision++;
  if (blocked(task))
    return res
      .status(409)
      .json({ error: "Levez le blocage avant de faire avancer cette tâche." });
  updateTask(task);
  res.json(task);
});
export default router;
