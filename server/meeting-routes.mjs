import { plannedVacations } from "./leave-routes.mjs";
import { Router } from "express";
import { findItem, list, put, saveItem } from "./database.mjs";
import { dateValid } from "./task-details.mjs";
import { isAdmin, memberOf } from "./permissions.mjs";
const router = Router();
const canSee = (user, id) =>
  findItem("teams", id) && (isAdmin(user) || memberOf(user, id));
const meetingId = (team, date) => `meeting:${team}:${date}`;
const text = (v, max) => typeof v === "string" && v.length <= max;
const same = (a, b) =>
  a &&
  b &&
  ["id", "person", "task", "activity", "blocker"].every(
    (key) => a[key] === b[key],
  );
router.get("/api/meetings", (req, res) => {
  const { teamId, date } = req.query;
  if (!canSee(req.user, teamId)) return res.sendStatus(404);
  if (!dateValid(date))
    return res.status(400).json({ error: "Choisissez une date valide." });
  const days = list("meetings")
    .filter((m) => m.teamId === teamId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((m) => ({
      date: m.date,
      count: m.entries.length,
      updatedAt: m.updatedAt,
    }));
  res
    .set("Cache-Control", "no-store")
    .json({
      meeting: findItem("meetings", meetingId(teamId, date)),
      days,
      plannedVacations: plannedVacations(teamId, date),
    });
});
router.put("/api/meetings/:team/:date", (req, res) => {
  const { team, date } = req.params,
    b = req.body || {};
  if (!canSee(req.user, team)) return res.sendStatus(404);
  if (!dateValid(date))
    return res.status(400).json({ error: "Date invalide." });
  const previous = findItem("meetings", meetingId(team, date));
  if (b.revision !== (previous?.revision || 0))
    return res.status(409).json({
      error:
        "Cette réunion a été modifiée par une autre personne. Rechargez la réunion avant d’enregistrer.",
    });
  if (
    !Array.isArray(b.entries) ||
    b.entries.length > 100 ||
    b.entries.some((e) => !e || typeof e !== "object") ||
    !text(b.notes, 4000) ||
    new Set(b.entries.map((e) => e?.id)).size !== b.entries.length
  )
    return res.status(400).json({
      error:
        "Vérifiez les activités et les notes de réunion (100 activités maximum).",
    });
  const baseVacations = previous
    ? previous.vacations || []
    : plannedVacations(team, date);
  const requestedVacations = b.vacations ?? baseVacations;
  if (
    !Array.isArray(requestedVacations) ||
    requestedVacations.length > 200 ||
    requestedVacations.some((p) => !p || typeof p.person !== "string") ||
    new Set(requestedVacations.map((p) => p.person)).size !==
      requestedVacations.length
  )
    return res.status(400).json({ error: "Liste des vacances invalide." });
  if (
    !isAdmin(req.user) &&
    (baseVacations.some(
      (p) =>
        p.person !== req.user.id &&
        !requestedVacations.some((v) => v.person === p.person),
    ) ||
      requestedVacations.some(
        (p) =>
          p.person !== req.user.id &&
          !baseVacations.some((v) => v.person === p.person),
      ))
  )
    return res.sendStatus(403);
  const vacations = [];
  for (const row of requestedVacations) {
    const old = baseVacations.find((p) => p.person === row.person),
      person = findItem("people", row.person);
    if (!old && (!person || !memberOf(person, team)))
      return res
        .status(400)
        .json({ error: "La personne en vacances doit appartenir à l’équipe." });
    vacations.push(old || { person: person.id, personName: person.name });
  }
  if (
    !isAdmin(req.user) &&
    ((previous?.notes || "") !== b.notes ||
      (previous?.entries || []).some(
        (entry) =>
          entry.person !== req.user.id &&
          !same(
            entry,
            b.entries.find((r) => r.id === entry.id),
          ),
      ) ||
      b.entries.some(
        (entry) =>
          entry.person !== req.user.id &&
          !same(
            entry,
            previous?.entries.find((r) => r.id === entry.id),
          ),
      ))
  )
    return res.status(403).json({
      error:
        "Vous pouvez modifier uniquement vos propres activités. Les notes collectives et les activités de l’équipe sont gérées par un admin.",
    });
  const entries = [];
  for (const row of b.entries) {
    if (
      !row ||
      !text(row.id, 100) ||
      !row.id ||
      !text(row.person, 100) ||
      !row.person ||
      !text(row.task, 100) ||
      !text(row.activity, 2000) ||
      !text(row.blocker, 1000)
    )
      return res.status(400).json({
        error: "Choisissez une personne et renseignez des activités valides.",
      });
    const old = previous?.entries.find((e) => e.id === row.id);
    if (same(old, row)) {
      entries.push(old);
      continue;
    }
    const person = findItem("people", row.person),
      task = row.task ? findItem("tasks", row.task) : null,
      project = task && findItem("projects", task.project);
    if (
      (!old || old.person !== row.person) &&
      (!person || (!isAdmin(person) && !memberOf(person, team)))
    )
      return res
        .status(400)
        .json({ error: "La personne doit appartenir à cette équipe." });
    if (
      row.task &&
      (!old || old.task !== row.task) &&
      (!task || project?.teamId !== team || project.archivedAt)
    )
      return res.status(400).json({
        error: "Choisissez une tâche d’un projet actif de cette équipe.",
      });
    entries.push({
      id: row.id,
      person: row.person,
      task: row.task,
      activity: row.activity.trim(),
      blocker: row.blocker.trim(),
      personName: old?.person === row.person ? old.personName : person.name,
      taskName: old?.task === row.task ? old.taskName : task?.name || "",
      projectName:
        old?.task === row.task ? old.projectName : project?.name || "",
    });
  }
  const item = {
    id: meetingId(team, date),
    name: "Réunion quotidienne du " + date,
    teamId: team,
    date,
    entries,
    vacations,
    notes: b.notes.trim(),
    revision: (previous?.revision || 0) + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: req.user.name,
  };
  if (previous) saveItem("meetings", item);
  else put("meetings", item);
  res.json(item);
});
export default router;
