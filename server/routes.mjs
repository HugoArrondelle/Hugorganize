import { createReviewState, reviewCycles } from "../shared/dcr.js";
import dcrRoutes from "./dcr.mjs";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { list, put, has, findTask, updateTask } from "./database.mjs";
const app = Router();
app.use(dcrRoutes);
const label = (v, max = 120) =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;
app.get("/api/workspace", (_, res) =>
  res.set("Cache-Control", "no-store").json({
    projects: list("projects"),
    people: list("people"),
    tasks: list("tasks"),
  }),
);
app.post("/api/:kind", (req, res) => {
  const { kind } = req.params,
    b = req.body || {},
    id = randomUUID();
  let item;
  if (kind === "people" && label(b.name, 60))
    item = { id, name: b.name.trim() };
  if (
    kind === "projects" &&
    label(b.name) &&
    label(b.category, 30) &&
    ["coral", "mint", "violet"].includes(b.color)
  )
    item = {
      id,
      name: b.name.trim(),
      category: b.category.trim(),
      color: b.color,
    };
  if (kind === "tasks" && validTask(b)) item = taskData(b, id, 1);
  if (!item)
    return res
      .status(400)
      .json({ error: "Vérifiez les champs du formulaire." });
  put(kind, item);
  res.status(201).json(item);
});
function validTask(b) {
  return (
    label(b.name) &&
    (b.reviewCycle === undefined ||
      Object.hasOwn(reviewCycles, b.reviewCycle)) &&
    (!b.reviewCycle ||
      b.reviewCycle === "none" ||
      (label(b.manager) && has("people", b.manager) && b.status !== "done")) &&
    (b.reviewCycle !== "none" || b.status !== "review") &&
    has("projects", b.project) &&
    (!b.person || has("people", b.person)) &&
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
    ...(b.reviewCycle !== undefined ? { reviewCycle: b.reviewCycle } : {}),
    ...(b.reviewCycle && b.reviewCycle !== "none"
      ? {
          dcr: {
            ...createReviewState(b.reviewCycle, b.manager),
            phase: b.status === "review" ? "reading" : "ready",
          },
        }
      : {}),
  };
}
app.put("/api/tasks/:id", (req, res) => {
  const prev = findTask(req.params.id);
  if (!prev) return res.sendStatus(404);
  if (prev.dcr)
    return res
      .status(400)
      .json({ error: "Utilisez le suivi de relecture de cette étape." });
  const b = req.body;
  if (prev.revision !== b.revision)
    return res.status(409).json({
      error:
        "Cette tâche a changé. Fermez la fenêtre puis rouvrez-la pour voir la dernière version.",
    });
  if (!validTask(b))
    return res.status(400).json({ error: "Vérifiez les champs de la tâche." });
  const next = {
    ...taskData(b, prev.id, prev.revision + 1),
    ...(prev.dcrId ? { dcrId: prev.dcrId } : {}),
  };
  updateTask(next);
  res.json(next);
});
export default app;
