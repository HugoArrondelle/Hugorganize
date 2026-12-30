import { Router } from "express";
import { findItem, list, put, saveItem } from "./database.mjs";
import { isAdmin, memberOf } from "./permissions.mjs";
import { dateValid } from "./task-details.mjs";
import { projectStatus } from "../shared/projects.js";
import { projectProgress } from "../shared/progress.js";
import { deadlineState } from "../shared/deadlines.js";
const router = Router();
export const validWeek = (date) =>
  dateValid(date) && new Date(date + "T12:00:00Z").getUTCDay() === 1;
function summaries(team) {
  const all = list("tasks"),
    people = list("people");
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  const deadline = (task) =>
    (task.status === "review" &&
      task.details?.reviews?.[task.dcr?.round]?.date) ||
    task.date;
  return list("projects")
    .filter((p) => p.teamId === team && projectStatus(p, all) === "active")
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .map((p) => {
      const tasks = all.filter((t) => t.project === p.id);
      const late = tasks.filter(
        (t) =>
          deadlineState({ ...t, warningDays: p.warningDays ?? 3 }, today) ===
          "late",
      );
      return {
        id: p.id,
        name: p.name,
        category: p.category || "Sans catégorie",
        deadline: p.deadline || "",
        progress: projectProgress(tasks),
        total: tasks.length,
        done: tasks.filter((t) => t.status === "done").length,
        review: tasks.filter((t) => t.status === "review").length,
        late: late.length,
        tasks: tasks
          .filter((t) => t.status !== "done")
          .sort((a, b) => deadline(a).localeCompare(deadline(b)))
          .map((t) => ({
            id: t.id,
            name: t.name,
            status: t.status,
            date: deadline(t),
            person:
              people.find((p) => p.id === t.person)?.name || "Non assignée",
            late: late.some((r) => r.id === t.id),
          })),
      };
    });
}
const allowed = (req, team) =>
  findItem("teams", team) && (isAdmin(req.user) || memberOf(req.user, team));
router.get("/api/weekly-meetings", (req, res) => {
  const { teamId, week } = req.query;
  if (!allowed(req, teamId)) return res.sendStatus(404);
  if (!validWeek(week))
    return res.status(400).json({ error: "Choisissez une semaine valide." });
  res.set("Cache-Control", "no-store").json({
    meeting: findItem("weeklyMeetings", `weekly:${teamId}:${week}`),
    projects: summaries(teamId),
    weeks: list("weeklyMeetings")
      .filter((m) => m.teamId === teamId)
      .map((m) => m.week)
      .sort()
      .reverse(),
  });
});
router.put("/api/weekly-meetings/:team/:week", (req, res) => {
  const { team, week } = req.params,
    b = req.body || {};
  if (!allowed(req, team)) return res.sendStatus(404);
  if (!isAdmin(req.user)) return res.sendStatus(403);
  if (
    !validWeek(week) ||
    (b.notes !== undefined &&
      (typeof b.notes !== "string" || b.notes.length > 10000))
  )
    return res.status(400).json({ error: "Semaine ou notes invalides." });
  const id = `weekly:${team}:${week}`,
    prev = findItem("weeklyMeetings", id);
  if (b.revision !== (prev?.revision || 0))
    return res.status(409).json({
      error: "Ce compte rendu a changé. Rechargez la page avant d’enregistrer.",
    });
  const item = {
    id,
    name: "Réunion V1 du " + week,
    teamId: team,
    week,
    projects: summaries(team),
    notes: b.notes === undefined ? prev?.notes || "" : b.notes.trim(),
    revision: (prev?.revision || 0) + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: req.user.name,
  };
  if (prev) saveItem("weeklyMeetings", item);
  else put("weeklyMeetings", item);
  res.json(item);
});
export default router;
