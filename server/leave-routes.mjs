import { Router } from "express";
import { randomUUID } from "node:crypto";
import { findItem, list, put, saveItem, db } from "./database.mjs";
import { dateValid } from "./task-details.mjs";
import { isAdmin, memberOf } from "./permissions.mjs";
const router = Router();
const allowed = (user, team) =>
  findItem("teams", team) && (isAdmin(user) || memberOf(user, team));
export const plannedVacations = (team, date) => {
  const people = new Map();
  for (const period of list("leave"))
    if (period.teamId === team && period.start <= date && period.end >= date) {
      const person = findItem("people", period.person);
      if (person && memberOf(person, team))
        people.set(person.id, { person: person.id, personName: person.name });
    }
  return [...people.values()];
};
router.get("/api/leave", (req, res) => {
  const { teamId, year } = req.query;
  if (!allowed(req.user, teamId)) return res.sendStatus(404);
  if (!/^\d{4}$/.test(year || "") || +year < 1900 || +year > 9999)
    return res.status(400).json({ error: "Année invalide." });
  res.set("Cache-Control", "no-store").json({
    periods: list("leave")
      .filter(
        (p) =>
          p.teamId === teamId &&
          p.start <= year + "-12-31" &&
          p.end >= year + "-01-01",
      )
      .sort((a, b) => a.start.localeCompare(b.start)),
    days: list("meetings")
      .filter((m) => m.teamId === teamId && m.date.startsWith(year + "-"))
      .flatMap((m) => (m.vacations || []).map((p) => ({ ...p, date: m.date })))
      .sort((a, b) => a.date.localeCompare(b.date)),
  });
});
function save(req, res) {
  const old = req.params.id ? findItem("leave", req.params.id) : null,
    b = req.body || {};
  if (req.params.id && !old) return res.sendStatus(404);
  const team = old?.teamId || b.teamId;
  if (!allowed(req.user, team)) return res.sendStatus(404);
  if (!isAdmin(req.user) && (old?.person || b.person) !== req.user.id)
    return res.sendStatus(403);
  if (old && b.revision !== old.revision)
    return res
      .status(409)
      .json({ error: "Ce congé a changé. Rechargez le planning." });
  const person = findItem("people", b.person);
  if (
    !person ||
    !memberOf(person, team) ||
    (!isAdmin(req.user) && b.person !== req.user.id) ||
    !dateValid(b.start) ||
    !dateValid(b.end) ||
    b.start > b.end
  )
    return res
      .status(400)
      .json({ error: "Vérifiez la personne et les dates du congé." });
  if (
    list("leave").some(
      (p) =>
        p.id !== old?.id &&
        p.teamId === team &&
        p.person === b.person &&
        p.start <= b.end &&
        p.end >= b.start,
    )
  )
    return res
      .status(409)
      .json({
        error: "Cette personne possède déjà un congé sur cette période.",
      });
  const item = {
    id: old?.id || randomUUID(),
    name: "Congé de " + person.name,
    teamId: team,
    person: person.id,
    personName: person.name,
    start: b.start,
    end: b.end,
    revision: (old?.revision || 0) + 1,
  };
  if (old) saveItem("leave", item);
  else put("leave", item);
  res.status(old ? 200 : 201).json(item);
}
router.post("/api/leave", save);
router.put("/api/leave/:id", save);
router.delete("/api/leave/:id", (req, res) => {
  const item = findItem("leave", req.params.id);
  if (!item || !allowed(req.user, item.teamId)) return res.sendStatus(404);
  if (!isAdmin(req.user) && item.person !== req.user.id)
    return res.sendStatus(403);
  if (req.body?.revision !== item.revision)
    return res
      .status(409)
      .json({ error: "Ce congé a changé. Rechargez le planning." });
  db.prepare("DELETE FROM items WHERE kind='leave' AND id=?").run(item.id);
  res.sendStatus(204);
});
export default router;
