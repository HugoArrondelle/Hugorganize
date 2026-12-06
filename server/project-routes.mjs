import { Router } from "express";
import { list, findItem, saveItem, transaction } from "./database.mjs";
import { requireAdmin } from "./auth.mjs";
import { projectStatus } from "../shared/projects.js";
const router = Router();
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
    return res
      .status(409)
      .json({
        error:
          "Toutes les tâches du projet doivent être closes avant l’archivage.",
      });
  res.json({ ...next, status: projectStatus(next, list("tasks")) });
});
export default router;
