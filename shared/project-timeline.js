import { projectStatus } from "./projects.js";
import { projectProgress } from "./progress.js";
import { planningDateValid } from "./planning.js";
export function projectTimelineRows(projects, tasks) {
  return projects
    .filter((project) => projectStatus(project, tasks) === "active")
    .map((project) => {
      const items = tasks.filter((task) => task.project === project.id),
        dates = [
          project.deadline,
          ...items.flatMap((task) => [
            task.date,
            ...(task.steps || []).map((s) => s.date),
            ...Object.values(task.details?.reviews || {}).map((r) => r.date),
          ]),
        ]
          .filter(planningDateValid)
          .sort();
      const explicitStart = planningDateValid(project.startDate)
        ? project.startDate
        : null;
      const explicitEnd = planningDateValid(project.deadline)
        ? project.deadline
        : null;
      const start = explicitStart || dates[0] || null;
      const end =
        explicitEnd ||
        [dates.at(-1), start].filter(Boolean).sort().at(-1) ||
        null;
      return {
        project,
        start,
        end,
        explicitStart: Boolean(explicitStart),
        explicitEnd: Boolean(explicitEnd),
        endKnown: Boolean(
          explicitEnd || (dates.at(-1) && dates.at(-1) >= start),
        ),
        deadline: planningDateValid(project.deadline) ? project.deadline : null,
        progress: projectProgress(items),
        people: [...new Set(items.map((t) => t.person).filter(Boolean))],
      };
    })
    .sort(
      (a, b) =>
        (a.start || "9999").localeCompare(b.start || "9999") ||
        a.project.name.localeCompare(b.project.name, "fr"),
    );
}
export function timelineAxis(rows, mode = "auto") {
  const dates = rows
    .flatMap((row) => (row.start ? [row.start, row.end] : []))
    .sort();
  if (!dates.length) return null;
  const first = new Date(dates[0] + "T00:00:00Z"),
    last = new Date(dates.at(-1) + "T00:00:00Z"),
    duration = (last - first) / 86400000;
  const unit =
    mode === "auto"
      ? duration > 365 * 3
        ? "years"
        : duration > 365
          ? "quarters"
          : "months"
      : mode;
  const step = { months: 1, quarters: 3, years: 12 }[unit] || 1;
  const start = new Date(first);
  start.setUTCDate(1);
  start.setUTCMonth(Math.floor(start.getUTCMonth() / step) * step);
  const end = new Date(last);
  end.setUTCDate(1);
  end.setUTCMonth(Math.floor(end.getUTCMonth() / step) * step + step);
  const span = end - start;
  const position = (date) =>
    ((Date.parse(date) - start.getTime()) / span) * 100;
  const ticks = [];
  for (
    let date = new Date(start);
    date < end;
    date.setUTCMonth(date.getUTCMonth() + step)
  ) {
    const next = new Date(date);
    next.setUTCMonth(next.getUTCMonth() + step);
    const label =
      unit === "years"
        ? String(date.getUTCFullYear())
        : unit === "quarters"
          ? "T" +
            (Math.floor(date.getUTCMonth() / 3) + 1) +
            " " +
            date.getUTCFullYear()
          : date.toLocaleDateString("fr-FR", {
              month: "short",
              year: "2-digit",
              timeZone: "UTC",
            });
    ticks.push({
      key: date.toISOString(),
      label,
      left: ((date - start) / span) * 100,
      width: ((next - date) / span) * 100,
    });
  }
  return { unit, start: start.getTime(), end: end.getTime(), ticks, position };
}
