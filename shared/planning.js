import { reviewRounds, reviews } from "./dcr.js";
export const planningDateValid = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
export function shiftPlanningDate(value, days) {
  if (!planningDateValid(value) || !Number.isInteger(days)) return null;
  const date = new Date(Date.parse(value) + days * 86400000);
  if (!Number.isFinite(date.getTime())) return null;
  const result = date.toISOString().slice(0, 10);
  return planningDateValid(result) ? result : null;
}
export function planningChanges(project, tasks, days, scope) {
  const changes = [];
  function add(kind, name, before, extra = {}) {
    if (!before) return;
    const after = shiftPlanningDate(before, days);
    if (!after)
      throw Error("Le décalage produit une date hors des limites autorisées.");
    changes.push({ kind, name, before, after, ...extra });
  }
  if (scope.project) {
    if (
      project.startDate &&
      project.deadline &&
      shiftPlanningDate(project.deadline, days) < project.startDate
    )
      throw Error(
        "La nouvelle échéance précède le début du projet. Modifiez les dates du projet avant de confirmer.",
      );
    add("project", "Échéance du projet", project.deadline);
  }
  for (const task of tasks) {
    if (task.project !== project.id || task.status === "done") continue;
    if (scope.tasks) {
      add("task", task.name, task.date, { taskId: task.id });
      (task.steps || []).forEach((step, index) => {
        if (!step.done)
          add("step", task.name + " · " + step.name, step.date, {
            taskId: task.id,
            index,
          });
      });
    }
    if (scope.reviews) {
      const rounds = reviewRounds(
        task.reviewCycle || (task.dcr ? "full" : "none"),
      );
      const current = task.dcr?.round ?? rounds[0];
      for (const round of rounds.filter((r) => r >= current))
        add(
          "review",
          task.name + " · " + reviews[round],
          task.details?.reviews?.[round]?.date,
          { taskId: task.id, round },
        );
    }
  }
  return changes;
}
export const planningExpected = (project, tasks) => ({
  deadline: project.deadline || "",
  startDate: project.startDate || "",
  revision: project.planningRevision || 0,
  tasks: tasks
    .filter((t) => t.project === project.id)
    .map((t) => ({ id: t.id, revision: t.revision }))
    .sort((a, b) => a.id.localeCompare(b.id)),
});
export function validPlanningHistory(project) {
  if (
    project.planningRevision !== undefined &&
    (!Number.isInteger(project.planningRevision) ||
      project.planningRevision < 0)
  )
    return false;
  if (project.planningHistory === undefined) return true;
  return (
    Array.isArray(project.planningHistory) &&
    project.planningHistory.every(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        Number.isInteger(entry.days) &&
        entry.days !== 0 &&
        Math.abs(entry.days) <= 365 &&
        typeof entry.reason === "string" &&
        !!entry.reason.trim() &&
        entry.reason.length <= 2000 &&
        typeof entry.actorId === "string" &&
        typeof entry.actorName === "string" &&
        typeof entry.at === "string" &&
        Number.isFinite(Date.parse(entry.at)) &&
        Array.isArray(entry.changes) &&
        entry.changes.length > 0 &&
        entry.changes.every(
          (c) =>
            c &&
            ["project", "task", "step", "review"].includes(c.kind) &&
            typeof c.name === "string" &&
            planningDateValid(c.before) &&
            planningDateValid(c.after) &&
            c.after === shiftPlanningDate(c.before, entry.days) &&
            (c.kind === "project" || typeof c.taskId === "string") &&
            (c.kind !== "step" ||
              (Number.isInteger(c.index) && c.index >= 0)) &&
            (c.kind !== "review" || [0, 1, 2, 3].includes(c.round)),
        ),
    )
  );
}
