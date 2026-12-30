import { Router } from "express";
import { randomUUID } from "node:crypto";
import { list, findItem, put, transaction, db } from "./database.mjs";
import { requireAdmin } from "./auth.mjs";
import { createReviewState } from "../shared/dcr.js";
import { dateValid } from "./task-details.mjs";
const router = Router();
router.get("/api/templates", requireAdmin, (req, res) =>
  res.json(
    list("templates").map(({ tasks, project, ...t }) => ({
      ...t,
      count: tasks.length,
    })),
  ),
);
router.post("/api/templates", requireAdmin, (req, res) => {
  const { name, kind, source } = req.body || {};
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 120 ||
    !["project", "task", "dcr"].includes(kind)
  )
    return res.status(400).json({ error: "Nom ou type de modèle invalide." });
  const project = kind === "task" ? null : findItem("projects", source),
    task = kind === "task" ? findItem("tasks", source) : null;
  const tasks =
    kind === "task"
      ? task
        ? [task]
        : []
      : list("tasks").filter(
          (t) => t.project === source && (kind !== "dcr" || t.dcrId),
        );
  if ((kind !== "task" && !project) || !tasks.length)
    return res
      .status(400)
      .json({ error: "Choisissez une source contenant les tâches attendues." });
  const item = {
    id: randomUUID(),
    name: name.trim(),
    kind,
    project,
    tasks,
    at: new Date().toISOString(),
  };
  put("templates", item);
  res.status(201).json(item);
});
router.delete("/api/templates/:id", requireAdmin, (req, res) => {
  if (!findItem("templates", req.params.id)) return res.sendStatus(404);
  db.prepare("DELETE FROM items WHERE kind='templates' AND id=?").run(
    req.params.id,
  );
  res.sendStatus(204);
});
router.post("/api/templates/:id/apply", requireAdmin, (req, res) => {
  const template = findItem("templates", req.params.id),
    b = req.body || {};
  if (!template) return res.sendStatus(404);
  if (!dateValid(b.date))
    return res.status(400).json({ error: "Date de départ invalide." });
  let project =
    template.kind === "project"
      ? {
          ...template.project,
          id: randomUUID(),
          name: typeof b.name === "string" ? b.name.trim() : "",
          teamId: b.teamId,
        }
      : findItem("projects", b.project);
  if (
    !project ||
    project.archivedAt ||
    !project.name ||
    project.name.length > 120 ||
    !findItem("teams", project.teamId)
  )
    return res.status(400).json({
      error: "Vérifiez le nom du projet, son équipe et le projet cible actif.",
    });
  const dcr =
    template.kind === "dcr" ||
    (template.kind === "project" && template.tasks.some((t) => t.dcrId));
  if (
    dcr &&
    template.kind !== "project" &&
    (list("dcr").some((d) => d.project === project.id) ||
      list("tasks").some((t) => t.project === project.id && t.dcrId))
  )
    return res.status(409).json({ error: "Ce projet possède déjà une DCR." });
  const first =
      (template.kind === "project" && template.project?.startDate) ||
      template.tasks.map((t) => t.date).sort()[0],
    offset = Date.parse(b.date) - Date.parse(first),
    ids = new Map(template.tasks.map((t) => [t.id, randomUUID()]));
  const shift = (date) =>
    new Date(Date.parse(date) + offset).toISOString().slice(0, 10);
  const dcrId = "dcr-" + project.id;
  transaction(() => {
    if (template.kind === "project") {
      if (project.deadline) project.deadline = shift(project.deadline);
      if (project.startDate) project.startDate = shift(project.startDate);
      delete project.archivedAt;
      delete project.archivedBy;
      delete project.status;
      delete project.planningHistory;
      delete project.planningRevision;
      put("projects", project);
    }
    if (dcr) put("dcr", { id: dcrId, project: project.id });
    for (const old of template.tasks) {
      const cycle = old.reviewCycle || (old.dcr ? "full" : "none");
      const task = {
        id: ids.get(old.id),
        project: project.id,
        name: old.name,
        person: "",
        date: shift(old.date),
        status: "todo",
        steps: old.steps.map((s) => ({
          ...s,
          done: false,
          ...(s.date ? { date: shift(s.date) } : {}),
        })),
        reviewCycle: cycle,
        revision: 1,
      };
      if (dcr && (old.dcrId || template.kind === "dcr")) task.dcrId = dcrId;
      if (cycle !== "none") task.dcr = createReviewState(cycle, req.user.id);
      if (old.details)
        task.details = {
          estimate: old.details.estimate || 0,
          blockedReason: "",
          dependencies: (old.details.dependencies || [])
            .filter((id) => ids.has(id))
            .map((id) => ids.get(id)),
          reviews: Object.fromEntries(
            Object.entries(old.details.reviews || {}).map(([round, r]) => [
              round,
              { person: "", contact: "", date: r.date ? shift(r.date) : "" },
            ]),
          ),
        };
      put("tasks", task);
    }
  });
  res.status(201).json({ project: project.id });
});
export default router;
