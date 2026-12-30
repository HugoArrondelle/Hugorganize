import planningRoutes from "./planning-routes.mjs";
import leaveRoutes from "./leave-routes.mjs";
import weeklyMeetings from "./weekly-meetings.mjs";
import meetingRoutes from "./meeting-routes.mjs";
import categoryRoutes from "./category-routes.mjs";
import { findCategory } from "./categories.mjs";
import templateRoutes from "./template-routes.mjs";
import taskDetails, { blocked, dateValid } from "./task-details.mjs";
import safetyRoutes from "./safety-routes.mjs";
import { projectColors } from "../shared/colors.js";
import taskProgress from "./task-progress.mjs";
import projectRoutes from "./project-routes.mjs";
import { projectStatus } from "../shared/projects.js";
import { createReviewState, reviewCycles, firstReview } from "../shared/dcr.js";
import { changeCycle } from "./review-cycle.mjs";
import dcrRoutes from "./dcr.mjs";
import teamRoutes from "./team-routes.mjs";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { list, put, findTask, updateTask, findItem, db } from "./database.mjs";
import { externalLinks } from "./auth.mjs";
import {
  isAdmin,
  canSeeProject,
  canEditTask,
  canAssign,
} from "./permissions.mjs";
const app = Router();
app.use(meetingRoutes);
app.use(weeklyMeetings);
app.use(leaveRoutes);
app.use(categoryRoutes);
app.use(safetyRoutes);
app.use(taskDetails);
app.use(templateRoutes);
app.use(dcrRoutes);
app.use(teamRoutes);
app.use(projectRoutes);
app.use(planningRoutes);
app.use(taskProgress);
const label = (v, max = 120) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
app.get("/api/workspace", (req, res) => {
  const allTasks = list("tasks");
  const projects = list("projects")
    .filter((p) => canSeeProject(req.user, p))
    .map((p) => ({ ...p, status: projectStatus(p, allTasks) }));
  const teams = list("teams").filter(
    (t) => isAdmin(req.user) || req.user.teamIds.includes(t.id),
  );
  const people = list("people").filter(
    (p) =>
      isAdmin(req.user) ||
      p.id === req.user.id ||
      p.teamIds?.some((id) => req.user.teamIds.includes(id)),
  );
  const accounts = new Set(
    db
      .prepare("SELECT person FROM accounts")
      .all()
      .map((row) => row.person),
  );
  res.set("Cache-Control", "no-store").json({
    projects,
    categories: list("categories").sort((a, b) =>
      a.name.localeCompare(b.name, "fr"),
    ),
    teams,
    people: people.map((p) => ({ ...p, hasAccount: accounts.has(p.id) })),
    tasks: allTasks
      .filter((t) => projects.some((p) => p.id === t.project))
      .map((t) => ({
        ...t,
        blocked: blocked(t),
        warningDays: projects.find((p) => p.id === t.project).warningDays ?? 3,
        projectArchived: Boolean(
          projects.find((p) => p.id === t.project).archivedAt,
        ),
      })),
    me: req.user,
    externalLinks: externalLinks(req.user.id),
  });
});
app.post("/api/projects", (req, res) => {
  if (!isAdmin(req.user))
    return res
      .status(403)
      .json({ error: "Seul un admin peut créer un projet." });
  const b = req.body || {};
  if (
    !label(b.name) ||
    !label(b.category, 30) ||
    !findCategory(b.category) ||
    (b.warningDays !== undefined &&
      (!Number.isInteger(b.warningDays) ||
        b.warningDays < 0 ||
        b.warningDays > 365)) ||
    (b.deadline !== undefined && b.deadline !== "" && !dateValid(b.deadline)) ||
    (b.startDate !== undefined &&
      b.startDate !== "" &&
      !dateValid(b.startDate)) ||
    (b.startDate && b.deadline && b.startDate > b.deadline) ||
    !Object.hasOwn(projectColors, b.color) ||
    !findItem("teams", b.teamId)
  )
    return res
      .status(400)
      .json({ error: "Renseignez le projet et son équipe." });
  const item = {
    id: randomUUID(),
    name: b.name.trim(),
    category: findCategory(b.category).name,
    warningDays: b.warningDays ?? 3,
    deadline: b.deadline || "",
    startDate: b.startDate || "",
    color: b.color,
    teamId: b.teamId,
  };
  put("projects", item);
  res.status(201).json(item);
});
function validTask(b) {
  return (
    label(b.name) &&
    (!b.reviewCycle || Object.hasOwn(reviewCycles, b.reviewCycle)) &&
    findItem("projects", b.project) &&
    (!b.person || findItem("people", b.person)) &&
    typeof b.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(b.date) &&
    !Number.isNaN(Date.parse(b.date)) &&
    ["todo", "doing", "review", "done"].includes(b.status) &&
    Array.isArray(b.steps) &&
    b.steps.length <= 100 &&
    b.steps.every(
      (s) =>
        s &&
        label(s.name) &&
        typeof s.done === "boolean" &&
        (!s.date ||
          (typeof s.date === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(s.date) &&
            !Number.isNaN(Date.parse(s.date)))),
    )
  );
}
function taskData(b, id, revision) {
  return {
    id,
    name: b.name.trim(),
    project: b.project,
    person: b.person || "",
    date: b.date,
    status: b.status,
    steps: b.steps.map((s) => ({
      name: s.name.trim(),
      done: s.done,
      ...(s.date ? { date: s.date } : {}),
    })),
    revision,
    reviewCycle: b.reviewCycle || "none",
  };
}
app.post("/api/tasks", (req, res) => {
  const b = req.body || {},
    project = findItem("projects", b.project);
  if (!canSeeProject(req.user, project)) return res.sendStatus(404);
  if (project.archivedAt)
    return res
      .status(409)
      .json({ error: "Restaurez le projet avant de modifier ses tâches." });
  if (!isAdmin(req.user) && b.person !== req.user.id)
    return res
      .status(403)
      .json({ error: "Assignez votre nouvelle tâche à votre profil." });
  if (
    !validTask(b) ||
    !canAssign(b.person, project) ||
    (b.reviewCycle && b.reviewCycle !== "none" && b.status === "done") ||
    ((!b.reviewCycle || b.reviewCycle === "none") && b.status === "review")
  )
    return res
      .status(400)
      .json({ error: "Vérifiez la tâche, son cycle et son responsable." });
  const next = changeCycle(null, taskData(b, randomUUID(), 1), req.user.id);
  if (next.dcr && next.status === "review" && firstReview(next) === 2)
    next.dcr.sentAt = new Date().toISOString();
  put("tasks", next);
  res.status(201).json(next);
});
app.put("/api/tasks/:id", (req, res) => {
  const prev = findTask(req.params.id),
    b = req.body || {};
  if (!prev || !canSeeProject(req.user, findItem("projects", prev.project)))
    return res.sendStatus(404);
  if (findItem("projects", prev.project).archivedAt)
    return res
      .status(409)
      .json({ error: "Restaurez le projet avant de modifier ses tâches." });
  if (!canEditTask(req.user, prev))
    return res
      .status(403)
      .json({ error: "Vous pouvez modifier uniquement vos tâches." });
  if (prev.revision !== b.revision)
    return res.status(409).json({
      error: "Cette tâche a changé. Rechargez sa fiche avant de modifier.",
    });
  if (
    !isAdmin(req.user) &&
    (b.person !== req.user.id || b.project !== prev.project)
  )
    return res.status(403).json({
      error:
        "Seul un admin peut réassigner ou déplacer une tâche vers un autre projet.",
    });
  const project = findItem("projects", b.project);
  if (
    !validTask(b) ||
    !canSeeProject(req.user, project) ||
    !canAssign(b.person, project) ||
    project.archivedAt
  )
    return res.status(400).json({ error: "Vérifiez les champs de la tâche." });
  if (
    b.project !== prev.project &&
    (prev.dcrId ||
      prev.details?.dependencies?.length ||
      list("tasks").some((t) => t.details?.dependencies?.includes(prev.id)))
  )
    return res.status(409).json({
      error:
        "Retirez les dépendances avant de déplacer la tâche. Une étape DCR reste dans son projet.",
    });
  const data = taskData(b, prev.id, prev.revision + 1);
  data.reviewCycle =
    b.reviewCycle ?? prev.reviewCycle ?? (prev.dcr ? "full" : "none");
  if (data.reviewCycle === "none" && data.status === "review" && !prev.dcr)
    return res
      .status(400)
      .json({ error: "Choisissez un cycle pour passer en relecture." });
  if (
    prev.status !== data.status &&
    !["todo"].includes(data.status) &&
    blocked(prev)
  )
    return res.status(409).json({
      error:
        "Cette tâche est bloquée. Levez le blocage ou terminez ses dépendances.",
    });
  const next = changeCycle(prev, data, req.user.id);
  if (prev.details) next.details = prev.details;
  if (prev.comments) next.comments = prev.comments;
  if (prev.dcrId) next.dcrId = prev.dcrId;
  updateTask(next);
  res.json(next);
});
app.post("/api/tasks/:id/claim", (req, res) => {
  const task = findTask(req.params.id);
  if (!task || !canSeeProject(req.user, findItem("projects", task.project)))
    return res.sendStatus(404);
  if (findItem("projects", task.project).archivedAt)
    return res.status(409).json({ error: "Ce projet est archivé." });
  if (task.person)
    return res.status(409).json({ error: "Cette tâche est déjà assignée." });
  if (task.revision !== req.body?.revision)
    return res
      .status(409)
      .json({ error: "Cette tâche a changé. Actualisez la page." });
  task.person = req.user.id;
  task.revision++;
  updateTask(task);
  res.json(task);
});
export default app;
