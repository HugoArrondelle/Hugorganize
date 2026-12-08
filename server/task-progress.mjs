import { blocked } from "./task-details.mjs";
import { Router } from "express";
import { findTask, findItem, updateTask } from "./database.mjs";
import { canEditTask, canSeeProject } from "./permissions.mjs";
import { createReviewState, reviewRounds } from "../shared/dcr.js";
const router = Router();
router.post("/api/tasks/:id/progress", (req, res) => {
  const task = findTask(req.params.id),
    b = req.body || {};
  if (!task || !canSeeProject(req.user, findItem("projects", task.project)))
    return res.sendStatus(404);
  if (!canEditTask(req.user, task))
    return res.status(403).json({ error: "Cette tâche est en lecture seule." });
  if (task.revision !== b.revision)
    return res
      .status(409)
      .json({ error: "Cette tâche a changé. Actualisez la vue." });
  if (b.value !== "todo" && blocked(task))
    return res
      .status(409)
      .json({
        error:
          "Cette tâche est bloquée. Levez le blocage ou terminez ses dépendances.",
      });
  const cycle = task.reviewCycle || (task.dcr ? "full" : "none"),
    rounds = reviewRounds(cycle);
  const options = [
    "todo",
    "doing",
    "done",
    ...rounds.map((r) => "review:" + r),
  ];
  if (!options.includes(b.value))
    return res
      .status(400)
      .json({ error: "Ce statut ne correspond pas au cycle de relecture." });
  const history = [...(task.dcr?.history || task.reviewHistory || [])],
    at = new Date().toISOString();
  const restart = Boolean(task.dcr && ["todo", "doing"].includes(b.value));
  const round = b.value.startsWith("review:")
    ? Number(b.value.split(":")[1])
    : null;
  const completedRounds =
    b.value === "done"
      ? rounds
      : round === null
        ? []
        : rounds.filter((r) => r < round);
  history.push({
    action: restart ? "restart" : "progress",
    actor: req.user.id,
    at,
    value: b.value,
    completedRounds,
  });
  if (task.dcr) {
    const prior = task.dcr;
    task.dcr = { ...createReviewState(cycle, prior.manager), history };
    if (!restart) {
      task.dcr.sentAt = round !== null && round < 2 ? null : prior.sentAt;
      task.dcr.round = round ?? rounds.at(-1);
      task.dcr.phase = "reading";
      task.dcr.reviewer = prior.round === round ? prior.reviewer : "";
      if (round !== null && round >= 2 && !task.dcr.sentAt)
        task.dcr.sentAt = at;
    }
  } else task.reviewHistory = history;
  task.status = round === null ? b.value : "review";
  task.revision++;
  updateTask(task);
  res.json(task);
});
export default router;
