import { reviewRounds } from "./dcr.js";
export function taskProgress(task) {
  if (task.status === "done") return 100;
  if (task.status === "todo") return 0;
  const rounds = reviewRounds(task.reviewCycle || (task.dcr ? "full" : "none"));
  if (task.status === "review") {
    const index = Math.max(0, rounds.indexOf(task.dcr?.round));
    return Math.round(60 + (35 * index) / Math.max(1, rounds.length));
  }
  const steps = task.steps || [],
    fraction = steps.length
      ? steps.filter((s) => s.done).length / steps.length
      : 0;
  return Math.round(20 + (rounds.length ? 40 : 70) * fraction);
}
export function projectProgress(tasks) {
  return tasks.length
    ? Math.min(
        tasks.every((t) => t.status === "done") ? 100 : 99,
        Math.round(
          tasks.reduce((sum, t) => sum + taskProgress(t), 0) / tasks.length,
        ),
      )
    : 0;
}
